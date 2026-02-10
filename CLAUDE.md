# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Remote MCP (Model Context Protocol) server exposing Google Workspace APIs (Calendar, Gmail, Tasks, Drive) over HTTP. Built with Next.js (Pages Router) and deployed to Vercel. Pure JavaScript (CommonJS), no TypeScript.

## Commands

```bash
npm run dev          # Start Next.js dev server on localhost:3000
npm run build        # Production build
npm run start        # Start production server
npm run test:smoke   # Smoke test all 4 Google services (requires .env.local)
node scripts/oauth.js  # Interactive OAuth2 flow to generate refresh tokens
```

No linter or formal test framework is configured.

## Architecture

```
MCP Client → POST /api/mcp/<SECRET> → Next.js API Route → MCP Server → Google Service Modules → Google APIs
```

**Key layers:**

- **Transport** (`pages/api/mcp/[secret].js`): Single dynamic API route handling all MCP traffic. Manages sessions (in-memory, 1hr TTL), CORS, path-secret auth, and `StreamableHTTPServerTransport`.
- **MCP Server** (`lib/mcpServer.js`): Central orchestrator. Registers all 19 tools with Zod input schemas and read-only annotations. This is the largest file (~425 lines) and where new tools are wired up.
- **Service Modules** (`lib/google{Calendar,Gmail,Tasks,Drive}.js`): Stateless functions for each Google API. Each module exports operations that take parameters and return formatted results.
- **Auth** (`lib/googleAuth.js`): OAuth2 client factory with token auto-refresh. Exports per-service client factories (`getCalendarClient()`, `getGmailClient()`, etc.).
- **Config** (`lib/env.js`): Zod-validated environment variables. Secrets live in `.env.local` (gitignored), non-secret defaults in `.env`.

## Adding a New Tool

1. Add the Google API operation as an exported function in the appropriate `lib/google*.js` module
2. Register the tool in `lib/mcpServer.js`: define a Zod input schema, add `server.tool()` call with name, description, schema, annotations (set `readOnlyHint: true` for read-only ops), and handler
3. Update `scripts/oauth.js` default scopes if new OAuth scopes are needed

## Environment Setup

`.env.local` must contain: `MCP_PATH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`. Run `node scripts/oauth.js` to generate these through the interactive OAuth flow.
