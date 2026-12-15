import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "../api";
import { Card, ErrorBox, PageHeader, Spinner } from "../components/ui";
import { PLATFORMS, cfColor, num, timeAgo } from "../lib/format";
import type { AccountSummary, Platform } from "../types";

const HINTS: Record<Platform, string> = {
  codeforces: "Your handle from codeforces.com/profile/<handle>",
  leetcode: "Your username from leetcode.com/u/<username>",
  codechef: "Your username from codechef.com/users/<username>. CodeChef has no public API, so this one reads your public page and may occasionally fail.",
};

function PlatformCard({ platform, account }: { platform: Platform; account?: AccountSummary }) {
  const qc = useQueryClient();
  const meta = PLATFORMS[platform];
  const [handle, setHandle] = useState("");
  const link = useMutation({
    mutationFn: (h: string) => api(`/api/accounts/${platform}`, { method: "PUT", body: { handle: h } }),
    onSuccess: () => {
      setHandle("");
      void qc.invalidateQueries();
    },
  });
  const unlink = useMutation({
    mutationFn: () => api(`/api/accounts/${platform}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (handle.trim()) link.mutate(handle.trim());
  };

  return (
    <Card>
      <div className="mb-4 flex items-center gap-3">
        <span className="h-3 w-3 rounded-full" style={{ background: meta.color }} />
        <h2 className="text-lg font-bold">{meta.name}</h2>
      </div>

      {account && (
        <div className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-ink p-4">
          <div className="min-w-0">
            <div className="truncate font-semibold" style={{ color: platform === "codeforces" ? cfColor(account.rating) : undefined }}>
              {account.handle}
            </div>
            <div className="text-sm text-muted">
              Rating {num(account.rating)} · {num(account.solvedCount)} solved · synced {timeAgo(account.lastSyncedAt)}
            </div>
          </div>
          <button className="btn-danger shrink-0" onClick={() => unlink.mutate()} disabled={unlink.isPending}>
            Unlink
          </button>
        </div>
      )}

      <form onSubmit={submit} className="flex gap-2">
        <label className="sr-only" htmlFor={`h-${platform}`}>{meta.name} handle</label>
        <input id={`h-${platform}`} className="input" placeholder={account ? "Switch to another handle" : "Your handle"} value={handle} onChange={(e) => setHandle(e.target.value)} />
        <button className="btn-primary shrink-0" disabled={link.isPending || !handle.trim()}>
          {link.isPending ? "Linking…" : account ? "Switch" : "Link"}
        </button>
      </form>
      <p className="mt-2 text-xs text-muted">{HINTS[platform]}</p>
      {link.isPending && <p className="mt-2 text-sm text-muted">Fetching your history. The first sync can take up to a minute for large accounts.</p>}
      {link.error ? <div className="mt-3"><ErrorBox error={link.error} /></div> : null}
    </Card>
  );
}

export default function Accounts() {
  const { data, isLoading, error } = useQuery({ queryKey: ["accounts"], queryFn: () => api<{ accounts: AccountSummary[] }>("/api/accounts") });
  if (isLoading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const byPlatform = new Map(data!.accounts.map((a) => [a.platform, a]));

  return (
    <>
      <PageHeader title="Accounts" subtitle="Link the profiles you want to track. Only public data is read." />
      <div className="grid gap-5 lg:grid-cols-2">
        {(Object.keys(PLATFORMS) as Platform[]).map((p) => (
          <PlatformCard key={p} platform={p} account={byPlatform.get(p)} />
        ))}
      </div>
    </>
  );
}
