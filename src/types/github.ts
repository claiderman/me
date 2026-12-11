export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
  date: string;
  level: ContributionLevel;
  count: number | null;
}

export interface ContributionCalendar {
  username: string;
  days: ContributionDay[];
  total: number | null;
}

export interface ContributionWeek {
  start: string;
  days: Array<ContributionDay | null>;
}

export interface GithubStats {
  contributions: number | null;
  publicRepos: number | null;
  commits: number | null;
  pullRequests: number | null;
  issues: number | null;
  currentStreak: number | null;
  longestStreak: number | null;
}

export type GithubActivityKind = "push" | "pull-request" | "issue" | "create";

export type GithubActivityAction =
  | "push"
  | "pr-opened"
  | "pr-closed"
  | "pr-merged"
  | "issue-opened"
  | "issue-closed"
  | "issue-reopened"
  | "branch-created"
  | "tag-created"
  | "repository-created";

export interface GithubActivityItem {
  id: string;
  kind: GithubActivityKind;
  action: GithubActivityAction;
  repo: string;
  repoUrl: string;
  url: string;
  title: string | null;
  number: number | null;
  branch: string | null;
  refType: string | null;
  commitCount: number;
  merged: boolean;
  isOwnRepo: boolean;
  createdAt: string;
}

export interface GithubActivityData {
  username: string;
  profileUrl: string;
  calendar: ContributionCalendar | null;
  stats: GithubStats;
  activity: GithubActivityItem[];
  generatedAt: string;
}
