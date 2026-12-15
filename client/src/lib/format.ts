export const fmtDate = (t: number | string) =>
  new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export const fmtMonth = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { month: "short", year: "2-digit" });

export const num = (n: number | null | undefined) => (n == null ? "–" : n.toLocaleString());

export function timeAgo(iso: string | null): string {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** Codeforces rank colours, tuned for a dark background. */
export function cfColor(rating: number | null | undefined): string {
  if (rating == null) return "#eef0ff";
  if (rating < 1200) return "#b0b6cc";
  if (rating < 1400) return "#6ee7a0";
  if (rating < 1600) return "#5eead4";
  if (rating < 1900) return "#7aa2ff";
  if (rating < 2100) return "#c58bff";
  if (rating < 2400) return "#ffb25c";
  return "#ff6b7a";
}

export const PLATFORMS = {
  codeforces: { name: "Codeforces", color: "#6cb2ff" },
  leetcode: { name: "LeetCode", color: "#ff8a5c" },
  codechef: { name: "CodeChef", color: "#c9a27a" },
} as const;
