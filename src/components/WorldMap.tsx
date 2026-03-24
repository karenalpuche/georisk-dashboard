"use client";

import { COUNTRY_COORDS } from "@/lib/types";
import type { ScoredRisk } from "@/lib/types";

interface WorldMapProps {
  scoredRisks: ScoredRisk[];
}

function getScoreColor(score: number): string {
  if (score >= 8) return "#ff4444";
  if (score >= 6) return "#ffaa00";
  if (score >= 4) return "#3b82f6";
  return "#00ff88";
}

function getScoreGlow(score: number): string {
  if (score >= 8) return "rgba(255,68,68,0.6)";
  if (score >= 6) return "rgba(255,170,0,0.6)";
  if (score >= 4) return "rgba(59,130,246,0.4)";
  return "rgba(0,255,136,0.3)";
}

// Simple equirectangular projection
function project(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * 800;
  const y = ((90 - lat) / 180) * 400;
  return [x, y];
}

export default function WorldMap({ scoredRisks }: WorldMapProps) {
  // Aggregate country scores
  const countryScores: Record<string, { score: number; risks: string[]; trend: string }> = {};

  for (const risk of scoredRisks) {
    for (const country of risk.countries || []) {
      if (!countryScores[country]) {
        countryScores[country] = { score: 0, risks: [], trend: "stable" };
      }
      countryScores[country].score = Math.max(countryScores[country].score, risk.score);
      countryScores[country].risks.push(risk.specificRisk);
      if (risk.trend === "escalating") countryScores[country].trend = "escalating";
    }
  }

  return (
    <div className="relative w-full h-full" style={{ minHeight: 300 }}>
      <svg viewBox="0 0 800 400" className="w-full h-full">
        {/* Grid lines */}
        {Array.from({ length: 13 }, (_, i) => (
          <line
            key={`vl-${i}`}
            x1={i * (800 / 12)}
            y1={0}
            x2={i * (800 / 12)}
            y2={400}
            stroke="#1e3a5f"
            strokeWidth={0.5}
            opacity={0.3}
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line
            key={`hl-${i}`}
            x1={0}
            y1={i * (400 / 6)}
            x2={800}
            y2={i * (400 / 6)}
            stroke="#1e3a5f"
            strokeWidth={0.5}
            opacity={0.3}
          />
        ))}

        {/* Country dots */}
        {Object.entries(COUNTRY_COORDS).map(([country, [lon, lat]]) => {
          const [x, y] = project(lon, lat);
          const data = countryScores[country];
          const isActive = !!data;
          const score = data?.score || 0;
          const color = isActive ? getScoreColor(score) : "#1e3a5f";

          return (
            <g key={country}>
              {/* Glow ring for active countries */}
              {isActive && (
                <>
                  <circle
                    cx={x}
                    cy={y}
                    r={12 + score}
                    fill="none"
                    stroke={getScoreGlow(score)}
                    strokeWidth={1}
                    opacity={0.4}
                  >
                    <animate
                      attributeName="r"
                      values={`${10 + score};${16 + score};${10 + score}`}
                      dur="3s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.4;0.1;0.4"
                      dur="3s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  <circle cx={x} cy={y} r={6 + score * 0.5} fill={color} opacity={0.2} />
                </>
              )}
              <circle cx={x} cy={y} r={isActive ? 4 : 2} fill={color} opacity={isActive ? 1 : 0.4} />
              {isActive && (
                <text
                  x={x}
                  y={y - 10 - score * 0.5}
                  textAnchor="middle"
                  fill={color}
                  fontSize={8}
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {country} [{score}]
                </text>
              )}
            </g>
          );
        })}

        {/* Connection lines between related risk countries */}
        {scoredRisks.map((risk, ri) => {
          const countries = (risk.countries || []).filter((c) => COUNTRY_COORDS[c]);
          if (countries.length < 2) return null;
          return countries.slice(1).map((c, ci) => {
            const [x1, y1] = project(...COUNTRY_COORDS[countries[0]]);
            const [x2, y2] = project(...COUNTRY_COORDS[c]);
            return (
              <line
                key={`conn-${ri}-${ci}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={getScoreColor(risk.score)}
                strokeWidth={0.5}
                opacity={0.15}
                strokeDasharray="4,4"
              />
            );
          });
        })}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-2 right-2 flex gap-3 text-[10px] font-mono opacity-70">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#00ff88]" /> Low
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> Medium
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#ffaa00]" /> High
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#ff4444]" /> Critical
        </span>
      </div>
    </div>
  );
}
