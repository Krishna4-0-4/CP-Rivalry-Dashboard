import { HttpError } from "../lib/errors";
import { fetchWithTimeout, sleep } from "../lib/http";
import type { CatalogProblem } from "./recommender";

const BASE = "https://codeforces.com/api";
const MIN_GAP_MS = 2100; // Codeforces allows one request every two seconds

export interface CfUser {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  titlePhoto?: string;
  avatar?: string;
}

export interface CfRatingChange {
  contestId: number;
  contestName: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}

export interface CfProblem {
  contestId?: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
}

export interface CfSubmission {
  id: number;
  creationTimeSeconds: number;
  problem: CfProblem;
  verdict?: string;
  programmingLanguage: string;
}

interface Envelope<T> {
  status: "OK" | "FAILED";
  comment?: string;
  result?: T;
}

// All Codeforces calls share one queue so concurrent requests never exceed the rate limit.
let queue: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

async function cfCall<T>(method: string, params: Record<string, string | number | boolean> = {}): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)] as [string, string]));
  const url = `${BASE}/${method}?${qs.toString()}`;

  return enqueue(async () => {
    let lastError = "Codeforces is unreachable right now";
    for (let attempt = 0; attempt < 4; attempt++) {
      const wait = lastCallAt + MIN_GAP_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastCallAt = Date.now();

      let body: Envelope<T>;
      try {
        const res = await fetchWithTimeout(url, { headers: { "User-Agent": "cp-rivalry-dashboard/1.0" } }, 90_000);
        body = (await res.json()) as Envelope<T>;
      } catch {
        await sleep(1500 * (attempt + 1));
        continue;
      }

      if (body.status === "OK" && body.result !== undefined) return body.result;
      const comment = body.comment ?? "Unknown error";
      if (/limit exceeded/i.test(comment)) {
        lastError = comment;
        await sleep(2500 * (attempt + 1));
        continue;
      }
      if (/not found/i.test(comment)) throw new HttpError(404, `Codeforces: ${comment}`);
      throw new HttpError(502, `Codeforces API error: ${comment}`);
    }
    throw new HttpError(502, lastError);
  });
}

export async function getUserInfo(handle: string): Promise<CfUser> {
  const [user] = await cfCall<CfUser[]>("user.info", { handles: handle });
  if (!user) throw new HttpError(404, `Codeforces: user ${handle} not found`);
  return user;
}

export const getRatingHistory = (handle: string) => cfCall<CfRatingChange[]>("user.rating", { handle });

/** Newest first. Pass `count` for an incremental sync, omit for the full history. */
export const getSubmissions = (handle: string, count?: number) =>
  cfCall<CfSubmission[]>("user.status", { handle, from: 1, count: count ?? 100_000 });

// ---- problemset catalog (cached; it's large and changes slowly) ----
const CATALOG_TTL_MS = 6 * 60 * 60 * 1000;
let catalogCache: { at: number; data: CatalogProblem[] } | null = null;
let catalogLoading: Promise<CatalogProblem[]> | null = null;

export async function getCatalog(): Promise<CatalogProblem[]> {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.data;
  if (catalogLoading) return catalogLoading;

  catalogLoading = (async () => {
    const res = await cfCall<{
      problems: CfProblem[];
      problemStatistics: { contestId: number; index: string; solvedCount: number }[];
    }>("problemset.problems");
    const solved = new Map(res.problemStatistics.map((s) => [`${s.contestId}${s.index}`, s.solvedCount]));
    const data: CatalogProblem[] = res.problems
      .filter((p) => p.contestId !== undefined)
      .map((p) => {
        const key = `${p.contestId}${p.index}`;
        return {
          key,
          contestId: p.contestId!,
          index: p.index,
          name: p.name,
          rating: p.rating ?? null,
          tags: p.tags,
          solvedCount: solved.get(key) ?? 0,
        };
      });
    catalogCache = { at: Date.now(), data };
    return data;
  })().finally(() => {
    catalogLoading = null;
  });
  return catalogLoading;
}
