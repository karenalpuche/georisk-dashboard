import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

const RISK_CATEGORIES = [
  "Trade & Sanctions",
  "Currency & Capital Controls",
  "Sovereign & Political Stability",
  "Security & Conflict",
  "Legal & Contract Enforceability",
  "IP & Technology Transfer",
];

// Agent 1: Risk & Policy Extractor
async function extractRisks(company: string) {
  const response = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: `You are a geopolitical risk analyst. Given a company name, identify its key geopolitical risk factors.

Return a JSON array of risk factors. Each factor should have:
- category: one of ${JSON.stringify(RISK_CATEGORIES)}
- specificRisk: a specific risk (e.g., "US-China semiconductor export controls")
- description: 1-2 sentence description
- countries: array of country names involved
- source: what type of document/disclosure this would be found in (e.g., "10-K Filing", "Annual Report", "SEC Disclosure")

Return 8-12 risk factors covering multiple categories. Be specific to this company's actual business and geographies.
Return ONLY valid JSON array, no markdown.`,
      },
      {
        role: "user",
        content: `Analyze geopolitical risk factors for: ${company}`,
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

// Agent 2: News Scraper - uses NewsAPI
async function scrapeNews(risks: Array<{ category: string; specificRisk: string; countries: string[] }>) {
  const newsApiKey = process.env.NEWS_API_KEY;
  const allEvents: Array<{
    title: string;
    description: string;
    source: string;
    publishedAt: string;
    url: string;
    relevantRisk: string;
  }> = [];

  // Build search queries from risk factors
  const queries = risks.slice(0, 6).map((r) => {
    const countryTerms = r.countries.slice(0, 2).join(" OR ");
    const riskTerms = r.specificRisk.split(" ").slice(0, 3).join(" ");
    return { query: `${countryTerms} ${riskTerms}`, risk: r.specificRisk };
  });

  for (const q of queries) {
    try {
      const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(q.query)}&sortBy=publishedAt&pageSize=3&apiKey=${newsApiKey}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.articles) {
          for (const article of data.articles) {
            allEvents.push({
              title: article.title || "",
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

// Agent 3: Scorer
async function scoreRisks(
  company: string,
  risks: Array<{ category: string; specificRisk: string; description: string; countries: string[] }>,
  events: Array<{ title: string; description: string; relevantRisk: string; source: string; publishedAt: string }>
) {
  const response = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: `You are a geopolitical risk scoring agent. Given a company's risk factors and recent news events, score each risk.

Return a JSON array of scored risks. Each item:
- category: the risk category
- specificRisk: the specific risk
- score: integer 1-10 (1=minimal, 10=critical)
- trend: "escalating" | "stable" | "de-escalating"
- rationale: 2-3 sentence explanation citing specific events
- countries: array of countries

Also compute an overallScore (weighted average, 1-10).

Return JSON object: { "overallScore": number, "scoredRisks": [...] }
Return ONLY valid JSON, no markdown.`,
      },
      {
        role: "user",
        content: `Company: ${company}

Risk Factors:
${JSON.stringify(risks, null, 2)}

Recent News Events:
${JSON.stringify(events.slice(0, 20), null, 2)}

Score each risk factor.`,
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
    const { company } = await req.json();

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
          // Agent 1: Extract risks
          send({ agent: "extractor", status: "running", message: `Analyzing ${company} risk profile...` });
          const risks = await extractRisks(company);
          send({ agent: "extractor", status: "complete", message: `Found ${risks.length} risk factors`, data: risks });

          // Agent 2: Scrape news
          send({ agent: "scraper", status: "running", message: "Scanning news sources for relevant events..." });
          const events = await scrapeNews(risks);
          send({ agent: "scraper", status: "complete", message: `Found ${events.length} relevant events`, data: events });

          // Agent 3: Score
          send({ agent: "scorer", status: "running", message: "Scoring risks against current conditions..." });
          const scores = await scoreRisks(company, risks, events);
          send({
            agent: "scorer",
            status: "complete",
            message: "Risk scoring complete",
            data: {
              company,
              overallScore: scores.overallScore,
              riskProfile: risks,
              scoredRisks: scores.scoredRisks?.map((sr: Record<string, unknown>, i: number) => ({
                ...sr,
                events: events.filter((e) => e.relevantRisk === (risks[i]?.specificRisk || sr.specificRisk)).slice(0, 3),
                countries: risks[i]?.countries || sr.countries || [],
              })) || [],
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
