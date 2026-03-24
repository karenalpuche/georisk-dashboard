"use client";

import { useState, useCallback } from "react";
import WorldMap from "@/components/WorldMap";
import AgentPipeline from "@/components/AgentPipeline";
import RiskScoreCard from "@/components/RiskScoreCard";
import type { CompanyAnalysis, AgentStatus, ScoredRisk } from "@/lib/types";

const DEMO_COMPANIES = [
  { name: "TSMC", url: "https://www.tsmc.com", desc: "Taiwan Semiconductor — world's largest chip foundry" },
  { name: "Shein", url: "https://www.shein.com", desc: "Fast fashion e-commerce, HQ in Singapore, manufacturing in China" },
  { name: "ByteDance", url: "https://www.bytedance.com", desc: "TikTok parent company, Chinese tech giant" },
];

function getOverallColor(score: number) {
  if (score >= 8) return "#ff4444";
  if (score >= 6) return "#ffaa00";
  if (score >= 4) return "#3b82f6";
  return "#00ff88";
}

function getOverallLabel(score: number) {
  if (score >= 8) return "CRITICAL";
  if (score >= 6) return "HIGH";
  if (score >= 4) return "ELEVATED";
  return "LOW";
}

export default function Dashboard() {
  const [company, setCompany] = useState("");
  const [companyUrl, setCompanyUrl] = useState("");
  const [analysis, setAnalysis] = useState<CompanyAnalysis | null>(null);
  const [agents, setAgents] = useState<AgentStatus[]>([
    { agent: "extractor", status: "idle", message: "" },
    { agent: "scraper", status: "idle", message: "" },
    { agent: "scorer", status: "idle", message: "" },
  ]);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const runAnalysis = useCallback(async (companyName: string, url?: string) => {
    setIsRunning(true);
    setAnalysis(null);
    setCompany(companyName);
    if (url) setCompanyUrl(url);
    setSelectedCategory(null);
    setAgents([
      { agent: "extractor", status: "idle", message: "" },
      { agent: "scraper", status: "idle", message: "" },
      { agent: "scorer", status: "idle", message: "" },
    ]);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company: companyName, url: url || companyUrl }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) return;

      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.done) {
                setIsRunning(false);
                continue;
              }

              if (data.error) {
                setIsRunning(false);
                continue;
              }

              if (data.agent) {
                setAgents((prev) =>
                  prev.map((a) =>
                    a.agent === data.agent ? { ...a, status: data.status, message: data.message } : a
                  )
                );

                if (data.agent === "scorer" && data.status === "complete" && data.data) {
                  setAnalysis(data.data);
                }
              }
            } catch {
              // parse error, continue
            }
          }
        }
      }
    } catch {
      setIsRunning(false);
    }
  }, []);

  const filteredRisks: ScoredRisk[] = analysis?.scoredRisks
    ? selectedCategory
      ? analysis.scoredRisks.filter((r) => r.category === selectedCategory)
      : analysis.scoredRisks
    : [];

  // Category summary
  const categoryScores: Record<string, { avg: number; count: number; maxTrend: string }> = {};
  for (const r of analysis?.scoredRisks || []) {
    if (!categoryScores[r.category]) {
      categoryScores[r.category] = { avg: 0, count: 0, maxTrend: "stable" };
    }
    categoryScores[r.category].avg += r.score;
    categoryScores[r.category].count++;
    if (r.trend === "escalating") categoryScores[r.category].maxTrend = "escalating";
  }
  for (const k of Object.keys(categoryScores)) {
    categoryScores[k].avg = Math.round(categoryScores[k].avg / categoryScores[k].count);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-[#1e3a5f] bg-[#0d1117] px-4 py-2">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-[#00ff88] font-bold text-lg tracking-wider">◆ GEORISK</div>
            <span className="text-gray-600 text-xs">TERMINAL v1.0</span>
            <span className="flex items-center gap-1.5 text-[10px] ml-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] pulse-dot" />
              <span className="text-gray-500">LIVE</span>
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-gray-500 font-mono">
            <span>{new Date().toLocaleString("en-US", { timeZone: "UTC" })} UTC</span>
          </div>
        </div>
      </header>

      {/* Agent Pipeline Status */}
      <div className="border-b border-[#1e3a5f] bg-[#0d1117]/50 px-4 py-2">
        <div className="max-w-[1600px] mx-auto">
          <AgentPipeline agents={agents} />
        </div>
      </div>

      <main className="flex-1 max-w-[1600px] mx-auto w-full p-4">
        {/* Search Bar */}
        <div className="mb-4">
          <div className="flex gap-2">
            <div className="flex-1 flex gap-2">
              <div className="w-1/3 relative">
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && company && companyUrl && !isRunning && runAnalysis(company)}
                  placeholder="Company name..."
                  className="w-full bg-[#1a2332] border border-[#1e3a5f] rounded px-4 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500/50 font-mono"
                  disabled={isRunning}
                />
              </div>
              <div className="flex-1 relative">
                <input
                  type="url"
                  value={companyUrl}
                  onChange={(e) => setCompanyUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && company && companyUrl && !isRunning && runAnalysis(company)}
                  placeholder="Company URL (e.g., https://www.tsmc.com)..."
                  className="w-full bg-[#1a2332] border border-[#1e3a5f] rounded px-4 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500/50 font-mono"
                  disabled={isRunning}
                />
                {isRunning && (
                  <div className="absolute top-0 left-0 w-full h-full overflow-hidden rounded pointer-events-none">
                    <div className="h-0.5 w-1/3 bg-blue-500/50 scan-line" />
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => company && companyUrl && !isRunning && runAnalysis(company)}
              disabled={isRunning || !company || !companyUrl}
              className="px-6 py-2.5 bg-[#00ff88]/10 border border-[#00ff88]/30 rounded text-[#00ff88] text-sm font-mono hover:bg-[#00ff88]/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              {isRunning ? "ANALYZING..." : "ANALYZE"}
            </button>
          </div>

          {/* Quick select */}
          <div className="flex gap-2 mt-2">
            <span className="text-[10px] text-gray-600 uppercase tracking-wider py-1">Quick:</span>
            {DEMO_COMPANIES.map((c) => (
              <button
                key={c.name}
                onClick={() => {
                  if (!isRunning) {
                    setCompany(c.name);
                    setCompanyUrl(c.url);
                    runAnalysis(c.name, c.url);
                  }
                }}
                disabled={isRunning}
                className="px-3 py-1 text-xs bg-[#1a2332] border border-[#1e3a5f] rounded text-gray-400 hover:text-gray-200 hover:border-gray-500 disabled:opacity-30 transition-colors font-mono"
                title={c.desc}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Dashboard Content */}
        {analysis && (
          <div className="grid grid-cols-12 gap-4">
            {/* Left: Overall Score + Map */}
            <div className="col-span-12 lg:col-span-8 space-y-4">
              {/* Overall Score Banner */}
              <div className="bg-[#1a2332] border border-[#1e3a5f] rounded p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
                    Composite Risk Score
                  </div>
                  <div className="text-2xl font-bold" style={{ color: getOverallColor(analysis.overallScore) }}>
                    {analysis.company}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {analysis.scoredRisks?.length || 0} risk factors analyzed •{" "}
                    {new Date(analysis.timestamp).toLocaleString()}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className="text-5xl font-bold"
                    style={{ color: getOverallColor(analysis.overallScore) }}
                  >
                    {analysis.overallScore}
                    <span className="text-lg text-gray-600">/10</span>
                  </div>
                  <div
                    className="text-xs font-bold tracking-wider mt-1"
                    style={{ color: getOverallColor(analysis.overallScore) }}
                  >
                    {getOverallLabel(analysis.overallScore)}
                  </div>
                </div>
              </div>

              {/* World Map */}
              <div className="bg-[#1a2332] border border-[#1e3a5f] rounded p-3">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">
                  Geographic Risk Distribution
                </div>
                <WorldMap scoredRisks={analysis.scoredRisks || []} />
              </div>

              {/* Risk Cards */}
              <div>
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">
                  Individual Risk Factors {selectedCategory && `• ${selectedCategory}`}
                  {selectedCategory && (
                    <button
                      onClick={() => setSelectedCategory(null)}
                      className="ml-2 text-blue-400 hover:text-blue-300"
                    >
                      [clear]
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {filteredRisks
                    .sort((a, b) => b.score - a.score)
                    .map((risk, i) => (
                      <RiskScoreCard key={i} risk={risk} />
                    ))}
                </div>
              </div>
            </div>

            {/* Right: Category Summary + Events */}
            <div className="col-span-12 lg:col-span-4 space-y-4">
              {/* Category Summary */}
              <div className="bg-[#1a2332] border border-[#1e3a5f] rounded p-3">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-3">
                  Risk Categories
                </div>
                <div className="space-y-2">
                  {Object.entries(categoryScores)
                    .sort(([, a], [, b]) => b.avg - a.avg)
                    .map(([cat, data]) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                        className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left transition-colors ${
                          selectedCategory === cat
                            ? "bg-blue-500/10 border border-blue-500/30"
                            : "hover:bg-[#111827] border border-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: getOverallColor(data.avg) }}
                          />
                          <span className="text-xs text-gray-300 truncate">{cat}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {data.maxTrend === "escalating" && (
                            <span className="text-[10px] text-[#ff4444]">▲</span>
                          )}
                          <span
                            className="text-sm font-bold font-mono"
                            style={{ color: getOverallColor(data.avg) }}
                          >
                            {data.avg}
                          </span>
                        </div>
                      </button>
                    ))}
                </div>
              </div>

              {/* Recent Events Feed */}
              <div className="bg-[#1a2332] border border-[#1e3a5f] rounded p-3">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff4444] pulse-dot" />
                  Live Event Feed
                </div>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {analysis.scoredRisks
                    ?.flatMap((r) => (r.events || []).map((e) => ({ ...e, riskScore: r.score })))
                    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
                    .slice(0, 15)
                    .map((event, i) => (
                      <div key={i} className="border-l-2 pl-2 py-1" style={{ borderColor: getOverallColor(event.riskScore) }}>
                        <div className="text-[11px] text-gray-300 leading-snug">{event.title}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-gray-600">{event.source}</span>
                          <span className="text-[10px] text-gray-700">•</span>
                          <span className="text-[10px] text-gray-600">
                            {new Date(event.publishedAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                    ))}
                  {(!analysis.scoredRisks ||
                    analysis.scoredRisks.flatMap((r) => r.events || []).length === 0) && (
                    <div className="text-xs text-gray-600 text-center py-4">No events captured</div>
                  )}
                </div>
              </div>

              {/* Data Sources */}
              <div className="bg-[#1a2332] border border-[#1e3a5f] rounded p-3">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">Architecture</div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Agent 1</span>
                    <span className="text-gray-400">Llama 3.3 70B → Risk Extraction</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Agent 2</span>
                    <span className="text-gray-400">NewsAPI → Event Mapping</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Agent 3</span>
                    <span className="text-gray-400">Llama 3.3 70B → Risk Scoring</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Empty state */}
        {!analysis && !isRunning && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-4xl mb-4 opacity-20">◆</div>
            <div className="text-gray-500 text-sm font-mono">
              Enter a company name and URL to analyze geopolitical risk exposure
            </div>
            <div className="text-gray-700 text-xs font-mono mt-2">
              Three-agent pipeline: Extract → Scrape → Score
            </div>
          </div>
        )}

        {/* Loading state */}
        {isRunning && !analysis && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-2xl mb-4 animate-pulse text-blue-400">◆</div>
            <div className="text-gray-400 text-sm font-mono">
              {agents.find((a) => a.status === "running")?.message || "Initializing agents..."}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1e3a5f] px-4 py-1.5 text-[10px] text-gray-700 font-mono flex justify-between">
        <span>GEORISK TERMINAL • LTV WORKSHOP • THREE-AGENT ARCHITECTURE</span>
        <span>POWERED BY LLAMA 3.3 70B (GROQ) + NEWSAPI</span>
      </footer>
    </div>
  );
}
