"use client";

import { useState } from "react";
import type { ScoredRisk } from "@/lib/types";

interface RiskScoreCardProps {
  risk: ScoredRisk;
}

function getScoreColor(score: number): string {
  if (score >= 8) return "#ff4444";
  if (score >= 6) return "#ffaa00";
  if (score >= 4) return "#3b82f6";
  return "#00ff88";
}

function getTrendIcon(trend: string) {
  switch (trend) {
    case "escalating":
      return "▲";
    case "de-escalating":
      return "▼";
    default:
      return "─";
  }
}

function getTrendColor(trend: string) {
  switch (trend) {
    case "escalating":
      return "text-[#ff4444]";
    case "de-escalating":
      return "text-[#00ff88]";
    default:
      return "text-gray-500";
  }
}

export default function RiskScoreCard({ risk }: RiskScoreCardProps) {
  const [expanded, setExpanded] = useState(false);
  const color = getScoreColor(risk.score);

  return (
    <div
      className="risk-card rounded bg-[#1a2332] p-3 cursor-pointer"
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">{risk.category}</div>
          <div className="text-sm text-gray-200 font-medium truncate">{risk.specificRisk}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-xs ${getTrendColor(risk.trend)}`}>{getTrendIcon(risk.trend)}</span>
          <div
            className="w-10 h-10 rounded flex items-center justify-center text-lg font-bold"
            style={{ backgroundColor: `${color}15`, color, border: `1px solid ${color}30` }}
          >
            {risk.score}
          </div>
        </div>
      </div>

      {/* Score bar */}
      <div className="mt-2 h-1 bg-[#111827] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full score-bar"
          style={{ width: `${risk.score * 10}%`, backgroundColor: color }}
        />
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 text-xs">
          <div className="text-gray-400 leading-relaxed">{risk.rationale}</div>

          {risk.countries?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {risk.countries.map((c) => (
                <span key={c} className="px-1.5 py-0.5 bg-[#111827] rounded text-gray-500 text-[10px]">
                  {c}
                </span>
              ))}
            </div>
          )}

          {risk.events?.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-[#1e3a5f]">
              <div className="text-gray-500 uppercase tracking-wider text-[10px]">Related Events</div>
              {risk.events.map((e, i) => (
                <div key={i} className="flex gap-2 text-[11px]">
                  <span className="text-gray-600 shrink-0">
                    {new Date(e.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                  <span className="text-gray-400">{e.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
