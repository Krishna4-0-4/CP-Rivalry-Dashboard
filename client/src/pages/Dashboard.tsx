import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { Heatmap } from "../components/Heatmap";
import { RatingChart, type Series } from "../components/RatingChart";
import { Card, Empty, ErrorBox, Meter, PageHeader, Spinner, Stat } from "../components/ui";
import { PLATFORMS, cfColor, fmtDate, num, timeAgo } from "../lib/format";
import type { CodeforcesBlock, DashboardResponse, LeetCodeBlock, PlatformBase, Platform } from "../types";

function PlatformTile({ platform, block }: { platform: Platform; block: PlatformBase }) {
  const meta = PLATFORMS[platform];
  return (
    <div className="rounded-xl bg-ink p-4">
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.color }} />
        {meta.name} · {block.handle}
      </div>
      <div className="mt-1 font-display text-4xl font-extrabold" style={{ color: platform === "codeforces" ? cfColor(block.rating) : undefined }}>
        {num(block.rating)}
      </div>
      <div className="mt-1 text-sm text-muted">
        {block.rankTitle && <span className="capitalize">{block.rankTitle} · </span>}
        peak {num(block.maxRating)} · {num(block.solved)} solved · {block.contestsCount} contests
      </div>
    </div>
  );
}

function TagBars({ rows }: { rows: { tag: string; solved: number; sub?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.solved));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.tag}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate font-medium">{r.tag}</span>
            <span className="shrink-0 text-muted">{r.sub ?? r.solved}</span>
          </div>
          <Meter value={r.solved} max={max} color="#6cb2ff" label={r.tag} />
        </li>
      ))}
    </ul>
  );
}

function StreakRow({ streaks, extra }: { streaks: { current: number; longest: number; activeDays: number }; extra?: { label: string; value: number } }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
      <Stat label="Current streak" value={`${streaks.current} d`} />
      <Stat label="Longest streak" value={`${streaks.longest} d`} />
      <Stat label="Active days" value={streaks.activeDays} />
      {extra && <Stat label={extra.label} value={extra.value} />}
    </div>
  );
}

function CodeforcesPanel({ cf }: { cf: CodeforcesBlock }) {
  const color = PLATFORMS.codeforces.color;
  const totalVerdicts = cf.verdicts.reduce((a, v) => a + v.count, 0) || 1;
  const verdictColors = ["#6ee7a0", "#ff6b7a", "#ffb25c", "#c58bff", "#7aa2ff", "#9aa2cf"];
  const recent = [...cf.ratingHistory].reverse().slice(0, 8);

  return (
    <>
      <Card title="Codeforces activity" aside={<span className="text-sm text-muted">{cf.submissionsCount.toLocaleString()} submissions</span>}>
        <Heatmap cells={cf.heatmap} color={color} />
        <StreakRow streaks={cf.streaks} extra={{ label: "Solved in 30 days", value: cf.solved30 }} />
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Solved by difficulty">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cf.difficulty} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="#2f3763" strokeDasharray="3 6" vertical={false} />
              <XAxis dataKey="bucket" stroke="#9aa2cf" tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis stroke="#9aa2cf" tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: "#232950" }} contentStyle={{ background: "#232950", border: "1px solid #2f3763", borderRadius: 8 }} />
              <Bar dataKey="count" name="Problems" fill={color} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Problems solved over time">
          <RatingChart data={cf.solvedTimeline} series={[{ key: "solved", name: "Solved", color }]} height={240} />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Card title="Topic mastery" aside={<span className="text-sm text-muted">solved / attempted</span>}>
          <TagBars rows={cf.tags.slice(0, 10).map((t) => ({ tag: t.tag, solved: t.solved, sub: `${t.solved} / ${t.attempted}` }))} />
        </Card>
        <Card title="Where submissions end up">
          <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-ink">
            {cf.verdicts.map((v, i) => (
              <div key={v.verdict} title={`${v.verdict}: ${v.count}`} style={{ width: `${(v.count / totalVerdicts) * 100}%`, background: verdictColors[i % verdictColors.length] }} />
            ))}
          </div>
          <ul className="space-y-2 text-sm">
            {cf.verdicts.map((v, i) => (
              <li key={v.verdict} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: verdictColors[i % verdictColors.length] }} />
                {v.verdict}
                <span className="ml-auto text-muted">{v.count.toLocaleString()} · {Math.round((v.count / totalVerdicts) * 100)}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Recent contests">
          {recent.length === 0 ? (
            <p className="text-muted">No rated contests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted">
                  <tr><th className="pb-2 font-medium">Contest</th><th className="pb-2 font-medium">Rank</th><th className="pb-2 text-right font-medium">Change</th></tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.t} className="border-t border-line">
                      <td className="max-w-[220px] truncate py-2 pr-3" title={r.contest}>{r.contest}<div className="text-xs text-muted">{fmtDate(r.t)}</div></td>
                      <td className="py-2">{r.rank.toLocaleString()}</td>
                      <td className={`py-2 text-right font-semibold ${r.change >= 0 ? "text-good" : "text-bad"}`}>{r.change > 0 ? "+" : ""}{r.change}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Sync log" aside={<span className="text-sm text-muted">every refresh is kept</span>}>
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr><th className="pb-2 font-medium">When</th><th className="pb-2 font-medium">Rating</th><th className="pb-2 text-right font-medium">Solved</th></tr>
            </thead>
            <tbody>
              {cf.snapshots.map((s) => (
                <tr key={s.t} className="border-t border-line">
                  <td className="py-2">{new Date(s.t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td className="py-2">{s.rating}</td>
                  <td className="py-2 text-right">{num(s.solved)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

function LeetCodePanel({ lc }: { lc: LeetCodeBlock }) {
  const color = PLATFORMS.leetcode.color;
  const split = [
    { label: "Easy", n: lc.easy, color: "#6ee7a0" },
    { label: "Medium", n: lc.medium, color: "#ffb25c" },
    { label: "Hard", n: lc.hard, color: "#ff6b7a" },
  ];
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="LeetCode difficulty split" aside={<span className="text-sm text-muted">{lc.ranking ? `Global rank ${lc.ranking.toLocaleString()}` : ""}</span>}>
          <ul className="space-y-4">
            {split.map((s) => (
              <li key={s.label}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{s.label}</span><span className="text-muted">{s.n}</span></div>
                <Meter value={s.n} max={Math.max(1, lc.easy + lc.medium + lc.hard)} color={s.color} label={s.label} />
              </li>
            ))}
          </ul>
          {lc.topPercentage !== null && <p className="mt-4 text-sm text-muted">Contest rating puts you in the top {lc.topPercentage}% of participants.</p>}
        </Card>
        <Card title="LeetCode topics">
          <TagBars rows={lc.tags.slice(0, 8)} />
        </Card>
      </div>
      <Card title="LeetCode activity">
        <Heatmap cells={lc.heatmap} color={color} />
        <StreakRow streaks={lc.streaks} />
      </Card>
    </>
  );
}

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardResponse>("/api/dashboard") });
  if (isLoading) return <Spinner label="Crunching your numbers…" />;
  if (error) return <ErrorBox error={error} />;

  const { platforms, totalSolved } = data!;
  const keys = (Object.keys(platforms) as Platform[]).filter((k) => platforms[k]);
  if (!keys.length) {
    return <Empty title="Link your first account" hint="Add your Codeforces, LeetCode or CodeChef handle and your ratings, streaks and topic stats show up here." to="/accounts" action="Link an account" />;
  }

  const rows: Record<string, number | null | undefined>[] = [];
  const series: Series[] = [];
  for (const k of keys) {
    series.push({ key: k, name: PLATFORMS[k].name, color: PLATFORMS[k].color });
    platforms[k]!.ratingHistory.forEach((p) => rows.push({ t: p.t, [k]: p.rating }));
  }
  rows.sort((a, b) => (a.t as number) - (b.t as number));

  const lastSync = keys.map((k) => platforms[k]!.lastSyncedAt).filter(Boolean).sort().pop() ?? null;

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" subtitle={`${totalSolved.toLocaleString()} problems solved across ${keys.length} platform${keys.length > 1 ? "s" : ""} · updated ${timeAgo(lastSync)}`} />

      <div className={`grid gap-4 ${keys.length === 1 ? "" : keys.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
        {keys.map((k) => (
          <PlatformTile key={k} platform={k} block={platforms[k]!} />
        ))}
      </div>

      <Card title="Rating history">
        <RatingChart data={rows} series={series} height={320} />
      </Card>

      {platforms.codeforces && <CodeforcesPanel cf={platforms.codeforces} />}
      {platforms.leetcode && <LeetCodePanel lc={platforms.leetcode} />}
    </div>
  );
}
