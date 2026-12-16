#!/usr/bin/env node
/**
 * HTTP web server for the India News Agent frontend.
 *
 * Routes:
 *   GET  /                        → serves frontend/index.html
 *   GET  /api/headlines?category=general&count=5
 *   GET  /api/search?query=IPL&count=5
 *   GET  /api/karnataka?count=5
 *   GET  /api/trending?count=10
 *   GET  /api/health
 *
 * The GNEWS_API_KEY is kept server-side — the browser never sees it.
 */

import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import {
  fetchTopHeadlines,
  fetchSearch,
  CATEGORY_LABELS,
  type GNewsArticle,
} from "./gnews.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── API key ──────────────────────────────────────────────────────────────────
const GNEWS_API_KEY = process.env.GNEWS_API_KEY;
if (!GNEWS_API_KEY) {
  console.error("[india-news-server] ERROR: GNEWS_API_KEY environment variable is not set.");
  console.error("  Set it with:  $env:GNEWS_API_KEY = 'your_key'   (PowerShell)");
  console.error("  Then run:     npm start");
  process.exit(1);
}

const PORT = Number(process.env.PORT ?? 3000);

// ── Express app ──────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// ── Serve static frontend ────────────────────────────────────────────────────
const frontendDir = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendDir));

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", server: "india-news-agent", time: new Date().toISOString() });
});

// ── Headlines ────────────────────────────────────────────────────────────────
app.get("/api/headlines", async (req, res) => {
  const category = String(req.query.category ?? "general");
  const count    = Math.min(10, Math.max(1, Number(req.query.count ?? 10)));

  const validCategories = Object.keys(CATEGORY_LABELS);
  if (!validCategories.includes(category)) {
    res.status(400).json({ error: `Invalid category. Use one of: ${validCategories.join(", ")}` });
    return;
  }

  try {
    const data = await fetchTopHeadlines(GNEWS_API_KEY!, category, count);
    res.json(data);
  } catch (err) {
    console.error("[/api/headlines]", err);
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ── Search ───────────────────────────────────────────────────────────────────
app.get("/api/search", async (req, res) => {
  const query = String(req.query.query ?? "").trim();
  const count = Math.min(10, Math.max(1, Number(req.query.count ?? 10)));

  if (!query || query.length < 2) {
    res.status(400).json({ error: "query must be at least 2 characters" });
    return;
  }

  try {
    const data = await fetchSearch(GNEWS_API_KEY!, `${query} India`, count);
    res.json(data);
  } catch (err) {
    console.error("[/api/search]", err);
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ── Karnataka ────────────────────────────────────────────────────────────────
app.get("/api/karnataka", async (req, res) => {
  const count = Math.min(10, Math.max(1, Number(req.query.count ?? 10)));

  try {
    const data = await fetchSearch(
      GNEWS_API_KEY!,
      "Karnataka OR Bengaluru OR Mysuru OR Mangaluru OR Hubli",
      count
    );
    res.json(data);
  } catch (err) {
    console.error("[/api/karnataka]", err);
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ── Translate (Kannada → English via Google Translate unofficial API) ─────────
// Keeps the API key server-side; browser sends Kannada, gets English back.
app.get("/api/translate", async (req, res) => {
  const text = String(req.query.text ?? "").trim();
  if (!text) {
    res.status(400).json({ error: "text param required" });
    return;
  }

  // Detect if it's already English (no Kannada Unicode block chars)
  if (!/[\u0C80-\u0CFF]/.test(text)) {
    res.json({ translated: text, original: text });
    return;
  }

  try {
    // Google Translate unofficial JSON endpoint — no API key needed, rate-limited but sufficient
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=kn&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!r.ok) throw new Error(`Translate API ${r.status}`);

    const data = await r.json() as unknown[][];
    // Response shape: [ [ ["translated","original"], ... ], ... ]
    const translated = (data[0] as unknown[][])
      .map((seg) => seg[0])
      .join("")
      .trim();

    res.json({ translated: translated || text, original: text });
  } catch (err) {
    console.error("[/api/translate]", err);
    // On failure, return the original text so the search still runs
    res.json({ translated: text, original: text, fallback: true });
  }
});

// ── Trending ─────────────────────────────────────────────────────────────────
// Fetches top-3 articles from each of 4 key categories in parallel, dedupes
// by URL, then sorts newest-first to surface what's hot right now across India.
app.get("/api/trending", async (req, res) => {
  const count = Math.min(20, Math.max(1, Number(req.query.count ?? 10)));

  const trendCategories = ["nation", "business", "technology", "sports"];

  try {
    const results = await Promise.allSettled(
      trendCategories.map(cat => fetchTopHeadlines(GNEWS_API_KEY!, cat, 5))
    );

    // Collect all articles, skip failed fetches
    const all: GNewsArticle[] = [];
    for (const r of results) {
      if (r.status === "fulfilled") all.push(...r.value.articles);
    }

    if (all.length === 0) {
      res.status(502).json({ error: "Could not fetch trending news. Try again later." });
      return;
    }

    // Dedupe by URL
    const seen = new Set<string>();
    const unique = all.filter(a => {
      if (seen.has(a.url)) return false;
      seen.add(a.url);
      return true;
    });

    // Sort newest first → true trending feel
    unique.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    res.json({
      totalArticles: unique.length,
      articles: unique.slice(0, count),
    });
  } catch (err) {
    console.error("[/api/trending]", err);
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ── Fallback → index.html (SPA support) ─────────────────────────────────────
app.get("/{*path}", (_req, res) => {
  res.sendFile(path.join(frontendDir, "index.html"));
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🇮🇳 ಭಾರತ ಸುದ್ದಿ ಸರ್ವರ್ ಚಾಲನೆಯಲ್ಲಿದೆ`);
  console.log(`   Frontend : http://localhost:${PORT}`);
  console.log(`   API      : http://localhost:${PORT}/api/headlines`);
  console.log(`   Health   : http://localhost:${PORT}/api/health\n`);
});
