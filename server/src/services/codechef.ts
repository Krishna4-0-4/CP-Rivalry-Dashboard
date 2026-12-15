import { HttpError } from "../lib/errors";
import { fetchWithTimeout } from "../lib/http";

/**
 * CodeChef has no public API, so this reads the public profile page.
 * It is best-effort: if CodeChef changes its markup or blocks the request, linking fails with a clear message.
 */
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export interface CcProfile {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  stars: string | null;
  solved: number | null;
  history: { code: string; name: string; rating: number; rank: number; date: Date }[];
}

export function parseCodeChefProfile(html: string, handle: string): CcProfile {
  const rating = /class="rating-number"[^>]*>\s*(\d+)/.exec(html);
  const peak = /Highest Rating\s*(\d+)/i.exec(html);
  const solved = /Total Problems Solved:\s*(\d+)/i.exec(html);
  const stars = /class="rating-star"[^>]*>([\s\S]*?)<\/div>/.exec(html);
  const rawHistory = /var\s+all_rating\s*=\s*(\[[\s\S]*?\]);/.exec(html);

  if (!rating && !rawHistory && !solved) {
    throw new HttpError(
      502,
      "Couldn't read this CodeChef profile. The handle may not exist, or CodeChef blocked the request.",
    );
  }

  let history: CcProfile["history"] = [];
  if (rawHistory) {
    try {
      const items = JSON.parse(rawHistory[1]) as Record<string, string>[];
      history = items
        .map((i) => ({
          code: String(i.code),
          name: String(i.name),
          rating: Number(i.rating),
          rank: Number(i.rank),
          date: new Date(Date.UTC(Number(i.getyear), Number(i.getmonth) - 1, Number(i.getday))),
        }))
        .filter((i) => i.code && Number.isFinite(i.rating) && Number.isFinite(i.rank) && !Number.isNaN(i.date.getTime()));
    } catch {
      /* history is optional */
    }
  }

  const currentRating = rating ? Number(rating[1]) : history.length ? history[history.length - 1].rating : null;
  return {
    handle,
    rating: currentRating,
    maxRating: peak ? Number(peak[1]) : history.length ? Math.max(...history.map((h) => h.rating)) : currentRating,
    stars: stars ? (stars[1].match(/★/g)?.length ? `${stars[1].match(/★/g)!.length}★` : null) : null,
    solved: solved ? Number(solved[1]) : null,
    history,
  };
}

export async function fetchCodeChefProfile(handle: string): Promise<CcProfile> {
  let res: Response;
  try {
    res = await fetchWithTimeout(
      `https://www.codechef.com/users/${encodeURIComponent(handle)}`,
      { headers: { "User-Agent": UA, Accept: "text/html" } },
      25_000,
    );
  } catch {
    throw new HttpError(502, "CodeChef is unreachable right now");
  }
  if (res.status === 404) throw new HttpError(404, `CodeChef: user ${handle} not found`);
  if (!res.ok) throw new HttpError(502, `CodeChef responded with status ${res.status}`);
  return parseCodeChefProfile(await res.text(), handle);
}
