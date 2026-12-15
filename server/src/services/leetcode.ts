import { HttpError } from "../lib/errors";
import { fetchWithTimeout } from "../lib/http";
import { dayKey } from "./analytics";

const ENDPOINT = "https://leetcode.com/graphql";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const QUERY = `
query profile($username: String!) {
  matchedUser(username: $username) {
    username
    profile { ranking userAvatar }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    tagProblemCounts {
      advanced { tagName problemsSolved }
      intermediate { tagName problemsSolved }
      fundamental { tagName problemsSolved }
    }
    userCalendar { submissionCalendar }
  }
  userContestRanking(username: $username) { attendedContestsCount rating topPercentage }
  userContestRankingHistory(username: $username) {
    attended
    rating
    ranking
    contest { title startTime }
  }
}`;

interface LcResponse {
  data?: {
    matchedUser: null | {
      username: string;
      profile: { ranking: number | null; userAvatar: string | null };
      submitStatsGlobal: { acSubmissionNum: { difficulty: string; count: number }[] };
      tagProblemCounts: Record<"advanced" | "intermediate" | "fundamental", { tagName: string; problemsSolved: number }[]>;
      userCalendar: { submissionCalendar: string } | null;
    };
    userContestRanking: null | { attendedContestsCount: number; rating: number; topPercentage: number };
    userContestRankingHistory: null | {
      attended: boolean;
      rating: number;
      ranking: number;
      contest: { title: string; startTime: number };
    }[];
  };
  errors?: { message: string }[];
}

export interface LcProfile {
  handle: string;
  avatar: string | null;
  ranking: number | null;
  solved: { all: number; easy: number; medium: number; hard: number };
  rating: number | null;
  topPercentage: number | null;
  tags: { tag: string; solved: number }[];
  calendar: Record<string, number>; // YYYY-MM-DD -> submissions
  history: { title: string; startTime: number; rating: number; ranking: number }[];
}

export async function fetchLeetCodeProfile(handle: string): Promise<LcProfile> {
  let res: Response;
  try {
    res = await fetchWithTimeout(
      ENDPOINT,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Referer: "https://leetcode.com", "User-Agent": UA },
        body: JSON.stringify({ query: QUERY, variables: { username: handle } }),
      },
      25_000,
    );
  } catch {
    throw new HttpError(502, "LeetCode is unreachable right now");
  }
  if (!res.ok) throw new HttpError(502, `LeetCode responded with status ${res.status}`);

  const json = (await res.json()) as LcResponse;
  const user = json.data?.matchedUser;
  if (!user) throw new HttpError(404, `LeetCode: user ${handle} not found`);

  const ac = Object.fromEntries(user.submitStatsGlobal.acSubmissionNum.map((x) => [x.difficulty, x.count]));
  const tagGroups = user.tagProblemCounts;
  const tags = [...tagGroups.advanced, ...tagGroups.intermediate, ...tagGroups.fundamental]
    .map((t) => ({ tag: t.tagName, solved: t.problemsSolved }))
    .filter((t) => t.solved > 0)
    .sort((a, b) => b.solved - a.solved);

  const calendar: Record<string, number> = {};
  try {
    const raw = JSON.parse(user.userCalendar?.submissionCalendar ?? "{}") as Record<string, number>;
    for (const [ts, count] of Object.entries(raw)) {
      const key = dayKey(new Date(Number(ts) * 1000));
      calendar[key] = (calendar[key] ?? 0) + count;
    }
  } catch {
    /* calendar is optional */
  }

  const ranking = json.data?.userContestRanking;
  return {
    handle: user.username,
    avatar: user.profile.userAvatar,
    ranking: user.profile.ranking,
    solved: { all: ac.All ?? 0, easy: ac.Easy ?? 0, medium: ac.Medium ?? 0, hard: ac.Hard ?? 0 },
    rating: ranking ? Math.round(ranking.rating) : null,
    topPercentage: ranking ? ranking.topPercentage : null,
    tags,
    calendar,
    history: (json.data?.userContestRankingHistory ?? [])
      .filter((h) => h.attended)
      .map((h) => ({ title: h.contest.title, startTime: h.contest.startTime, rating: Math.round(h.rating), ranking: h.ranking })),
  };
}
