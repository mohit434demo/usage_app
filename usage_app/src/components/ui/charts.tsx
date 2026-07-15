import { type UsagePoint } from '@/data/types';

const PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];

export function Sparkline({
  data,
  color = '#2563eb',
  width = 96,
  height = 28,
}: {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (data.length === 0) return null;
  const max = Math.max(...data, 1);
  const step = width / Math.max(1, data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${height - (v / max) * (height - 4) - 2}`)
    .join(' ');
  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LineChart({
  series,
  height = 220,
}: {
  series: UsagePoint[];
  height?: number;
}) {
  const width = 640;
  const padding = { top: 16, right: 16, bottom: 28, left: 40 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const max = Math.max(...series.map((p) => p.views), 1);
  const step = innerW / Math.max(1, series.length - 1);

  const pts = series.map((p, i) => ({
    x: padding.left + i * step,
    y: padding.top + innerH - (p.views / max) * innerH,
    p,
  }));
  const line = pts.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const area = `${padding.left},${padding.top + innerH} ${line} ${
    padding.left + innerW
  },${padding.top + innerH}`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
      <defs>
        <linearGradient id="usageFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity={0.18} />
          <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
        </linearGradient>
      </defs>
      {gridLines.map((g, i) => {
        const y = padding.top + innerH * g;
        return (
          <g key={i}>
            <line
              x1={padding.left}
              y1={y}
              x2={padding.left + innerW}
              y2={y}
              stroke="#f1f5f9"
              strokeWidth={1}
            />
            <text x={4} y={y + 4} className="fill-gray-400" fontSize={10}>
              {Math.round(max * (1 - g))}
            </text>
          </g>
        );
      })}
      <polygon points={area} fill="url(#usageFill)" />
      <polyline
        points={line}
        fill="none"
        stroke="#2563eb"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {pts.map((pt, i) => (
        <circle key={i} cx={pt.x} cy={pt.y} r={2.5} fill="#2563eb" />
      ))}
      {pts.map((pt, i) =>
        i % 2 === 0 ? (
          <text
            key={`l${i}`}
            x={pt.x}
            y={height - 8}
            textAnchor="middle"
            className="fill-gray-400"
            fontSize={9}
          >
            {pt.p.date.slice(5)}
          </text>
        ) : null
      )}
    </svg>
  );
}

export function HBarChart({
  data,
  height = 220,
  valueFormatter = (v: number) => v.toLocaleString(),
}: {
  data: { label: string; value: number; color?: string }[];
  height?: number;
  valueFormatter?: (v: number) => string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const rowH = data.length ? Math.min(34, (height - 8) / data.length) : 24;
  return (
    <div className="space-y-2" style={{ minHeight: height }}>
      {data.map((d, i) => (
        <div key={i} className="flex items-center gap-3" style={{ height: rowH }}>
          <span className="w-40 shrink-0 truncate text-xs text-gray-600" title={d.label}>
            {d.label}
          </span>
          <div className="relative h-5 flex-1 overflow-hidden rounded bg-gray-100">
            <div
              className="absolute inset-y-0 left-0 rounded"
              style={{
                width: `${(d.value / max) * 100}%`,
                backgroundColor: d.color ?? PALETTE[i % PALETTE.length],
              }}
            />
          </div>
          <span className="w-20 shrink-0 text-right text-xs font-medium tabular-nums text-gray-700">
            {valueFormatter(d.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function DonutChart({
  data,
  size = 180,
}: {
  data: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const radius = size / 2;
  const stroke = 26;
  const r = radius - stroke / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${radius} ${radius})`}>
          {data.map((d, i) => {
            const fraction = d.value / total;
            const dash = fraction * circumference;
            const seg = (
              <circle
                key={i}
                cx={radius}
                cy={radius}
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
              />
            );
            offset += dash;
            return seg;
          })}
        </g>
        <text
          x={radius}
          y={radius - 2}
          textAnchor="middle"
          className="fill-gray-900"
          fontSize={22}
          fontWeight={600}
        >
          {total.toLocaleString()}
        </text>
        <text
          x={radius}
          y={radius + 16}
          textAnchor="middle"
          className="fill-gray-400"
          fontSize={11}
        >
          reports
        </text>
      </svg>
      <div className="space-y-2">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: d.color }}
            />
            <span className="text-gray-600">{d.label}</span>
            <span className="ml-auto font-medium text-gray-900">
              {d.value}
            </span>
            <span className="w-10 text-right text-xs text-gray-400">
              {Math.round((d.value / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
