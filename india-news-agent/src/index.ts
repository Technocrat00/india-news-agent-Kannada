#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  fetchTopHeadlines,
  fetchSearch,
  formatArticleText,
  CATEGORY_LABELS,
} from "./gnews.js";

// ── API key ──────────────────────────────────────────────────────────────────
const GNEWS_API_KEY = process.env.GNEWS_API_KEY;
if (!GNEWS_API_KEY) {
  console.error("[india-news-agent] ERROR: GNEWS_API_KEY environment variable is not set.");
  process.exit(1);
}

// ── MCP Server ───────────────────────────────────────────────────────────────
const server = new McpServer({ name: "india-news-agent", version: "0.1.0" });

// ── Tool 1: Daily India Top Headlines ────────────────────────────────────────
server.tool(
  "get_india_top_headlines",
  "ಭಾರತದ ಇಂದಿನ ಪ್ರಮುಖ ಸುದ್ದಿಗಳನ್ನು ತಂದು ಕನ್ನಡದಲ್ಲಿ ತೋರಿಸುತ್ತದೆ. " +
  "Fetches today's top news headlines from India. " +
  "Choose a category: general | nation | world | business | technology | entertainment | sports | science | health",
  {
    category: z
      .enum(["general", "world", "nation", "business", "technology", "entertainment", "sports", "science", "health"])
      .default("general")
      .describe("News category"),
    count: z.number().int().min(1).max(10).default(5).describe("Number of headlines (1–10)"),
  },
  async ({ category, count }) => {
    try {
      const data = await fetchTopHeadlines(GNEWS_API_KEY!, category, count);
      if (!data.articles?.length) {
        return { content: [{ type: "text", text: `📭 "${CATEGORY_LABELS[category]}" ವರ್ಗದಲ್ಲಿ ಸುದ್ದಿ ಸಿಗಲಿಲ್ಲ.` }] };
      }
      const today = new Date().toLocaleDateString("kn-IN", { day: "numeric", month: "long", year: "numeric" });
      const text = [
        `🇮🇳 **ಭಾರತದ ಇಂದಿನ ${CATEGORY_LABELS[category]} (${today})**`,
        `ಒಟ್ಟು ${data.articles.length} ಸುದ್ದಿಗಳು:\n`,
        data.articles.map(formatArticleText).join("\n\n"),
        `\n---\n📊 ಒಟ್ಟು ಲಭ್ಯ: ${data.totalArticles} | ಮೂಲ: GNews.io`,
      ].join("\n");
      return { content: [{ type: "text", text }] };
    } catch (err) {
      return { content: [{ type: "text", text: `❌ ದೋಷ: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
    }
  }
);

// ── Tool 2: Search India News by keyword ─────────────────────────────────────
server.tool(
  "search_india_news",
  "ಭಾರತಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ನಿರ್ದಿಷ್ಟ ವಿಷಯದ ಸುದ್ದಿಗಳನ್ನು ಹುಡುಕಿ. " +
  "Search India news by keyword — e.g. 'IPL', 'RBI', 'Bengaluru', 'election'.",
  {
    query: z.string().min(2).describe("Search keyword"),
    count: z.number().int().min(1).max(10).default(5).describe("Number of results (1–10)"),
  },
  async ({ query, count }) => {
    try {
      const data = await fetchSearch(GNEWS_API_KEY!, `${query} India`, count);
      if (!data.articles?.length) {
        return { content: [{ type: "text", text: `📭 "${query}" ಬಗ್ಗೆ ಸುದ್ದಿ ಸಿಗಲಿಲ್ಲ.` }] };
      }
      const text = [
        `🔍 **"${query}" ಕುರಿತು ಭಾರತದ ಸುದ್ದಿ**`,
        `ಒಟ್ಟು ${data.articles.length} ಫಲಿತಾಂಶ:\n`,
        data.articles.map(formatArticleText).join("\n\n"),
        `\n---\n📊 ಒಟ್ಟು ಹೊಂದಿಕೆ: ${data.totalArticles} | ಮೂಲ: GNews.io`,
      ].join("\n");
      return { content: [{ type: "text", text }] };
    } catch (err) {
      return { content: [{ type: "text", text: `❌ ದೋಷ: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
    }
  }
);

// ── Tool 3: Karnataka-specific news ──────────────────────────────────────────
server.tool(
  "get_karnataka_news",
  "ಕರ್ನಾಟಕ ರಾಜ್ಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಇತ್ತೀಚಿನ ಸುದ್ದಿ — ಬೆಂಗಳೂರು, ಮೈಸೂರು, ಮಂಗಳೂರು. " +
  "Fetches latest Karnataka news — Bengaluru, Mysuru, Mangaluru, local politics, weather.",
  {
    count: z.number().int().min(1).max(10).default(5).describe("Number of headlines (1–10)"),
  },
  async ({ count }) => {
    try {
      const data = await fetchSearch(
        GNEWS_API_KEY!,
        "Karnataka OR Bengaluru OR Mysuru OR Mangaluru OR Hubli",
        count
      );
      if (!data.articles?.length) {
        return { content: [{ type: "text", text: "📭 ಕರ್ನಾಟಕ ಬಗ್ಗೆ ಸುದ್ದಿ ಸಿಗಲಿಲ್ಲ." }] };
      }
      const today = new Date().toLocaleDateString("kn-IN", { day: "numeric", month: "long", year: "numeric" });
      const text = [
        `🏔️ **ಕರ್ನಾಟಕ ಸುದ್ದಿಗಳು — ${today}**`,
        `ಒಟ್ಟು ${data.articles.length} ಸುದ್ದಿ:\n`,
        data.articles.map(formatArticleText).join("\n\n"),
        `\n---\n📊 ಒಟ್ಟು ಲಭ್ಯ: ${data.totalArticles} | ಮೂಲ: GNews.io`,
      ].join("\n");
      return { content: [{ type: "text", text }] };
    } catch (err) {
      return { content: [{ type: "text", text: `❌ ದೋಷ: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
    }
  }
);

// ── Boot ─────────────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[india-news-agent] ✅ MCP stdio server running.");
}

main().catch((err) => {
  console.error("[india-news-agent] Fatal:", err);
  process.exit(1);
});
