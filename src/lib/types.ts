export interface RiskFactor {
  category: string;
  specificRisk: string;
  description: string;
  countries: string[];
  source: string;
}

export interface NewsEvent {
  title: string;
  description: string;
  source: string;
  publishedAt: string;
  url: string;
  relevantRisk: string;
  sentiment: "escalating" | "stable" | "de-escalating";
}

export interface ScoredRisk {
  category: string;
  specificRisk: string;
  score: number; // 1-10
  trend: "escalating" | "stable" | "de-escalating";
  rationale: string;
  events: NewsEvent[];
  countries: string[];
}

export interface CompanyAnalysis {
  company: string;
  overallScore: number;
  riskProfile: RiskFactor[];
  scoredRisks: ScoredRisk[];
  timestamp: string;
}

export interface AgentStatus {
  agent: "extractor" | "scraper" | "scorer";
  status: "idle" | "running" | "complete" | "error";
  message: string;
}

export const RISK_CATEGORIES = [
  "Trade & Sanctions",
  "Currency & Capital Controls",
  "Sovereign & Political Stability",
  "Security & Conflict",
  "Legal & Contract Enforceability",
  "IP & Technology Transfer",
] as const;

export const COUNTRY_COORDS: Record<string, [number, number]> = {
  "China": [104, 35],
  "United States": [-95, 38],
  "Taiwan": [121, 23.5],
  "Japan": [138, 36],
  "South Korea": [128, 36],
  "India": [78, 22],
  "Russia": [100, 60],
  "Germany": [10, 51],
  "United Kingdom": [-2, 54],
  "Singapore": [104, 1.3],
  "Vietnam": [108, 16],
  "Indonesia": [120, -2],
  "Brazil": [-51, -10],
  "Mexico": [-102, 23],
  "Saudi Arabia": [45, 24],
  "Iran": [53, 32],
  "Turkey": [35, 39],
  "EU": [15, 50],
  "Netherlands": [5.3, 52.1],
  "France": [2.2, 46.6],
  "Australia": [134, -25],
  "Canada": [-106, 56],
  "Israel": [35, 31.5],
  "Ukraine": [32, 49],
  "Philippines": [122, 12],
  "Thailand": [101, 15],
  "Bangladesh": [90, 24],
  "Ethiopia": [40, 9],
  "Nigeria": [8, 10],
  "South Africa": [25, -29],
};
