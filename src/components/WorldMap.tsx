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


// Equirectangular projection scaled to 1000x400
function project(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * 1000;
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
    <div className="relative w-full" style={{ minHeight: 220 }}>
      <svg viewBox="0 0 1000 400" className="w-full h-full">
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle grid */}
        {Array.from({ length: 13 }, (_, i) => (
          <line
            key={`vl-${i}`}
            x1={i * (1000 / 12)}
            y1={0}
            x2={i * (1000 / 12)}
            y2={400}
            stroke="#1e3a5f"
            strokeWidth={0.3}
            opacity={0.2}
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line
            key={`hl-${i}`}
            x1={0}
            y1={i * (400 / 6)}
            x2={1000}
            y2={i * (400 / 6)}
            stroke="#1e3a5f"
            strokeWidth={0.3}
            opacity={0.2}
          />
        ))}

        {/* Connection lines between related risk countries */}
        {scoredRisks.map((risk, ri) => {
          const countries = (risk.countries || []).filter((c) => COUNTRY_COORDS[c]);
          if (countries.length < 2) return null;
          return countries.slice(1).map((c, ci) => {
            const [x1, y1] = project(...COUNTRY_COORDS[countries[0]]);
            const [x2, y2] = project(...COUNTRY_COORDS[c]);
            const color = getScoreColor(risk.score);
            return (
              <line
                key={`conn-${ri}-${ci}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth={0.8}
                opacity={0.2}
                strokeDasharray="6,4"
              />
            );
          });
        })}

        {/* Country dots - inactive ones first */}
        {Object.entries(COUNTRY_COORDS).map(([country, [lon, lat]]) => {
          const [x, y] = project(lon, lat);
          const data = countryScores[country];
          if (data) return null; // render active ones separately on top
          return (
            <circle
              key={country}
              cx={x}
              cy={y}
              r={2.5}
              fill="#1e3a5f"
              opacity={0.5}
            />
          );
        })}

        {/* Active country dots (rendered on top) */}
        {Object.entries(COUNTRY_COORDS).map(([country, [lon, lat]]) => {
          const [x, y] = project(lon, lat);
          const data = countryScores[country];
          if (!data) return null;

          const score = data.score;
          const color = getScoreColor(score);
          const glowColor = getScoreGlow(score);

          return (
            <g key={country}>
              {/* Outer glow ring */}
              <circle
                cx={x}
                cy={y}
                r={18 + score}
                fill="none"
                stroke={glowColor}
                strokeWidth={1.2}
                opacity={0.3}
              >
                <animate
                  attributeName="r"
                  values={`${14 + score};${22 + score};${14 + score}`}
                  dur="3s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.3;0.08;0.3"
                  dur="3s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Inner glow */}
              <circle cx={x} cy={y} r={10 + score * 0.6} fill={color} opacity={0.12} />

              {/* Dot */}
              <circle cx={x} cy={y} r={5} fill={color} filter="url(#glow)" />

              {/* Country label — bigger and bolder */}
              <text
                x={x}
                y={y - 16 - score * 0.5}
                textAnchor="middle"
                fill={color}
                fontSize={12}
                fontFamily="monospace"
                fontWeight="bold"
                filter="url(#glow)"
              >
                {country}
              </text>

              {/* Score badge */}
              <rect
                x={x - 10}
                y={y - 14 - score * 0.5 + 3}
                width={20}
                height={13}
                rx={3}
                fill="#0d1117"
                stroke={color}
                strokeWidth={0.8}
                opacity={0.9}
              />
              <text
                x={x}
                y={y - 14 - score * 0.5 + 13}
                textAnchor="middle"
                fill={color}
                fontSize={9}
                fontFamily="monospace"
                fontWeight="bold"
              >
                {score}
              </text>

              {/* Escalating indicator */}
              {data.trend === "escalating" && (
                <text
                  x={x + 14}
                  y={y - 14 - score * 0.5 + 13}
                  fill="#ff4444"
                  fontSize={10}
                  fontFamily="monospace"
                >
                  ▲
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-2 right-3 flex gap-4 text-[11px] font-mono opacity-80">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00ff88]" /> Low
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" /> Medium
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ffaa00]" /> High
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ff4444]" /> Critical
        </span>
      </div>
    </div>
  );
}
