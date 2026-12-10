import React, { useMemo } from 'react';

export function TelemetryChart({
  series = [], // [{ name, data: number[], color: string }]
  maxVal = 100,
  height = 150,
  unit = '%',
  formatValue = null,
  showGrid = true,
  compact = false,
}) {
  const width = 460;
  const padTop = compact ? 6 : 12;
  const padBottom = compact ? 6 : 18;
  const padLeft = 4;
  const padRight = 4;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const computedMax = useMemo(() => {
    if (maxVal !== 'auto') return Math.max(1, Number(maxVal) || 100);
    let peak = 1;
    for (const s of series) {
      for (const v of s.data || []) {
        if (Number.isFinite(v) && v > peak) peak = v;
      }
    }
    return peak * 1.15;
  }, [series, maxVal]);

  const paths = useMemo(() => {
    return series.map((s) => {
      const data = s.data || [];
      if (data.length === 0) return { ...s, line: '', area: '' };
      const count = Math.max(data.length, 2);
      const pts = data.map((v, i) => {
        const clamped = Math.max(0, Math.min(computedMax, Number.isFinite(v) ? v : 0));
        const x = padLeft + (data.length === 1 ? innerW : (i / (count - 1)) * innerW);
        const y = padTop + innerH - (clamped / computedMax) * innerH;
        return [x, y];
      });
      const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
      const firstX = pts[0][0].toFixed(1);
      const lastX = pts[pts.length - 1][0].toFixed(1);
      const baseY = (padTop + innerH).toFixed(1);
      const area = `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
      const lastPt = pts[pts.length - 1];
      return { ...s, line, area, lastPt };
    });
  }, [series, computedMax, innerW, innerH, padLeft, padTop]);

  const fmt = (v) => (formatValue ? formatValue(v) : `${Math.round(v)}${unit}`);

  return (
    <div className="w-full relative select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full overflow-visible"
        style={{ height }}
      >
        <defs>
          {paths.map((s, idx) => (
            <linearGradient key={s.name || idx} id={`fw-grad-${idx}-${s.color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0.0" />
            </linearGradient>
          ))}
        </defs>

        {showGrid && !compact && [0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + innerH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
          );
        })}

        {paths.map((s, idx) => (
          <g key={s.name || idx}>
            {s.area && (
              <path
                d={s.area}
                fill={`url(#fw-grad-${idx}-${s.color.replace('#', '')})`}
              />
            )}
            {s.line && (
              <path
                d={s.line}
                fill="none"
                stroke={s.color}
                strokeWidth={compact ? 1.8 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        ))}
      </svg>

      {!compact && series.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            {series.map((s, idx) => {
              const latest = s.data?.length ? s.data[s.data.length - 1] : 0;
              return (
                <span key={s.name || idx} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="text-[var(--text-secondary)]">{s.name}:</span>
                  <span className="font-mono font-medium text-[var(--text-primary)]">{fmt(latest)}</span>
                </span>
              );
            })}
          </div>
          <span className="font-mono text-[11px] tabular-nums">Max {fmt(computedMax)}</span>
        </div>
      )}
    </div>
  );
}
