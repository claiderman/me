import type {
  ContributionCalendar,
  ContributionDay,
  ContributionLevel,
  ContributionWeek,
  GithubActivityAction,
  GithubActivityData,
  GithubActivityItem,
  GithubStats,
} from "@types/github";

const CONTRIBKIT_API = "https://contribkit.app/api/contributions";
const GITHUB_API = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 8000;
const MAX_ACTIVITY_ITEMS = 6;
const EVENTS_PAGE_SIZE = 30;
const USER_AGENT = "claiderman-portfolio (+https://claiderman.github.io/me/)";

interface RawContributionDay {
  date?: unknown;
  level?: unknown;
  count?: unknown;
}

interface RawContributionResponse {
  username?: unknown;
  days?: unknown;
  total?: unknown;
}

interface RawGithubProfile {
  public_repos?: unknown;
}

interface RawSearchResponse {
  total_count?: unknown;
}

interface RawGithubEvent {
  id?: unknown;
  type?: unknown;
  created_at?: unknown;
  repo?: { name?: unknown };
  payload?: {
    action?: unknown;
    ref?: unknown;
    ref_type?: unknown;
    size?: unknown;
    head?: unknown;
    commits?: unknown;
    pull_request?: {
      number?: unknown;
      title?: unknown;
      html_url?: unknown;
      merged?: unknown;
    };
    issue?: {
      number?: unknown;
      title?: unknown;
      html_url?: unknown;
    };
  };
}

// One request per source per build, shared by the ES and EN pages that are
// rendered in the same Astro process.
let cache: { username: string; data: Promise<GithubActivityData> } | null =
  null;

export function getGithubActivity(
  username: string,
): Promise<GithubActivityData> {
  if (cache?.username === username) return cache.data;

  const data = loadGithubActivity(username);
  cache = { username, data };
  return data;
}

export async function loadGithubActivity(
  username: string,
): Promise<GithubActivityData> {
  const [calendar, publicRepos, commits, pullRequests, issues, events] =
    await Promise.all([
      fetchContributionCalendar(username),
      fetchPublicRepoCount(username),
      fetchSearchCount("commits", `author:${username}`),
      fetchSearchCount("issues", `author:${username} type:pr`),
      fetchSearchCount("issues", `author:${username} type:issue`),
      fetchRecentEvents(username),
    ]);

  const streaks = calendar
    ? computeStreaks(calendar.days)
    : { current: null, longest: null };

  const stats: GithubStats = {
    contributions: calendar?.total ?? null,
    publicRepos,
    commits,
    pullRequests,
    issues,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
  };

  const activity = (events ?? [])
    .map((event) => mapEvent(event, username))
    .filter((item): item is GithubActivityItem => item !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_ACTIVITY_ITEMS);

  return {
    username,
    profileUrl: `https://github.com/${username}`,
    calendar,
    stats,
    activity,
    generatedAt: new Date().toISOString(),
  };
}

function getGithubToken(): string {
  const fromImportMeta = import.meta.env.GITHUB_TOKEN;
  if (typeof fromImportMeta === "string" && fromImportMeta.trim()) {
    return fromImportMeta.trim();
  }

  const fromProcess =
    typeof process !== "undefined" ? process.env?.GITHUB_TOKEN : undefined;
  return typeof fromProcess === "string" ? fromProcess.trim() : "";
}

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": USER_AGENT,
  };

  const token = getGithubToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  return headers;
}

async function fetchJson<T>(
  url: string,
  headers: Record<string, string>,
): Promise<T | null> {
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) return null;

    return (await response.json()) as T;
  } catch {
    // The build must not fail because an external service is unavailable.
    return null;
  }
}

async function fetchContributionCalendar(
  username: string,
): Promise<ContributionCalendar | null> {
  const query = new URLSearchParams({ user: username });
  const raw = await fetchJson<RawContributionResponse>(
    `${CONTRIBKIT_API}?${query}`,
    { Accept: "application/json", "User-Agent": USER_AGENT },
  );

  return parseContributionCalendar(username, raw);
}

export function parseContributionCalendar(
  username: string,
  raw: RawContributionResponse | null,
): ContributionCalendar | null {
  if (!raw || !Array.isArray(raw.days)) return null;

  const days: ContributionDay[] = [];

  for (const entry of raw.days as RawContributionDay[]) {
    if (!entry || typeof entry !== "object") continue;

    const { date, level, count } = entry;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const numericLevel =
      typeof level === "number" && Number.isFinite(level)
        ? Math.min(4, Math.max(0, Math.trunc(level)))
        : 0;

    days.push({
      date,
      level: numericLevel as ContributionLevel,
      count:
        typeof count === "number" && Number.isFinite(count) && count >= 0
          ? Math.trunc(count)
          : null,
    });
  }

  if (days.length === 0) return null;
  days.sort((a, b) => a.date.localeCompare(b.date));

  return {
    username,
    days,
    total:
      typeof raw.total === "number" && Number.isFinite(raw.total)
        ? Math.trunc(raw.total)
        : null,
  };
}

async function fetchPublicRepoCount(username: string): Promise<number | null> {
  const profile = await fetchJson<RawGithubProfile>(
    `${GITHUB_API}/users/${encodeURIComponent(username)}`,
    githubHeaders(),
  );

  return typeof profile?.public_repos === "number"
    ? profile.public_repos
    : null;
}

async function fetchSearchCount(
  resource: "commits" | "issues",
  query: string,
): Promise<number | null> {
  const params = new URLSearchParams({ q: query, per_page: "1" });
  const result = await fetchJson<RawSearchResponse>(
    `${GITHUB_API}/search/${resource}?${params}`,
    githubHeaders(),
  );

  return typeof result?.total_count === "number" ? result.total_count : null;
}

async function fetchRecentEvents(
  username: string,
): Promise<RawGithubEvent[] | null> {
  const params = new URLSearchParams({ per_page: String(EVENTS_PAGE_SIZE) });
  return fetchJson<RawGithubEvent[]>(
    `${GITHUB_API}/users/${encodeURIComponent(username)}/events/public?${params}`,
    githubHeaders(),
  );
}

function mapEvent(
  event: RawGithubEvent,
  username: string,
): GithubActivityItem | null {
  if (
    typeof event.id !== "string" ||
    typeof event.type !== "string" ||
    typeof event.created_at !== "string" ||
    typeof event.repo?.name !== "string"
  ) {
    return null;
  }

  const repo = event.repo.name;
  const repoUrl = `https://github.com/${repo}`;
  const isOwnRepo =
    repo.split("/")[0]?.toLowerCase() === username.toLowerCase();

  const base: Omit<GithubActivityItem, "kind" | "action"> = {
    id: event.id,
    repo,
    repoUrl,
    url: repoUrl,
    title: null,
    number: null,
    branch: null,
    refType: null,
    commitCount: 0,
    merged: false,
    isOwnRepo,
    createdAt: event.created_at,
  };

  const payload = event.payload ?? {};

  switch (event.type) {
    case "PushEvent": {
      const branch =
        typeof payload.ref === "string"
          ? payload.ref.replace(/^refs\/heads\//, "")
          : null;
      const commitList = Array.isArray(payload.commits) ? payload.commits : [];
      const commitCount =
        typeof payload.size === "number" ? payload.size : commitList.length;
      const head = typeof payload.head === "string" ? payload.head : null;

      return {
        ...base,
        kind: "push",
        action: "push",
        branch,
        commitCount,
        url: head ? `${repoUrl}/commit/${head}` : repoUrl,
      };
    }

    case "PullRequestEvent": {
      const pullRequest = payload.pull_request;
      const action = payload.action;

      if (
        typeof action !== "string" ||
        typeof pullRequest?.number !== "number"
      ) {
        return null;
      }

      const normalizedAction: GithubActivityAction | null =
        pullRequest.merged === true && action === "closed"
          ? "pr-merged"
          : action === "opened"
            ? "pr-opened"
            : action === "closed"
              ? "pr-closed"
              : null;

      if (!normalizedAction) return null;

      return {
        ...base,
        kind: "pull-request",
        action: normalizedAction,
        number: pullRequest.number,
        title: typeof pullRequest.title === "string" ? pullRequest.title : null,
        url:
          typeof pullRequest.html_url === "string"
            ? pullRequest.html_url
            : `${repoUrl}/pull/${pullRequest.number}`,
        merged: normalizedAction === "pr-merged",
      };
    }

    case "IssuesEvent": {
      const issue = payload.issue;
      const action = payload.action;

      if (typeof action !== "string" || typeof issue?.number !== "number") {
        return null;
      }

      const normalizedAction: GithubActivityAction | null =
        action === "opened"
          ? "issue-opened"
          : action === "closed"
            ? "issue-closed"
            : action === "reopened"
              ? "issue-reopened"
              : null;

      if (!normalizedAction) return null;

      return {
        ...base,
        kind: "issue",
        action: normalizedAction,
        number: issue.number,
        title: typeof issue.title === "string" ? issue.title : null,
        url:
          typeof issue.html_url === "string"
            ? issue.html_url
            : `${repoUrl}/issues/${issue.number}`,
      };
    }

    case "CreateEvent": {
      const refType = payload.ref_type;

      if (refType === "branch") {
        return {
          ...base,
          kind: "create",
          action: "branch-created",
          refType: "branch",
          branch: typeof payload.ref === "string" ? payload.ref : null,
        };
      }

      if (refType === "tag") {
        return {
          ...base,
          kind: "create",
          action: "tag-created",
          refType: "tag",
          branch: typeof payload.ref === "string" ? payload.ref : null,
        };
      }

      if (refType === "repository") {
        return {
          ...base,
          kind: "create",
          action: "repository-created",
          refType: "repository",
        };
      }

      return null;
    }

    default:
      return null;
  }
}

export function computeStreaks(
  days: ContributionDay[],
  now: Date = new Date(),
): { current: number | null; longest: number } {
  const dayDates = days.map((day) => day.date).sort();
  const activeDates = [
    ...new Set(
      days
        .filter((day) => (day.count ?? 0) > 0 || day.level > 0)
        .map((day) => day.date),
    ),
  ].sort();

  let longest = 0;
  let run = 0;
  let previous: string | null = null;

  for (const date of activeDates) {
    run = previous !== null && shiftDate(previous, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }

  if (activeDates.length === 0) return { current: 0, longest: 0 };

  const latest = dayDates.at(-1);
  const today = toDateKey(now);
  const yesterday = shiftDate(today, -1);
  const active = new Set(activeDates);

  let current: number | null = null;

  // Without data for today or yesterday, a "current" streak would be a guess.
  if (latest === today || latest === yesterday) {
    let cursor = active.has(today) ? today : yesterday;
    current = 0;

    while (active.has(cursor)) {
      current += 1;
      cursor = shiftDate(cursor, -1);
    }
  }

  return { current, longest };
}

export function groupContributionWeeks(
  days: ContributionDay[],
): ContributionWeek[] {
  if (days.length === 0) return [];

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map(sorted.map((day) => [day.date, day]));
  const first = sorted[0].date;
  const last = sorted.at(-1)?.date;
  if (!last) return [];

  const start = shiftDate(first, -weekdayOf(first));
  const weeks: ContributionWeek[] = [];
  let cursor = start;

  while (cursor <= last) {
    const week: Array<ContributionDay | null> = [];

    for (let offset = 0; offset < 7; offset += 1) {
      const date = shiftDate(cursor, offset);
      week.push(byDate.get(date) ?? null);
    }

    weeks.push({ start: cursor, days: week });
    cursor = shiftDate(cursor, 7);
  }

  return weeks;
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay();
}

function shiftDate(dateKey: string, amount: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDateKey(date);
}
