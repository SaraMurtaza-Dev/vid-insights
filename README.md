# Vid Insights

AI-powered YouTube video analysis and summarization monorepo.

## Structure

```text
vid-insights/
├── apps/
│   ├── api/        # FastAPI backend (Python / uv)
│   ├── web/        # Next.js frontend (React / TypeScript / Tailwind)
│   └── extension/  # Chrome Side Panel extension (Manifest V3)
└── package.json
```

## Getting Started

### 1. Backend (`apps/api`)

Copy `apps/api/.env.example` to `apps/api/.env` and set your `GEMINI_API_KEY`, then run:

```bash
npm run dev:api
```

The API will be available at `http://localhost:8000`.

> Optional: if YouTube blocks unauthenticated transcript requests, install browser-cookie fallback support with `cd apps/api && uv sync --extra cookies`.

### 2. Frontend (`apps/web`)

```bash
npm run dev:web
```

The web app will be available at `http://localhost:3000`. To point the Next.js API proxy at a different backend URL, set `API_URL` (defaults to `http://127.0.0.1:8000`).

### 3. Chrome Extension (`apps/extension`)

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select `apps/extension`.
3. Open any YouTube video and click the **Summarize** button or the extension icon to open the Side Panel.
