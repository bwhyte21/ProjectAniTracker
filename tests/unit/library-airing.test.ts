import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LibraryAiringEntry } from "../../src/lib/anilist/queries";

// The client paces requests with module-level token-bucket state, so every
// test loads a fresh module registry and asserts against that instance
// (same pattern as anilist-client.test.ts).
beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface GraphQLRequest {
  query: string;
  variables: { ids?: number[]; page?: number; perPage?: number };
}

// Serves the LibraryAiring operation from the requested ids, recording each
// request so tests can assert the chunking reached the wire. The client
// calls fetch(url, init), so the GraphQL body lives on init.body.
function stubAniList() {
  const handler = vi.fn(async (_input: unknown, init: RequestInit): Promise<Response> => {
    const body = JSON.parse(init.body as string) as GraphQLRequest;
    const entries: LibraryAiringEntry[] = (body.variables.ids ?? []).map((id) => ({
      id,
      episodes: 12,
      nextAiringEpisode: { episode: 10, airingAt: 1768000000 },
    }));
    return new Response(JSON.stringify({ data: { Page: { media: entries } } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", handler);
  return handler;
}

// Loads the client and queries together: after resetModules both share one
// fresh client instance, so instanceof checks hold.
function loadModules() {
  return Promise.all([
    import("../../src/lib/anilist/client"),
    import("../../src/lib/anilist/queries"),
  ]).then(([client, queries]) => ({ client, queries }));
}

function ids(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

describe("libraryAiring chunking", () => {
  it("chunks more than 50 ids into per-50 batches and merges the results in order", async () => {
    const fetchMock = stubAniList();
    const { queries } = await loadModules();
    const result = await queries.libraryAiring(ids(120));

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const requests = fetchMock.mock.calls.map(
      (call) => JSON.parse(call[1].body as string) as GraphQLRequest,
    );
    expect(requests.map((request) => request.variables.ids?.length)).toEqual([50, 50, 20]);
    for (const request of requests) {
      expect(request.variables.page).toBe(1);
      expect(request.variables.perPage).toBe(50);
      expect(request.query).toContain("Page(page: $page, perPage: $perPage)");
    }
    expect(requests[0]?.variables.ids).toEqual(ids(50));
    expect(requests[1]?.variables.ids).toEqual(ids(50).map((id) => id + 50));
    expect(requests[2]?.variables.ids).toEqual(ids(20).map((id) => id + 100));

    expect(result.map((entry) => entry.id)).toEqual(ids(120));
    expect(result.every((entry) => entry.nextAiringEpisode?.episode === 10)).toBe(true);
  });

  it("keeps 50 or fewer ids in a single request", async () => {
    const fetchMock = stubAniList();
    const { queries } = await loadModules();
    const result = await queries.libraryAiring(ids(25));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const request = JSON.parse(fetchMock.mock.calls[0]?.[1].body as string) as GraphQLRequest;
    expect(request.variables.ids).toEqual(ids(25));
    expect(request.variables.page).toBe(1);
    expect(request.variables.perPage).toBe(50);
    expect(result.map((entry) => entry.id)).toEqual(ids(25));
  });

  it("issues no request for an empty library", async () => {
    const fetchMock = stubAniList();
    const { queries } = await loadModules();
    await expect(queries.libraryAiring([])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces an unexpected response shape as an AniListError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ data: { Page: { media: null } } }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
    const { client, queries } = await loadModules();
    const error: Error = await queries.libraryAiring(ids(1)).then(
      () => {
        throw new Error("expected the request to reject");
      },
      (e: unknown) => e as Error,
    );
    expect(error).toBeInstanceOf(client.AniListError);
    expect(error.message).toBe("AniList returned an unexpected response shape.");
  });
});
