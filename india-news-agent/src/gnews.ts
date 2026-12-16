// Shared GNews API logic used by both the MCP server and the HTTP web server.

export const BASE_URL = "https://gnews.io/api/v4";

export const CATEGORY_LABELS: Record<string, string> = {
  general:       "ಸಾಮಾನ್ಯ ಸುದ್ದಿ",
  world:         "ವಿಶ್ವ ಸುದ್ದಿ",
  nation:        "ರಾಷ್ಟ್ರೀಯ ಸುದ್ದಿ",
  business:      "ವ್ಯಾಪಾರ",
  technology:    "ತಂತ್ರಜ್ಞಾನ",
  entertainment: "ಮನರಂಜನೆ",
  sports:        "ಕ್ರೀಡೆ",
  science:       "ವಿಜ್ಞಾನ",
  health:        "ಆರೋಗ್ಯ",
};

export interface GNewsArticle {
  title: string;
  description: string | null;
  url: string;
  image: string | null;
  publishedAt: string;
  source: { name: string; url: string };
}

export interface GNewsResponse {
  totalArticles: number;
  articles: GNewsArticle[];
}

export async function fetchTopHeadlines(
  apiKey: string,
  category: string,
  count: number
): Promise<GNewsResponse> {
  const params = new URLSearchParams({
    country: "in",
    lang: "en",
    category,
    max: String(count),
    apikey: apiKey,
  });
  const res = await fetch(`${BASE_URL}/top-headlines?${params}`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`GNews API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<GNewsResponse>;
}

export async function fetchSearch(
  apiKey: string,
  query: string,
  count: number,
  country = "in"
): Promise<GNewsResponse> {
  const params = new URLSearchParams({
    q: query,
    lang: "en",
    country,
    max: String(count),
    sortby: "publishedAt",
    apikey: apiKey,
  });
  const res = await fetch(`${BASE_URL}/search?${params}`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`GNews API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<GNewsResponse>;
}

export function formatArticleText(article: GNewsArticle, index: number): string {
  const date = new Date(article.publishedAt).toLocaleDateString("kn-IN", {
    day: "numeric", month: "long", year: "numeric",
  });
  return [
    `${index + 1}. 📰 **${article.title}**`,
    `   📅 ದಿನಾಂಕ: ${date}`,
    `   🏢 ಮೂಲ: ${article.source.name}`,
    `   📝 ವಿವರ: ${article.description ?? "ವಿವರ ಲಭ್ಯವಿಲ್ಲ"}`,
    `   🔗 ಲಿಂಕ್: ${article.url}`,
  ].join("\n");
}
