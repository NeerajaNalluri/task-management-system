"use client";
// Small chart pieces for the Reports page. Bars are plain HTML; hover a segment for numbers.
import { STATUSES, STATUS_LABEL, pct } from "../lib/format";
import { hideTip, showTip, useTooltip } from "../lib/tooltip";

// A horizontal bar split by status. scaleTotal = the value that fills 100% of the width.
export function StackedBar({ parts, scaleTotal, label }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  const width = scaleTotal ? (total / scaleTotal) * 100 : 0;
  return (
    <div className="sbar-track">
      <div className="sbar" style={{ width: `${width}%` }}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <span
              key={p.key}
              className={`seg ${p.key}`}
              style={{ flex: p.value }}
              onPointerMove={(e) => showTip(e, label, `${p.name}: ${p.value} (${pct(p.value, total)}%)`)}
              onPointerLeave={hideTip}
            />
          ))}
      </div>
    </div>
  );
}

export function ChartLegend() {
  return (
    <ul className="chart-legend">
      {STATUSES.map((s) => (
        <li key={s}>
          <span className={`dot ${s}`} />
          {STATUS_LABEL[s]}
        </li>
      ))}
    </ul>
  );
}

export function ChartTooltip() {
  const tip = useTooltip();
  return (
    <div className="chart-tip" hidden={!tip.visible} style={{ transform: `translate(${tip.x}px, ${tip.y}px)` }}>
      <b>{tip.title}</b>
      <br />
      {tip.text}
    </div>
  );
}
