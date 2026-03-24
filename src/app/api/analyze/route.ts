import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

function getGroq() {
  return new OpenAI({
    apiKey: process.env.GROQ_API_KEY || "",
    baseURL: "https://api.groq.com/openai/v1",
  });
}

const RISK_CATEGORIES = [
  "Trade & Sanctions",
  "Currency & Capital Controls",
  "Sovereign & Political Stability",
  "Security & Conflict",
  "Legal & Contract Enforceability",
  "IP & Technology Transfer",
];

// Fetch basic info from company URL to give the LLM context
async function fetchCompanyContext(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GeoRiskBot/1.0)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return "";
    const html = await res.text();
    // Extract title and meta description
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
    const ogDescMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    const parts = [
      titleMatch?.[1]?.trim(),
      descMatch?.[1]?.trim(),
      ogDescMatch?.[1]?.trim(),
    ].filter(Boolean);
    // Also grab some visible text (first 1000 chars of body text)
    const bodyText = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1500);
    return `Website info: ${parts.join(" | ")}\nPage content excerpt: ${bodyText}`;
  } catch {
    return "";
  }
}

// Agent 1: Risk & Policy Extractor
async function extractRisks(company: string, companyContext: string) {
  const contextBlock = companyContext
    ? `\n\nHere is context scraped from the company's website to help you understand what they do:\n${companyContext}`
    : "";

  const response = await getGroq().chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: `You are a geopolitical risk analyst. Given a company name and optional website context, identify its key geopolitical risk factors.

Return a JSON array of risk factors. Each factor should have:
- category: one of ${JSON.stringify(RISK_CATEGORIES)}
- specificRisk: a specific risk (e.g., "US-China semiconductor export controls")
- description: 1-2 sentence description
- countries: array of country names involved
- source: what type of document/disclosure this would be found in (e.g., "10-K Filing", "Annual Report", "SEC Disclosure")
- newsSearchTerms: 2-3 specific search terms that would find relevant NEWS articles about THIS specific risk (e.g., "TSMC chip export ban", "semiconductor sanctions China"). Be specific — generic terms return irrelevant results.

Return 8-12 risk factors covering multiple categories. Be specific to this company's actual business and geographies.
Return ONLY valid JSON array, no markdown.`,
      },
      {
        role: "user",
        content: `Analyze geopolitical risk factors for: ${company}${contextBlock}`,
      },
    ],
  });

  const content = response.choices[0].message.content || "[]";
  try {
    return JSON.parse(content.replace(/```json?\n?/g, "").replace(/```/g, "").trim());
  } catch {
    return [];
  }
}

// Agent 2: News Scraper - uses NewsAPI with company-specific queries
async function scrapeNews(
  company: string,
  risks: Array<{ category: string; specificRisk: string; countries: string[]; newsSearchTerms?: string[] }>
) {
  const newsApiKey = process.env.NEWS_API_KEY;
  const allEvents: Array<{
    title: string;
    description: string;
    source: string;
    publishedAt: string;
    url: string;
    relevantRisk: string;
  }> = [];

  // Build targeted search queries from risk factors
  const queries = risks.slice(0, 8).map((r) => {
    // Use the LLM-generated search terms if available, otherwise fall back
    if (r.newsSearchTerms && r.newsSearchTerms.length > 0) {
      return { query: r.newsSearchTerms[0], risk: r.specificRisk };
    }
    // Fallback: company name + key risk terms
    const riskTerms = r.specificRisk.split(" ").slice(0, 4).join(" ");
    return { query: `${company} ${riskTerms}`, risk: r.specificRisk };
  });

  for (const q of queries) {
    try {
      const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(q.query)}&sortBy=relevancy&pageSize=5&apiKey=${newsApiKey}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.articles) {
          for (const article of data.articles) {
            // Skip articles with [Removed] title (NewsAPI placeholder)
            if (!article.title || article.title === "[Removed]") continue;
            allEvents.push({
              title: article.title,
              description: article.description || "",
              source: article.source?.name || "Unknown",
              publishedAt: article.publishedAt || new Date().toISOString(),
              url: article.url || "",
              relevantRisk: q.risk,
            });
          }
        }
      }
    } catch {
      // continue with other queries
    }
  }

  return allEvents;
}

// Agent 3: Scorer — also filters news for relevance
async function scoreRisks(
  company: string,
  risks: Array<{ category: string; specificRisk: string; description: string; countries: string[] }>,
  events: Array<{ title: string; description: string; relevantRisk: string; source: string; publishedAt: string }>
) {
  const response = await getGroq().chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: `You are a geopolitical risk scoring agent. Given a company's risk factors and recent news events, score each risk.

IMPORTANT: For each risk, you must also select ONLY the news events that are genuinely relevant to that specific risk and to the company "${company}".
Discard news articles that are:
- About unrelated companies or industries
- Only tangentially related to the geographic region but not to the specific risk
- Generic news that doesn't impact the company's risk profile

Return a JSON object with:
{
  "overallScore": number (1-10 weighted average),
  "scoredRisks": [
    {
      "category": "the risk category",
      "specificRisk": "the specific risk",
      "score": integer 1-10,
      "trend": "escalating" | "stable" | "de-escalating",
      "rationale": "2-3 sentence explanation citing specific events",
      "countries": ["array", "of", "countries"],
      "relevantEventIndices": [0, 3, 7]  // indices of genuinely relevant events from the events array
    }
  ]
}

Return ONLY valid JSON, no markdown.`,
      },
      {
        role: "user",
        content: `Company: ${company}

Risk Factors:
${JSON.stringify(risks, null, 2)}

Recent News Events (with indices):
${events.slice(0, 30).map((e, i) => `[${i}] ${e.title} — ${e.source} (Risk: ${e.relevantRisk})`).join("\n")}

Score each risk factor and select only truly relevant events for each.`,
      },
    ],
  });

  const content = response.choices[0].message.content || '{"overallScore":5,"scoredRisks":[]}';
  try {
    return JSON.parse(content.replace(/```json?\n?/g, "").replace(/```/g, "").trim());
  } catch {
    return { overallScore: 5, scoredRisks: [] };
  }
}

export async function POST(req: NextRequest) {
  try {
    const { company, url: companyUrl } = await req.json();

    if (!company) {
      return NextResponse.json({ error: "Company name required" }, { status: 400 });
    }

    // Create a streaming response using SSE
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          // Fetch company context from URL in parallel with starting
          let companyContext = "";
          if (companyUrl) {
            send({ agent: "extractor", status: "running", message: `Fetching context from ${companyUrl}...` });
            companyContext = await fetchCompanyContext(companyUrl);
          }

          // Agent 1: Extract risks
          send({ agent: "extractor", status: "running", message: `Analyzing ${company} risk profile...` });
          const risks = await extractRisks(company, companyContext);
          send({ agent: "extractor", status: "complete", message: `Found ${risks.length} risk factors`, data: risks });

          // Agent 2: Scrape news
          send({ agent: "scraper", status: "running", message: "Scanning news sources for relevant events..." });
          const events = await scrapeNews(company, risks);
          send({ agent: "scraper", status: "complete", message: `Found ${events.length} relevant events`, data: events });

          // Agent 3: Score + filter news relevance
          send({ agent: "scorer", status: "running", message: "Scoring risks and filtering relevant news..." });
          const scores = await scoreRisks(company, risks, events);

          // Map events using LLM-selected indices for relevance
          const scoredRisks = scores.scoredRisks?.map((sr: Record<string, unknown>, i: number) => {
            const relevantIndices = (sr.relevantEventIndices as number[]) || [];
            const filteredEvents = relevantIndices
              .filter((idx: number) => idx >= 0 && idx < events.length)
              .map((idx: number) => events[idx])
              .slice(0, 3);

            // Fallback: if no indices provided, match by risk name
            const finalEvents = filteredEvents.length > 0
              ? filteredEvents
              : events
                  .filter((e) => e.relevantRisk === (risks[i]?.specificRisk || sr.specificRisk))
                  .slice(0, 3);

            return {
              ...sr,
              events: finalEvents,
              countries: risks[i]?.countries || sr.countries || [],
            };
          }) || [];

          send({
            agent: "scorer",
            status: "complete",
            message: "Risk scoring complete",
            data: {
              company,
              overallScore: scores.overallScore,
              riskProfile: risks,
              scoredRisks,
              timestamp: new Date().toISOString(),
            },
          });

          send({ done: true });
        } catch (error) {
          send({ error: String(error) });
        }

        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch {
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
