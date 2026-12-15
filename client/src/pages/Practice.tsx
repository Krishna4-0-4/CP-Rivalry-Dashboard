import { useQuery } from "@tanstack/react-query";
import { ExternalLink, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api";
import { Card, Empty, ErrorBox, Meter, PageHeader, Spinner } from "../components/ui";
import { cfColor } from "../lib/format";
import type { PracticeResponse } from "../types";

const LEVELS = [
  { label: "Easier", offset: -200 },
  { label: "At my level", offset: 0 },
  { label: "Stretch", offset: 200 },
  { label: "Hard", offset: 400 },
];

export default function Practice() {
  const [offset, setOffset] = useState(0);
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["practice", offset],
    queryFn: () => api<PracticeResponse>(`/api/practice/recommendations?offset=${offset}`),
    placeholderData: (prev) => prev,
  });

  if (isLoading) return <Spinner label="Finding your weak spots…" />;
  if (error) {
    if (error instanceof ApiError && error.status === 400) {
      return <Empty title="Link Codeforces first" hint="Recommendations are built from your Codeforces submission history." to="/accounts" action="Link Codeforces" />;
    }
    return <ErrorBox error={error} />;
  }
  const d = data!;

  return (
    <div className="space-y-5">
      <PageHeader title="Practice" subtitle={`Built from your tag history at rating ${d.level}. Targeting problems rated around ${d.targetRating}.`}>
        <div className="inline-flex rounded-lg border border-line p-1" role="group" aria-label="Difficulty">
          {LEVELS.map((l) => (
            <button key={l.offset} onClick={() => setOffset(l.offset)} aria-pressed={offset === l.offset}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${offset === l.offset ? "bg-me text-ink" : "text-muted hover:text-fg"}`}>
              {l.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <Card title="Weakest topics" aside={<span className="text-sm text-muted">{isFetching ? "Updating…" : "higher score = weaker"}</span>}>
        <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2">
          {d.weakTopics.slice(0, 6).map((w) => (
            <li key={w.tag}>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="font-semibold">{w.tag}</span>
                <span className="text-sm text-muted">{w.weakness}/100</span>
              </div>
              <Meter value={w.weakness} color={w.weakness > 65 ? "#ff6b7a" : w.weakness > 45 ? "#ffb627" : "#6ee7a0"} label={`${w.tag} weakness`} />
              <ul className="mt-2 space-y-0.5 text-sm text-muted">
                {w.reasons.slice(0, 2).map((r) => <li key={r}>{r}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      </Card>

      {d.recommendations.map((rec) => (
        <Card key={rec.tag} title={`Solve next: ${rec.tag}`} aside={<span className="text-sm text-muted">weakness {rec.weakness}</span>}>
          {rec.problems.length === 0 ? (
            <p className="text-muted">No unsolved problems found at this difficulty. Try a different level.</p>
          ) : (
            <ul className="divide-y divide-line">
              {rec.problems.map((p) => (
                <li key={p.key}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3 hover:text-me">
                    <span className="w-12 shrink-0 font-bold" style={{ color: cfColor(p.rating) }}>{p.rating}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block truncate text-xs text-muted">{p.tags.join(", ")} · solved by {p.solvedCount.toLocaleString()}</span>
                    </span>
                    {p.retry && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-xs font-semibold text-me" title="You've submitted this before but never got it accepted">
                        <RotateCcw size={12} />Retry
                      </span>
                    )}
                    <ExternalLink size={14} className="shrink-0 text-muted" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
      <p className="text-center text-sm text-muted">
        Solved something? <Link to="/" className="font-semibold text-me hover:underline">Sync your data</Link> and the list updates.
      </p>
    </div>
  );
}
