export type Platform = "codeforces" | "leetcode" | "codechef";

export interface User {
  id: string;
  email: string;
  username: string;
}

export interface AccountSummary {
  id: string;
  platform: Platform;
  handle: string;
  avatar: string | null;
  rating: number | null;
  maxRating: number | null;
  rankTitle: string | null;
  solvedCount: number | null;
  lastSyncedAt: string | null;
}

export interface RatingPoint {
  t: number;
  rating: number;
  change: number;
  rank: number;
  contest: string;
}

export interface HeatCell {
  date: string;
  count: number;
}

export interface Streaks {
  current: number;
  longest: number;
  activeDays: number;
}

export interface TagStat {
  tag: string;
  attempted: number;
  solved: number;
  solveRate: number;
  levelRating: number;
  recentSolved: number;
}

export interface PlatformBase {
  handle: string;
  avatar: string | null;
  rating: number | null;
  maxRating: number | null;
  rankTitle: string | null;
  solved: number;
  lastSyncedAt: string | null;
  contestsCount: number;
  bestRank: number | null;
  ratingHistory: RatingPoint[];
}

export interface CodeforcesBlock extends PlatformBase {
  submissionsCount: number;
  solved30: number;
  tags: TagStat[];
  difficulty: { bucket: string; count: number }[];
  verdicts: { verdict: string; count: number }[];
  heatmap: HeatCell[];
  streaks: Streaks;
  solvedTimeline: { t: number; solved: number }[];
  snapshots: { t: number; rating: number; solved: number | null }[];
}

export interface LeetCodeBlock extends PlatformBase {
  easy: number;
  medium: number;
  hard: number;
  ranking: number | null;
  topPercentage: number | null;
  tags: { tag: string; solved: number }[];
  heatmap: HeatCell[];
  streaks: Streaks;
}

export interface DashboardResponse {
  totalSolved: number;
  platforms: {
    codeforces?: CodeforcesBlock;
    leetcode?: LeetCodeBlock;
    codechef?: PlatformBase;
  };
}

export type Winner = "me" | "rival" | "tie";

export interface CompareResponse {
  me: AccountSummary;
  rival: AccountSummary;
  score: { me: number; rival: number; tie: number };
  metrics: { key: string; label: string; me: number | null; rival: number | null; winner: Winner; lowerIsBetter: boolean }[];
  contests: {
    common: number;
    meWins: number;
    rivalWins: number;
    ties: number;
    rows: {
      contestId: string;
      contestName: string;
      t: number;
      meRank: number;
      rivalRank: number;
      meChange: number;
      rivalChange: number;
      winner: Winner;
    }[];
  };
  problems: {
    common: number;
    onlyMe: number;
    onlyRival: number;
    catchUp: { key: string; name: string; rating: number | null; tags: string[]; url: string }[];
  };
  tags: { tag: string; me: number; rival: number }[];
  series: { t: number; me: number | null; rival: number | null }[];
}

export interface WeakTopic extends TagStat {
  weakness: number;
  reasons: string[];
}

export interface PracticeResponse {
  level: number;
  targetRating: number;
  weakTopics: WeakTopic[];
  recommendations: {
    tag: string;
    weakness: number;
    problems: {
      key: string;
      name: string;
      rating: number | null;
      tags: string[];
      solvedCount: number;
      retry: boolean;
      url: string;
    }[];
  }[];
}
