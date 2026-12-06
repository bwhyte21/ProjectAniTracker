import { describe, expect, it } from "vitest";
import {
  airingBadgeLabel,
  airingCountdown,
  airingDateTime,
  groupScheduleByDay,
  scheduleDayLabel,
  scheduleEpisodeLabel,
  upcomingEpisodes,
} from "../../src/lib/anilist/airing";
import type { NextAiringEpisode } from "../../src/lib/anilist/types";

function at(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

function next(episode: number, airingAt: number): NextAiringEpisode {
  return { episode, airingAt };
}

// Monday 12 January 2026, 12:00 local.
const NOW = new Date(2026, 0, 12, 12, 0);

describe("airingBadgeLabel", () => {
  it("shows minutes under an hour away", () => {
    const airing = at(new Date(2026, 0, 12, 12, 35));
    expect(airingBadgeLabel(next(5, airing), NOW)).toBe("Ep 5 in 35m");
  });

  it("clamps a sub-minute remainder to one minute", () => {
    const airing = at(new Date(2026, 0, 12, 12, 0, 20));
    expect(airingBadgeLabel(next(5, airing), NOW)).toBe("Ep 5 in 1m");
  });

  it("shows hours under a day away", () => {
    const airing = at(new Date(2026, 0, 12, 15, 0));
    expect(airingBadgeLabel(next(5, airing), NOW)).toBe("Ep 5 in 3h");
  });

  it("shows weekday and time within the next seven days", () => {
    // 16 January 2026 is a Friday.
    const airing = at(new Date(2026, 0, 16, 23, 30));
    expect(airingBadgeLabel(next(12, airing), NOW)).toBe("Ep 12 Fri 23:30");
  });

  it("shows days beyond a week away", () => {
    const airing = at(new Date(2026, 0, 30, 12, 0));
    expect(airingBadgeLabel(next(12, airing), NOW)).toBe("Ep 12 in 18d");
  });

  it("shows now once the airing time has passed", () => {
    const airing = at(new Date(2026, 0, 12, 11, 59));
    expect(airingBadgeLabel(next(5, airing), NOW)).toBe("Ep 5 now");
  });
});

describe("airingCountdown", () => {
  it("humanizes minutes, hours, and combined day/hour remainders", () => {
    expect(airingCountdown(next(1, at(new Date(2026, 0, 12, 12, 35))), NOW)).toBe("in 35m");
    expect(airingCountdown(next(1, at(new Date(2026, 0, 12, 15, 0))), NOW)).toBe("in 3h");
    expect(airingCountdown(next(1, at(new Date(2026, 0, 14, 16, 0))), NOW)).toBe("in 2d 4h");
  });

  it("drops the hours when the remainder is an exact number of days", () => {
    const airing = at(new Date(2026, 0, 24, 12, 0));
    expect(airingCountdown(next(1, airing), NOW)).toBe("in 12d");
  });

  it("shows now once the airing time has passed", () => {
    const airing = at(new Date(2026, 0, 12, 11, 0));
    expect(airingCountdown(next(1, airing), NOW)).toBe("now");
  });
});

describe("airingDateTime", () => {
  it("labels a same-day airing as Today with the time", () => {
    const airing = at(new Date(2026, 0, 12, 23, 30));
    expect(airingDateTime(next(1, airing), NOW)).toBe("Today 23:30");
  });

  it("labels a next-day airing as Tomorrow with the time", () => {
    const airing = at(new Date(2026, 0, 13, 23, 30));
    expect(airingDateTime(next(1, airing), NOW)).toBe("Tomorrow 23:30");
  });

  it("uses weekday, date, and month further out", () => {
    const airing = at(new Date(2026, 0, 16, 23, 30));
    expect(airingDateTime(next(1, airing), NOW)).toBe("Fri 16 Jan, 23:30");
  });
});

describe("scheduleDayLabel", () => {
  it("labels a same-day airing as Today", () => {
    const airing = at(new Date(2026, 0, 12, 23, 30));
    expect(scheduleDayLabel(airing, NOW)).toBe("Today");
  });

  it("labels a next-day airing as Tomorrow", () => {
    const airing = at(new Date(2026, 0, 13, 23, 30));
    expect(scheduleDayLabel(airing, NOW)).toBe("Tomorrow");
  });

  it("uses weekday, date, and month further out", () => {
    const airing = at(new Date(2026, 0, 16, 23, 30));
    expect(scheduleDayLabel(airing, NOW)).toBe("Fri 16 Jan");
  });
});

describe("scheduleEpisodeLabel", () => {
  it("shows the episode number with the local time", () => {
    const airing = at(new Date(2026, 0, 12, 23, 30));
    expect(scheduleEpisodeLabel(next(24, airing))).toBe("Ep 24 at 23:30");
  });
});

describe("groupScheduleByDay", () => {
  it("sorts entries by airing time and groups same-day entries", () => {
    const entries = [
      { id: 1, airingAt: at(new Date(2026, 0, 13, 21, 0)) },
      { id: 2, airingAt: at(new Date(2026, 0, 12, 23, 30)) },
      { id: 3, airingAt: at(new Date(2026, 0, 13, 22, 0)) },
    ];
    const groups = groupScheduleByDay(entries, (entry) => entry.airingAt, NOW);
    expect(groups.map((group) => group.label)).toEqual(["Today", "Tomorrow"]);
    expect(groups[0].entries.map((entry) => entry.id)).toEqual([2]);
    expect(groups[1].entries.map((entry) => entry.id)).toEqual([1, 3]);
  });

  it("returns an empty list for no entries", () => {
    expect(groupScheduleByDay([], (entry) => entry, NOW)).toEqual([]);
  });
});

describe("upcomingEpisodes", () => {
  const nodes = [
    { episode: 1, airingAt: 1000 },
    { episode: 2, airingAt: 1000 },
    { episode: 3, airingAt: 2000 },
  ];

  it("drops the node matching the next airing episode's number", () => {
    const next = { episode: 1, airingAt: 9000 };
    expect(upcomingEpisodes(nodes, next)).toEqual([
      { episode: 2, airingAt: 1000 },
      { episode: 3, airingAt: 2000 },
    ]);
  });

  it("drops nodes airing at the same time as the next episode (double premiere)", () => {
    const next = { episode: 1, airingAt: 1000 };
    expect(upcomingEpisodes(nodes, next)).toEqual([{ episode: 3, airingAt: 2000 }]);
  });

  it("keeps all nodes when there is no next airing episode", () => {
    expect(upcomingEpisodes(nodes, null)).toEqual(nodes);
  });
});
