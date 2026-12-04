import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The client paces requests with module-level token-bucket state, which
// fake timers would otherwise leak across tests as a drained bucket, so
// every test loads a fresh module registry and asserts against that instance.
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Loads the client and the hooks together: after resetModules both share one
// fresh client instance, so instanceof checks in retryNetworkErrors hold.
function loadModules() {
  return Promise.all([
    import("../../src/lib/anilist/client"),
    import("../../src/lib/anilist/hooks"),
  ]).then(([client, hooks]) => ({ client, hooks }));
}

// REQUEST_TIMEOUT_MS in client.ts.
const REQUEST_TIMEOUT_MS = 10000;

// Starts a request and flushes microtasks so the fetch itself runs. The
// idle bucket dispatches without delay, so no timer advancement is needed.
// Handlers attach synchronously, before the flush, because a rejection
// that lands while the test is awaiting would otherwise be unhandled.
// Every test expects a rejection; the cast is safe because each test
// asserts the concrete instanceof right after.
async function startRequest(anilistRequest: (query: string) => Promise<unknown>): Promise<Error> {
  const captured = anilistRequest("query { A }").then(
    () => {
      throw new Error("expected the request to reject");
    },
    (e: unknown) => e as Error,
  );
  await vi.advanceTimersByTimeAsync(0);
  return captured;
}

describe("anilistRequest error types", () => {
  it("throws AniListNetworkError when the fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { client, hooks } = await loadModules();
    const error = await startRequest(client.anilistRequest);
    expect(error).toBeInstanceOf(client.AniListNetworkError);
    expect(hooks.retryNetworkErrors(0, error)).toBe(true);
  });

  it("throws AniListNetworkError when the request times out", async () => {
    const fetchMock = vi.fn().mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    const { client, hooks } = await loadModules();
    const result = client.anilistRequest("query { A }");
    // Handler attaches before the timer advancement so the timeout
    // rejection is never unhandled.
    const settled = result.catch((e: unknown) => e as Error);
    await vi.advanceTimersByTimeAsync(0);
    // The fetch must have actually started; otherwise a missing
    // AbortSignal.timeout would throw before the call for the wrong pass.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    const error = (await settled) as Error;
    expect(error).toBeInstanceOf(client.AniListNetworkError);
    expect(hooks.retryNetworkErrors(0, error)).toBe(true);
  });

  it("throws AniListRateLimitError with the Retry-After seconds on a 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: {} }), {
          status: 429,
          headers: { "Retry-After": "30" },
        }),
      ),
    );
    const { client, hooks } = await loadModules();
    const error = await startRequest(client.anilistRequest);
    expect(error).toBeInstanceOf(client.AniListRateLimitError);
    expect(error).toHaveProperty("retryAfterSeconds", 30);
    expect(hooks.retryNetworkErrors(0, error)).toBe(false);
  });

  it("throws the generic AniListError for GraphQL errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ errors: [{ message: "Not found." }] }), { status: 200 }),
        ),
    );
    const { client, hooks } = await loadModules();
    const error = await startRequest(client.anilistRequest);
    expect(error).toBeInstanceOf(client.AniListError);
    expect(error).not.toBeInstanceOf(client.AniListNetworkError);
    expect(hooks.retryNetworkErrors(0, error)).toBe(false);
  });

  it("fails fast with the generic error while the webview reports offline", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    try {
      const { client, hooks } = await loadModules();
      const error = await startRequest(client.anilistRequest);
      expect(error).toBeInstanceOf(client.AniListError);
      expect(error).not.toBeInstanceOf(client.AniListNetworkError);
      expect(hooks.retryNetworkErrors(0, error)).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    }
  });
});

describe("retryNetworkErrors", () => {
  it("retries transient network failures up to twice", async () => {
    const { client, hooks } = await loadModules();
    const error = new client.AniListNetworkError("Could not reach AniList.");
    expect(hooks.retryNetworkErrors(0, error)).toBe(true);
    expect(hooks.retryNetworkErrors(1, error)).toBe(true);
    expect(hooks.retryNetworkErrors(2, error)).toBe(false);
  });

  it("never retries rate-limit, GraphQL, or unknown errors", async () => {
    const { client, hooks } = await loadModules();
    expect(hooks.retryNetworkErrors(0, new client.AniListRateLimitError(30))).toBe(false);
    expect(hooks.retryNetworkErrors(0, new client.AniListError("Not found."))).toBe(false);
    expect(hooks.retryNetworkErrors(0, new Error("unexpected IPC failure"))).toBe(false);
  });
});

// Token-bucket constants in client.ts.
const TOKEN_CAPACITY = 8;
const TOKEN_REFILL_MS = 2100;

function okFetch(): ReturnType<typeof vi.fn> {
  // A fresh Response per call: a body can only be read once, and the burst
  // tests issue many concurrent requests against the same mock.
  return vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ data: { ok: true } }), { status: 200 })),
    );
}

describe("token bucket pacing", () => {
  it("dispatches without delay when the bucket is idle", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await loadModules();
    const result = client.anilistRequest<{ ok: boolean }>("query { A }");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(result).resolves.toEqual({ ok: true });
  });

  it("paces sustained requests at the refill interval once drained", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await loadModules();
    const request = () => client.anilistRequest("query { A }");

    const burst = Array.from({ length: TOKEN_CAPACITY }, request);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY);

    // Four more requests queue behind the drained bucket and dispatch one
    // per refill interval.
    const paced = Array.from({ length: 4 }, request);
    await vi.advanceTimersByTimeAsync(TOKEN_REFILL_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY + 1);
    await vi.advanceTimersByTimeAsync(TOKEN_REFILL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY + 2);
    await vi.advanceTimersByTimeAsync(TOKEN_REFILL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY + 3);
    await vi.advanceTimersByTimeAsync(TOKEN_REFILL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY + 4);

    await Promise.all([...burst, ...paced]);
  });

  it("delays the next request until a token refills when drained", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await loadModules();
    const request = () => client.anilistRequest("query { A }");

    const burst = Array.from({ length: TOKEN_CAPACITY }, request);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY);

    const delayed = request();
    await vi.advanceTimersByTimeAsync(TOKEN_REFILL_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY + 1);

    await Promise.all([...burst, delayed]);
  });

  it("refills while idle, so a request after a pause dispatches immediately", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await loadModules();
    const request = () => client.anilistRequest("query { A }");

    const burst = Array.from({ length: TOKEN_CAPACITY }, request);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY);

    await vi.advanceTimersByTimeAsync(3 * TOKEN_REFILL_MS);
    const afterPause = [request(), request()];
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(TOKEN_CAPACITY + 2);

    await Promise.all([...burst, ...afterPause]);
  });
});
