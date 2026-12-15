import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, api } from "../api";
import { RatingChart } from "../components/RatingChart";
import { Card, ErrorBox, PageHeader, Spinner } from "../components/ui";
import { cfColor, fmtDate, num, timeAgo } from "../lib/format";
import type { AccountSummary, CompareResponse, Winner } from "../types";

const ME = "#ffb627";
const RIVAL = "#3ddbd0";

function VersusBanner({ data }: { data: CompareResponse }) {
  const { score, me, rival } = data;
  const total = score.me + score.rival + score.tie || 1;
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const w = (n: number) => `${revealed ? (n / total) * 100 : 100 / 3}%`;
  const verdict = score.me === score.rival ? "Dead even" : score.me > score.rival ? "You're ahead" : `${rival.handle} is ahead`;

  return (
    <div className="card">
      <div className="grid items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
        <div>
          <div className="text-sm text-muted">You</div>
          <div className="font-display text-2xl font-extrabold" style={{ color: ME }}>{me.handle}</div>
          <div className="font-display text-4xl font-extrabold" style={{ color: cfColor(me.rating) }}>{num(me.rating)}</div>
        </div>
        <div className="text-center">
          <div className="font-display text-6xl font-extrabold leading-none">
            <span style={{ color: ME }}>{score.me}</span>
            <span className="mx-3 text-muted">:</span>
            <span style={{ color: RIVAL }}>{score.rival}</span>
          </div>
          <div className="mt-2 text-sm text-muted">{verdict} · {score.tie} tied</div>
        </div>
        <div className="md:text-right">
          <div className="text-sm text-muted">Rival</div>
          <div className="font-display text-2xl font-extrabold" style={{ color: RIVAL }}>{rival.handle}</div>
          <div className="font-display text-4xl font-extrabold" style={{ color: cfColor(rival.rating) }}>{num(rival.rating)}</div>
        </div>
      </div>

      <div className="mt-6 flex h-4 overflow-hidden rounded-full bg-ink" role="img" aria-label={`You won ${score.me} categories, your rival won ${score.rival}, ${score.tie} tied`}>
        <div className="transition-[width] duration-700 ease-out" style={{ width: w(score.me), background: ME }} />
        <div className="transition-[width] duration-700 ease-out" style={{ width: w(score.tie), background: "#2f3763" }} />
        <div className="transition-[width] duration-700 ease-out" style={{ width: w(score.rival), background: RIVAL }} />
      </div>
    </div>
  );
}

function cellClass(winner: Winner, side: "me" | "rival") {
  if (winner === "tie") return "text-fg";
  return winner === side ? "font-bold" : "text-muted";
}

function MetricTable({ data }: { data: CompareResponse }) {
  return (
    <Card title="Category by category">
      <table className="w-full text-sm">
        <thead className="text-muted">
          <tr>
            <th className="pb-2 text-left font-medium">Category</th>
            <th className="pb-2 text-right font-medium" style={{ color: ME }}>{data.me.handle}</th>
            <th className="pb-2 text-right font-medium" style={{ color: RIVAL }}>{data.rival.handle}</th>
          </tr>
        </thead>
        <tbody>
          {data.metrics.map((m) => (
            <tr key={m.key} className="border-t border-line">
              <td className="py-2.5">{m.label}{m.lowerIsBetter && <span className="ml-2 text-xs text-muted">lower is better</span>}</td>
              <td className={`py-2.5 text-right ${cellClass(m.winner, "me")}`} style={m.winner === "me" ? { color: ME } : undefined}>{num(m.me)}</td>
              <td className={`py-2.5 text-right ${cellClass(m.winner, "rival")}`} style={m.winner === "rival" ? { color: RIVAL } : undefined}>{num(m.rival)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function TagDuel({ data }: { data: CompareResponse }) {
  const max = Math.max(1, ...data.tags.flatMap((t) => [t.me, t.rival]));
  return (
    <Card title="Topics solved">
      <ul className="space-y-2.5">
        {data.tags.map((t) => (
          <li key={t.tag} className="grid grid-cols-[2.5rem_1fr_7.5rem_1fr_2.5rem] items-center gap-2 text-sm">
            <span className="text-right font-semibold" style={{ color: ME }}>{t.me}</span>
            <div className="flex justify-end"><div className="h-2.5 rounded-l-full" style={{ width: `${(t.me / max) * 100}%`, background: ME }} /></div>
            <span className="truncate text-center text-muted" title={t.tag}>{t.tag}</span>
            <div><div className="h-2.5 rounded-r-full" style={{ width: `${(t.rival / max) * 100}%`, background: RIVAL }} /></div>
            <span className="font-semibold" style={{ color: RIVAL }}>{t.rival}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ContestDuels({ data }: { data: CompareResponse }) {
  const c = data.contests;
  return (
    <Card title="Same contest, who ranked higher" aside={<span className="text-sm text-muted">{c.common} shared · {c.meWins}–{c.rivalWins}</span>}>
      {c.rows.length === 0 ? (
        <p className="text-muted">You haven&rsquo;t been rated in the same contest yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted">
              <tr><th className="pb-2 text-left font-medium">Contest</th><th className="pb-2 text-right font-medium">Your rank</th><th className="pb-2 text-right font-medium">Their rank</th></tr>
            </thead>
            <tbody>
              {c.rows.map((r) => (
                <tr key={r.contestId} className="border-t border-line">
                  <td className="max-w-[240px] truncate py-2.5 pr-3" title={r.contestName}>{r.contestName}<div className="text-xs text-muted">{fmtDate(r.t)}</div></td>
                  <td className="py-2.5 text-right" style={r.winner === "me" ? { color: ME, fontWeight: 700 } : { color: "#9aa2cf" }}>{r.meRank.toLocaleString()}</td>
                  <td className="py-2.5 text-right" style={r.winner === "rival" ? { color: RIVAL, fontWeight: 700 } : { color: "#9aa2cf" }}>{r.rivalRank.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function CatchUp({ data }: { data: CompareResponse }) {
  const p = data.problems;
  return (
    <Card title={`Solved by ${data.rival.handle}, not by you`} aside={<span className="text-sm text-muted">{p.common} in common</span>}>
      {p.catchUp.length === 0 ? (
        <p className="text-muted">Nothing here. You&rsquo;ve solved everything your rival has, at least at your level.</p>
      ) : (
        <ul className="divide-y divide-line">
          {p.catchUp.map((q) => (
            <li key={q.key}>
              <a href={q.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-2.5 hover:text-me">
                <span className="w-12 shrink-0 text-sm font-bold" style={{ color: cfColor(q.rating) }}>{q.rating}</span>
                <span className="min-w-0 flex-1 truncate">{q.name}<span className="ml-2 text-xs text-muted">{q.tags.slice(0, 3).join(", ")}</span></span>
                <ExternalLink size={14} className="shrink-0 text-muted" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Rivalry() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [handle, setHandle] = useState("");

  const rivalsQ = useQuery({ queryKey: ["rivals"], queryFn: () => api<{ rivals: AccountSummary[] }>("/api/rivals") });
  const rivals = rivalsQ.data?.rivals ?? [];
  const activeId = id ?? rivals[0]?.id;

  const compareQ = useQuery({
    queryKey: ["compare", activeId],
    queryFn: () => api<CompareResponse>(`/api/rivals/${activeId}/compare`),
    enabled: !!activeId,
  });

  const add = useMutation({
    mutationFn: (h: string) => api<{ rival: AccountSummary }>("/api/rivals", { method: "POST", body: { handle: h } }),
    onSuccess: (r) => {
      setHandle("");
      void qc.invalidateQueries({ queryKey: ["rivals"] });
      navigate(`/rivalry/${r.rival.id}`);
    },
  });
  const remove = useMutation({
    mutationFn: (rid: string) => api(`/api/rivals/${rid}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["rivals"] });
      navigate("/rivalry");
    },
  });
  const refresh = useMutation({
    mutationFn: (rid: string) => api(`/api/rivals/${rid}/sync`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (handle.trim()) add.mutate(handle.trim());
  };

  if (rivalsQ.isLoading) return <Spinner />;
  if (rivalsQ.error) return <ErrorBox error={rivalsQ.error} />;

  const addForm = (
    <form onSubmit={submit} className="flex gap-2">
      <label className="sr-only" htmlFor="rival-handle">Rival&rsquo;s Codeforces handle</label>
      <input id="rival-handle" className="input w-52" placeholder="Rival's Codeforces handle" value={handle} onChange={(e) => setHandle(e.target.value)} />
      <button className="btn-primary shrink-0" disabled={add.isPending || !handle.trim()}>
        <UserPlus size={16} />
        {add.isPending ? "Fetching…" : "Challenge"}
      </button>
    </form>
  );

  const active = rivals.find((r) => r.id === activeId);

  return (
    <>
      <PageHeader title="Rivalry" subtitle="Pick someone to chase. Their ratings and solved problems are compared with yours.">
        {addForm}
      </PageHeader>
      {add.isPending && <p className="mb-4 text-sm text-muted">Downloading their contest and submission history. This can take up to a minute the first time.</p>}
      {add.error ? <div className="mb-4"><ErrorBox error={add.error} /></div> : null}

      {rivals.length === 0 ? (
        <div className="card text-center">
          <h2 className="text-xl font-bold">No rivals yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">Enter a friend&rsquo;s (or a top rated stranger&rsquo;s) Codeforces handle above to start a head-to-head.</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Your rivals">
            {rivals.map((r) => (
              <Link key={r.id} to={`/rivalry/${r.id}`} role="tab" aria-selected={r.id === activeId}
                className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${r.id === activeId ? "border-rival bg-rival/10 text-rival" : "border-line text-muted hover:text-fg"}`}>
                {r.handle}
              </Link>
            ))}
          </div>

          {active && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
              <span>Rival data updated {timeAgo(active.lastSyncedAt)}</span>
              <button className="btn-ghost !px-3 !py-1.5" onClick={() => refresh.mutate(active.id)} disabled={refresh.isPending}>
                <RefreshCw size={14} className={refresh.isPending ? "animate-spin" : ""} />Refresh both
              </button>
              <button className="btn-danger !px-3 !py-1.5" onClick={() => window.confirm(`Stop tracking ${active.handle}?`) && remove.mutate(active.id)}>
                <Trash2 size={14} />Remove
              </button>
            </div>
          )}
          {refresh.error ? <ErrorBox error={refresh.error} /> : null}

          {compareQ.isLoading && <Spinner label="Comparing…" />}
          {compareQ.error && (
            <>
              <ErrorBox error={compareQ.error} />
              {compareQ.error instanceof ApiError && compareQ.error.status === 400 && (
                <Link to="/accounts" className="btn-primary">Link Codeforces</Link>
              )}
            </>
          )}
          {compareQ.data && (
            <>
              <VersusBanner key={compareQ.data.rival.id} data={compareQ.data} />
              <Card title="Rating over time">
                <RatingChart
                  data={compareQ.data.series}
                  series={[
                    { key: "me", name: compareQ.data.me.handle, color: ME },
                    { key: "rival", name: compareQ.data.rival.handle, color: RIVAL },
                  ]}
                  height={300}
                  step
                />
              </Card>
              <div className="grid gap-5 lg:grid-cols-2">
                <MetricTable data={compareQ.data} />
                <ContestDuels data={compareQ.data} />
              </div>
              <TagDuel data={compareQ.data} />
              <CatchUp data={compareQ.data} />
            </>
          )}
        </div>
      )}
    </>
  );
}
