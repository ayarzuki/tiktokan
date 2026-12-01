# slideshow — Local-First TikTok Slideshow Studio

A local-first React + Vite + Node.js web application inspired by [slideshow.sh](https://slideshow.sh/) for researching viral TikTok carousels, generating anti-slop slideshows with your local AI CLIs/models, editing slides WYSIWYG like TikTok, exporting crisp 1080px JPEGs/ZIPs, and scheduling posts via the TikTok Content Posting API.

## Quick Start

```bash
npm install
npm run dev
```

- **Dev UI:** `http://localhost:5173`
- **Local Server & MCP Endpoint:** `http://127.0.0.1:41741` (and `http://127.0.0.1:41741/mcp`)
- **Production Mode:** `npm run build && npm start` (opens directly at `http://127.0.0.1:41741`)

## Local-First Storage (`workspace-data/`)

Everything stays locally on your machine with zero cloud sync and no account required:

- `workspace-data/library/` — Your uploaded photos and cached stock assets
- `workspace-data/renders/` — Rendered 1080×1440 / 1080×1920 JPEG slides per deck
- `workspace-data/research/` — Saved viral TikTok research snapshots
- `workspace-data/data.json` — Products, briefs, blueprints, slideshows, chats, accounts, calendar, and settings

## Supported Local AI Engines

Auto-detected in **Settings → Local AI Models & CLIs**:

- **Antigravity CLI (`agy`)** — Uses your local `agy` login & live `agy models` list
- **Claude Code (`claude`)** — Uses headless print mode (`claude -p`)
- **Codex CLI (`codex`)** — Uses headless `codex exec`
- **Ollama** — Connects to `http://127.0.0.1:11434`
- **LM Studio** — Connects to `http://127.0.0.1:1234`
- **Built-in Local Engine** — Instant offline slideshow generator & anti-slop remixer

## Local MCP Server (`http://127.0.0.1:41741/mcp`)

Open **Settings → Local MCP Server** to copy a 1-click command with your bearer token for **Antigravity CLI (`agy mcp add ...`)**, **Claude Code (`claude mcp add ...`)**, Cursor, or any MCP client.

## TikTok OAuth & Publishing

- Works out of the box in **Local Simulation Mode** so you can test drafts, drag-and-drop week scheduling, `Spread across the week`, audience settings, and live delivery logs immediately.
- To publish live to TikTok Photo Mode (Inbox Drafts or Direct Feed), enter your **TikTok Client Key** and **Client Secret** in **Settings** and click **Connect real TikTok OAuth** in **Calendar**.
