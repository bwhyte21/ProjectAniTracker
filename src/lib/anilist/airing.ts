import type { AiringScheduleNode, NextAiringEpisode } from "./types";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function hhmm(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function secondsUntil(airingAt: number, now: Date): number {
  return airingAt - now.getTime() / 1000;
}

// Calendar-day distance between two moments in the local timezone.
function dayDistance(airing: Date, now: Date): number {
  const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((startOf(airing).getTime() - startOf(now).getTime()) / (DAY * 1000));
}

// Card badge: "Ep 12 in 2d" when far out, "Ep 12 Fri 23:30" inside a week,
// compact hour/minute forms closer in.
export function airingBadgeLabel(nextAiringEpisode: NextAiringEpisode, now: Date): string {
  const until = secondsUntil(nextAiringEpisode.airingAt, now);
  const episode = nextAiringEpisode.episode;
  if (until <= 0) {
    return `Ep ${episode} now`;
  }
  if (until < HOUR) {
    return `Ep ${episode} in ${Math.max(1, Math.round(until / MINUTE))}m`;
  }
  if (until < DAY) {
    return `Ep ${episode} in ${Math.round(until / HOUR)}h`;
  }
  if (until < WEEK) {
    const airing = new Date(nextAiringEpisode.airingAt * 1000);
    return `Ep ${episode} ${WEEKDAY_LABELS[airing.getDay()]} ${hhmm(airing)}`;
  }
  return `Ep ${episode} in ${Math.floor(until / DAY)}d`;
}

// Detail page Sub row: "Today 23:30", "Tomorrow 23:30", or "Fri 16 Jan, 23:30".
export function airingDateTime(nextAiringEpisode: NextAiringEpisode, now: Date): string {
  const airing = new Date(nextAiringEpisode.airingAt * 1000);
  const days = dayDistance(airing, now);
  if (days === 0) {
    return `Today ${hhmm(airing)}`;
  }
  if (days === 1) {
    return `Tomorrow ${hhmm(airing)}`;
  }
  return `${WEEKDAY_LABELS[airing.getDay()]} ${airing.getDate()} ${MONTH_LABELS[airing.getMonth()]}, ${hhmm(airing)}`;
}

// Detail page Sub row countdown: "in 35m", "in 3h", "in 2d 4h", "in 12d".
export function airingCountdown(nextAiringEpisode: NextAiringEpisode, now: Date): string {
  const until = secondsUntil(nextAiringEpisode.airingAt, now);
  if (until <= 0) {
    return "now";
  }
  if (until < HOUR) {
    return `in ${Math.max(1, Math.round(until / MINUTE))}m`;
  }
  if (until < DAY) {
    return `in ${Math.round(until / HOUR)}h`;
  }
  const days = Math.floor(until / DAY);
  const hours = Math.round((until - days * DAY) / HOUR);
  return hours > 0 ? `in ${days}d ${hours}h` : `in ${days}d`;
}

// Home schedule panel day header: "Today", "Tomorrow", then "Fri 16 Jan".
export function scheduleDayLabel(airingAt: number, now: Date): string {
  const airing = new Date(airingAt * 1000);
  const days = dayDistance(airing, now);
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  return `${WEEKDAY_LABELS[airing.getDay()]} ${airing.getDate()} ${MONTH_LABELS[airing.getMonth()]}`;
}

// Home schedule panel row: "Ep 24 at 23:30".
export function scheduleEpisodeLabel(nextAiringEpisode: NextAiringEpisode): string {
  const airing = new Date(nextAiringEpisode.airingAt * 1000);
  return `Ep ${nextAiringEpisode.episode} at ${hhmm(airing)}`;
}

// Upcoming episode/date list from Media.airingSchedule(notYetAired: true).
// The node matching nextAiringEpisode is dropped -- the Next Episode card
// already shows it -- so the list starts at the episode after next. A node
// airing at the same timestamp is dropped too: a double premiere airs two
// episodes at once, and that date is already on the Next Episode card.
export function upcomingEpisodes(
  nodes: AiringScheduleNode[],
  nextAiringEpisode: NextAiringEpisode | null,
): AiringScheduleNode[] {
  return nodes.filter(
    (node) =>
      !(
        nextAiringEpisode &&
        (node.episode === nextAiringEpisode.episode || node.airingAt === nextAiringEpisode.airingAt)
      ),
  );
}

export interface ScheduleDayGroup<T> {
  label: string;
  entries: T[];
}

// Sorts entries by airing time and groups them under scheduleDayLabel
// headers; same-day entries are contiguous after sorting, so label
// equality is enough to detect group boundaries.
export function groupScheduleByDay<T>(
  entries: Iterable<T>,
  airingAtOf: (entry: T) => number,
  now: Date,
): ScheduleDayGroup<T>[] {
  const sorted = [...entries].sort((a, b) => airingAtOf(a) - airingAtOf(b));
  const groups: ScheduleDayGroup<T>[] = [];
  for (const entry of sorted) {
    const label = scheduleDayLabel(airingAtOf(entry), now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.entries.push(entry);
    } else {
      groups.push({ label, entries: [entry] });
    }
  }
  return groups;
}
