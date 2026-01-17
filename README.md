# Google Calendar Remote MCP (Next.js)

Remote MCP server for Google Calendar using the MCP Streamable HTTP transport, deployable to Vercel.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Environment:

- `.env` is tracked for non-secret defaults.
- `.env.local` holds secrets and is **not** committed.

Required secrets in `.env.local`:

```
MCP_PATH_SECRET=your-random-secret
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REFRESH_TOKEN=...
GOOGLE_ACCESS_TOKEN=...
GOOGLE_TOKEN_EXPIRY_MS=...
```

3. Run locally:

```bash
npm run dev
```

## MCP Endpoint

The MCP endpoint is:

```
POST /api/mcp/<MCP_PATH_SECRET>
```

Example base URL:

```
http://localhost:3000/api/mcp/<MCP_PATH_SECRET>
```

## Tools

- `list_calendars`
- `list_events`
- `get_event`
- `create_event`
- `update_event`
- `delete_event`

## Deployment (Vercel)

- Push this repo to GitHub.
- Import into Vercel as a Next.js project.
- Add secrets from `.env.local` to Vercel Environment Variables.
- Deploy.

The deployed MCP URL will be:

```
https://<your-vercel-domain>/api/mcp/<MCP_PATH_SECRET>
```
