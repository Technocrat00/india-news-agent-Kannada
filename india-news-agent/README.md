# 🇮🇳 India News Agent (ಭಾರತ ಸುದ್ದಿ ಏಜೆಂಟ್)

An MCP server that fetches **daily India news updates** and presents them in a **Kannada-friendly format** using the [GNews API](https://gnews.io).

---

## Tools

| Tool | Description (Kannada) |
|---|---|
| `get_india_top_headlines` | ಭಾರತದ ಇಂದಿನ ಪ್ರಮುಖ ಸುದ್ದಿಗಳನ್ನು ತೋರಿಸುತ್ತದೆ |
| `search_india_news` | ನಿರ್ದಿಷ್ಟ ವಿಷಯದ ಸುದ್ದಿ ಹುಡುಕುತ್ತದೆ |
| `get_karnataka_news` | ಕರ್ನಾಟಕ ರಾಜ್ಯದ ಸುದ್ದಿಗಳನ್ನು ತೋರಿಸುತ್ತದೆ |

---

## Setup

### 1. Get a GNews API key
Sign up at https://gnews.io — the free tier gives 100 requests/day.

### 2. Install & build
```bash
npm install
npm run build
```

### 3. Set the API key environment variable
```bash
# Windows (PowerShell)
$env:GNEWS_API_KEY = "your_api_key_here"

# macOS / Linux
export GNEWS_API_KEY="your_api_key_here"
```

### 4. Register in Bob's MCP config (`.bob/mcp.json`)
```json
{
  "mcpServers": {
    "india-news-agent": {
      "command": "node",
      "args": ["C:/Users/dhanu/.bob/playground/india-news-agent/build/index.js"],
      "env": {
        "GNEWS_API_KEY": "${env:GNEWS_API_KEY}"
      }
    }
  }
}
```

---

## Example prompts (after connecting in Bob)
- "ಇಂದಿನ ಭಾರತದ ಪ್ರಮುಖ ಸುದ್ದಿ ಏನು?" → `get_india_top_headlines`
- "IPL ಬಗ್ಗೆ ಇತ್ತೀಚಿನ ಸುದ್ದಿ ತೋರಿಸು" → `search_india_news` with query "IPL"
- "ಕರ್ನಾಟಕ ಸುದ್ದಿ ಏನಿದೆ?" → `get_karnataka_news`

---

## Notes
- GNews free tier returns English headlines; the agent formats metadata and UI labels in Kannada.
- Free tier: 100 API calls/day. Each tool call uses 1 request.
