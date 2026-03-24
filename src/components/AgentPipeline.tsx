"use client";

import type { AgentStatus } from "@/lib/types";

interface AgentPipelineProps {
  agents: AgentStatus[];
}

function getStatusIcon(status: string) {
  switch (status) {
    case "running":
      return "⟳";
    case "complete":
      return "✓";
    case "error":
      return "✗";
    default:
      return "○";
  }
}

function getStatusColor(status: string) {
  switch (status) {
    case "running":
      return "text-blue-400";
    case "complete":
      return "text-[#00ff88]";
    case "error":
      return "text-[#ff4444]";
    default:
      return "text-gray-600";
  }
}

function getAgentLabel(agent: string) {
  switch (agent) {
    case "extractor":
      return "AGENT 1: RISK EXTRACTOR";
    case "scraper":
      return "AGENT 2: NEWS SCRAPER";
    case "scorer":
      return "AGENT 3: RISK SCORER";
    default:
      return agent.toUpperCase();
  }
}

export default function AgentPipeline({ agents }: AgentPipelineProps) {
  return (
    <div className="flex items-center gap-2 text-xs font-mono">
      {agents.map((a, i) => (
        <div key={a.agent} className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded border ${
              a.status === "running"
                ? "border-blue-500/50 bg-blue-500/10"
                : a.status === "complete"
                ? "border-[#00ff88]/30 bg-[#00ff88]/5"
                : a.status === "error"
                ? "border-red-500/30 bg-red-500/5"
                : "border-[#1e3a5f] bg-[#1a2332]"
            }`}
          >
            <span className={`${getStatusColor(a.status)} ${a.status === "running" ? "animate-spin" : ""}`}>
              {getStatusIcon(a.status)}
            </span>
            <span className={a.status === "idle" ? "text-gray-600" : "text-gray-300"}>
              {getAgentLabel(a.agent)}
            </span>
          </div>
          {i < agents.length - 1 && (
            <span className={`text-lg ${a.status === "complete" ? "text-[#00ff88]" : "text-gray-700"}`}>→</span>
          )}
        </div>
      ))}
    </div>
  );
}
