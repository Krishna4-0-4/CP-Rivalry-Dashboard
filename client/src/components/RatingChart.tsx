import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDate, fmtMonth } from "../lib/format";

export interface Series {
  key: string;
  name: string;
  color: string;
}

type Row = Record<string, number | null | undefined>;

interface TipProps {
  active?: boolean;
  payload?: { name?: string; value?: number | null; color?: string }[];
  label?: number;
}

function ChartTooltip({ active, payload, label }: TipProps) {
  if (!active || !payload?.length || label === undefined) return null;
  return (
    <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm shadow-lg">
      <div className="mb-1 text-muted">{fmtDate(label)}</div>
      {payload
        .filter((p) => p.value != null)
        .map((p) => (
          <div key={p.name} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            <span>{p.name}</span>
            <span className="ml-auto pl-4 font-semibold">{p.value}</span>
          </div>
        ))}
    </div>
  );
}

export function RatingChart({ data, series, height = 300, step = false }: { data: Row[]; series: Series[]; height?: number; step?: boolean }) {
  if (!data.length) return <p className="py-10 text-center text-muted">No contest history yet.</p>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke="#2f3763" strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={fmtMonth} stroke="#9aa2cf" tickLine={false} axisLine={false} minTickGap={48} />
        <YAxis stroke="#9aa2cf" tickLine={false} axisLine={false} domain={["auto", "auto"]} width={52} />
        <Tooltip content={<ChartTooltip />} />
        {series.map((s) => (
          <Line
            key={s.key}
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5 }}
            type={step ? "stepAfter" : "monotone"}
            connectNulls
            isAnimationActive={false}
          />
        ))}
        {series.length > 1 && <Legend iconType="circle" />}
      </LineChart>
    </ResponsiveContainer>
  );
}
