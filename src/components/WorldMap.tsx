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

// Simplified world map paths (equirectangular projection, viewBox 0 0 1000 500)
// These are simplified continent/landmass outlines
const WORLD_PATHS = [
  // North America
  "M 65 85 L 85 80 L 110 75 L 130 80 L 155 78 L 175 85 L 190 95 L 200 110 L 215 115 L 225 130 L 235 145 L 240 160 L 238 175 L 230 185 L 220 190 L 210 200 L 200 210 L 195 215 L 185 220 L 178 225 L 170 218 L 162 210 L 150 205 L 140 195 L 130 190 L 125 185 L 120 175 L 115 165 L 100 160 L 90 150 L 80 140 L 70 130 L 60 120 L 55 110 L 52 100 L 58 90 Z",
  // South America
  "M 195 250 L 210 245 L 225 250 L 235 260 L 240 275 L 245 290 L 248 305 L 250 320 L 248 335 L 245 350 L 240 365 L 232 375 L 222 385 L 215 390 L 208 380 L 202 365 L 198 350 L 195 335 L 192 320 L 190 305 L 188 290 L 188 275 L 190 260 Z",
  // Europe
  "M 440 72 L 455 68 L 470 70 L 485 75 L 500 80 L 510 85 L 515 95 L 520 105 L 518 115 L 510 120 L 500 125 L 490 130 L 480 135 L 470 138 L 460 140 L 450 135 L 442 128 L 438 118 L 435 108 L 432 98 L 435 88 L 438 80 Z",
  // Africa
  "M 460 160 L 475 155 L 490 158 L 505 162 L 520 165 L 530 172 L 538 182 L 542 195 L 545 210 L 548 225 L 550 240 L 548 255 L 545 270 L 540 285 L 532 298 L 522 310 L 510 318 L 498 322 L 488 318 L 480 310 L 472 298 L 465 285 L 460 270 L 456 255 L 453 240 L 452 225 L 450 210 L 448 195 L 448 180 L 450 170 Z",
  // Asia (main mass)
  "M 525 60 L 550 55 L 575 50 L 600 48 L 625 50 L 650 52 L 675 55 L 700 60 L 720 65 L 740 70 L 760 80 L 775 90 L 785 100 L 790 115 L 785 130 L 775 140 L 760 148 L 745 155 L 730 160 L 715 165 L 700 170 L 685 175 L 670 178 L 655 175 L 640 170 L 625 168 L 610 170 L 595 172 L 580 168 L 565 160 L 550 155 L 540 148 L 532 138 L 528 125 L 525 112 L 522 100 L 520 88 L 522 75 Z",
  // India subcontinent
  "M 630 170 L 645 168 L 660 172 L 668 180 L 672 192 L 670 205 L 665 218 L 658 228 L 648 232 L 640 228 L 632 220 L 625 208 L 622 195 L 623 182 Z",
  // Southeast Asia / Indonesia
  "M 715 185 L 730 182 L 745 185 L 755 190 L 762 198 L 765 205 L 760 212 L 750 215 L 740 218 L 735 225 L 742 230 L 755 232 L 768 228 L 778 232 L 785 238 L 782 245 L 772 248 L 760 245 L 748 242 L 738 240 L 728 238 L 718 235 L 710 228 L 705 218 L 702 208 L 705 198 L 710 190 Z",
  // Australia
  "M 755 280 L 775 272 L 795 268 L 815 270 L 832 275 L 845 285 L 850 298 L 848 312 L 840 325 L 828 335 L 815 340 L 800 342 L 785 340 L 772 335 L 762 325 L 755 315 L 750 302 L 750 290 Z",
  // Japan
  "M 790 100 L 798 95 L 805 100 L 808 110 L 805 120 L 798 125 L 792 118 L 790 110 Z",
  // UK / British Isles
  "M 445 80 L 450 76 L 455 78 L 458 84 L 455 90 L 448 92 L 444 88 Z",
  // Greenland
  "M 270 30 L 295 25 L 315 28 L 330 35 L 335 48 L 330 58 L 318 65 L 305 68 L 290 65 L 278 58 L 270 48 L 268 38 Z",
];

// Simple equirectangular projection scaled to 1000x500
function project(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 500;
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
    <div className="relative w-full" style={{ minHeight: 380 }}>
      <svg viewBox="0 0 1000 500" className="w-full h-full">
        <defs>
          {/* Glow filter for active countries */}
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-strong">
            <feGaussianBlur stdDeviation="6" result="coloredBlur" />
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
            y2={500}
            stroke="#1e3a5f"
            strokeWidth={0.3}
            opacity={0.2}
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line
            key={`hl-${i}`}
            x1={0}
            y1={i * (500 / 6)}
            x2={1000}
            y2={i * (500 / 6)}
            stroke="#1e3a5f"
            strokeWidth={0.3}
            opacity={0.2}
          />
        ))}

        {/* World landmass outlines */}
        {WORLD_PATHS.map((path, i) => (
          <path
            key={`land-${i}`}
            d={path}
            fill="#0f2035"
            stroke="#1e3a5f"
            strokeWidth={0.8}
            opacity={0.7}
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
