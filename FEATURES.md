# Google MCP Server - Feature Guide

```
  ╔══════════════════════════════════════════════════════════════╗
  ║          Google MCP Server - Feature Overview                ║
  ║   Remote MCP server for Google Workspace APIs over HTTP      ║
  ╚══════════════════════════════════════════════════════════════╝
```

## Architecture Overview

```
  +------------------+        +---------------------+        +--------------------+
  |                  |  POST  |                     |        |                    |
  |   MCP Client     +------->+  /api/mcp/<SECRET>  +------->+  MCP Server        |
  |   (AI Agent)     |        |  (Next.js Route)    |        |  (mcpServer.js)    |
  |                  +<-------+                     +<-------+                    |
  +------------------+  JSON  +---------------------+        +--------+-----------+
                                                                      |
                              +---------------------------------------+
                              |               |              |              |
                     +--------v---+  +--------v---+  +-------v----+  +-----v------+
                     | :calendar: |  | :envelope: |  | :clipboard:|  | :file_folder:|
                     | Calendar   |  |  Gmail     |  |  Tasks     |  |  Drive     |
                     +--------+---+  +--------+---+  +-------+----+  +-----+------+
                              |               |              |              |
                     +--------v---------------v--------------v--------------v------+
                     |                                                             |
                     |                    Google APIs                               |
                     |                                                             |
                     +-------------------------------------------------------------+
```

---

## :key: Authentication & Security

```
  +------------------------------------------------------------------+
  |                    Auth Flow                                      |
  |                                                                   |
  |  1. Client includes PATH_SECRET in URL                           |
  |     POST /api/mcp/your-secret-here                               |
  |                                                                   |
  |  2. OAuth2 auto-refresh                                          |
  |     refresh_token --> access_token (auto)                        |
  |                                                                   |
  |  3. Session management (in-memory, 1hr TTL)                      |
  |     mcp-session-id header for session reuse                      |
  +------------------------------------------------------------------+
```

| Item                  | Detail                                      |
|-----------------------|---------------------------------------------|
| :lock: Path Secret    | URL-based auth (`MCP_PATH_SECRET`)          |
| :arrows_counterclockwise: Token Refresh | Automatic OAuth2 token refresh |
| :hourglass: Session TTL | 1 hour sliding window                    |
| :shield: CORS         | Configurable allowed origins                |
| :no_entry: Body Limit | 2MB max request size                        |

---

## :calendar: Google Calendar (6 Tools)

```
  +---------------------------------------------------------------+
  |                                                               |
  |   :calendar: GOOGLE CALENDAR                                  |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | list_calendars    |  | list_events       |               |
  |   | :eyes: read-only  |  | :eyes: read-only  |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | get_event         |  | create_event      |               |
  |   | :eyes: read-only  |  | :pencil2: write   |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | update_event      |  | delete_event      |               |
  |   | :pencil2: write   |  | :wastebasket: del |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  +---------------------------------------------------------------+
```

### Tool Details

| Tool | Access | Description |
|------|--------|-------------|
| `list_calendars` | :eyes: Read | List all accessible Google calendars |
| `list_events` | :eyes: Read | List events in a time window (default: now ~ 7 days) |
| `get_event` | :eyes: Read | Get a single event by ID |
| `create_event` | :pencil2: Write | Create event with recurrence (RFC 5545), attendees, all-day support |
| `update_event` | :pencil2: Write | Update any field on an existing event |
| `delete_event` | :wastebasket: Delete | Delete an event by ID |

**Key Features:**
- :repeat: **Recurring events** - Full RFC 5545 support (RRULE, EXRULE, RDATE, EXDATE)
- :clock3: **Smart defaults** - Time window defaults to now through 7 days ahead
- :busts_in_silhouette: **Attendees** - Send invitations with configurable notification settings
- :earth_americas: **Timezone aware** - IANA timezone support for all operations

---

## :envelope: Gmail (6 Tools)

```
  +---------------------------------------------------------------+
  |                                                               |
  |   :envelope: GMAIL                                            |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | gmail_get_profile |  | gmail_list_labels |               |
  |   | :eyes: read-only  |  | :eyes: read-only  |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | gmail_list_msgs   |  | gmail_get_message |               |
  |   | :eyes: read-only  |  | :eyes: read-only  |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | gmail_send_message|  | gmail_modify_lbls |               |
  |   | :pencil2: write   |  | :pencil2: write   |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  +---------------------------------------------------------------+
```

### Tool Details

| Tool | Access | Description |
|------|--------|-------------|
| `gmail_get_profile` | :eyes: Read | Get authenticated user's Gmail profile |
| `gmail_list_labels` | :eyes: Read | List all Gmail labels |
| `gmail_list_messages` | :eyes: Read | Search/list messages with Gmail query syntax |
| `gmail_get_message` | :eyes: Read | Get full message by ID (minimal/full/raw/metadata) |
| `gmail_send_message` | :pencil2: Write | Send email (raw RFC 2822 or structured fields) |
| `gmail_modify_labels` | :pencil2: Write | Add/remove labels on a message |

**Key Features:**
- :mag: **Gmail search** - Full Gmail query language support (`from:`, `subject:`, `is:unread`, etc.)
- :globe_with_meridians: **UTF-8 headers** - Proper RFC 2047 encoding for international characters
- :incoming_envelope: **Flexible compose** - Send via raw base64url or structured to/subject/body
- :thread: **Threading** - Reply to threads with `threadId` support

---

## :clipboard: Google Tasks (6 Tools)

```
  +---------------------------------------------------------------+
  |                                                               |
  |   :clipboard: GOOGLE TASKS                                    |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | tasks_list_       |  | tasks_list        |               |
  |   |   tasklists       |  | :eyes: read-only  |               |
  |   | :eyes: read-only  |  |                   |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | tasks_get         |  | tasks_create      |               |
  |   | :eyes: read-only  |  | :pencil2: write   |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | tasks_update      |  | tasks_delete      |               |
  |   | :pencil2: write   |  | :wastebasket: del |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  +---------------------------------------------------------------+
```

### Tool Details

| Tool | Access | Description |
|------|--------|-------------|
| `tasks_list_tasklists` | :eyes: Read | List all task lists |
| `tasks_list` | :eyes: Read | List tasks with filters (completed, due dates, etc.) |
| `tasks_get` | :eyes: Read | Get a single task by ID |
| `tasks_create` | :pencil2: Write | Create a task (supports sub-tasks via `parent`) |
| `tasks_update` | :pencil2: Write | Update task fields (title, notes, due, status) |
| `tasks_delete` | :wastebasket: Delete | Delete a task |

**Key Features:**
- :family: **Sub-tasks** - Create hierarchical tasks with `parent` parameter
- :white_check_mark: **Status tracking** - `needsAction` or `completed` status
- :date: **Due dates** - Filter by due date range (`dueMin` / `dueMax`)
- :page_facing_up: **Pagination** - Handle large task lists with `pageToken`

---

## :file_folder: Google Drive (5 Tools)

```
  +---------------------------------------------------------------+
  |                                                               |
  |   :file_folder: GOOGLE DRIVE                                  |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | drive_list_files  |  | drive_get_file    |               |
  |   | :eyes: read-only  |  | :eyes: read-only  |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+  +-------------------+               |
  |   | drive_create_     |  | drive_rename_file |               |
  |   |   folder          |  | :pencil2: write   |               |
  |   | :pencil2: write   |  |                   |               |
  |   +-------------------+  +-------------------+               |
  |                                                               |
  |   +-------------------+                                       |
  |   | drive_delete_file |                                       |
  |   | :wastebasket: del |                                       |
  |   +-------------------+                                       |
  |                                                               |
  +---------------------------------------------------------------+
```

### Tool Details

| Tool | Access | Description |
|------|--------|-------------|
| `drive_list_files` | :eyes: Read | List/search files with Drive query syntax |
| `drive_get_file` | :eyes: Read | Get file metadata by ID |
| `drive_create_folder` | :pencil2: Write | Create a new folder (optionally under a parent) |
| `drive_rename_file` | :pencil2: Write | Rename a file |
| `drive_delete_file` | :wastebasket: Delete | Move a file to trash |

**Key Features:**
- :mag: **Drive search** - Full Drive query language (`mimeType=`, `name contains`, etc.)
- :link: **Web links** - Returns `webViewLink` for direct browser access
- :open_file_folder: **Folder hierarchy** - Create folders with `parentId`
- :recycle: **Safe delete** - Moves to trash instead of permanent deletion

---

## :mag: Google Custom Search (1 Optional Tool)

```
  +---------------------------------------------------------------+
  |                                                               |
  |   :mag: GOOGLE CUSTOM SEARCH  (optional)                     |
  |                                                               |
  |   Enabled when GOOGLE_CUSTOM_SEARCH_KEY and                   |
  |   GOOGLE_CUSTOM_SEARCH_ENGINE_ID are configured               |
  |                                                               |
  |   +-------------------+                                       |
  |   | google_search     |                                       |
  |   | :eyes: read-only  |                                       |
  |   | :earth_americas: open-world                               |
  |   +-------------------+                                       |
  |                                                               |
  |   Free tier: 100 queries/day                                  |
  |                                                               |
  +---------------------------------------------------------------+
```

| Tool | Access | Description |
|------|--------|-------------|
| `google_search` | :eyes: Read | Web search with language, date, safety, image filters |

**Key Features:**
- :globe_with_meridians: **Web access** - Search the open web
- :speaking_head: **Language filter** - Restrict by language (`lang_en`, etc.)
- :date: **Date restrict** - Filter by recency (`d7` = last 7 days, `m3` = last 3 months)
- :shield: **Safe search** - Toggle safe search on/off
- :framed_picture: **Image search** - Set `searchType: "image"` for image results
- :lock: **API key safety** - Keys redacted from error messages

---

## Summary Dashboard

```
  ╔══════════════════════════════════════════════════════════════╗
  ║                    TOOL SUMMARY                              ║
  ╠══════════════════════════════════════════════════════════════╣
  ║                                                              ║
  ║  :calendar: Calendar .... 6 tools  (3 read / 3 write)       ║
  ║  :envelope: Gmail ....... 6 tools  (4 read / 2 write)       ║
  ║  :clipboard: Tasks ....... 6 tools  (3 read / 3 write)      ║
  ║  :file_folder: Drive ....... 5 tools  (2 read / 3 write)    ║
  ║  :mag: Search ...... 1 tool   (1 read / optional)           ║
  ║  ─────────────────────────────────────────────               ║
  ║  TOTAL ............ 24 tools (up to)                         ║
  ║                                                              ║
  ║  :eyes: Read-only:  13 tools                                 ║
  ║  :pencil2: Write:     8 tools                                ║
  ║  :wastebasket: Delete:    3 tools                            ║
  ║                                                              ║
  ╠══════════════════════════════════════════════════════════════╣
  ║                                                              ║
  ║  Runtime:   Next.js (Pages Router) on Vercel                 ║
  ║  Language:  JavaScript (CommonJS) - No TypeScript             ║
  ║  Protocol:  MCP over StreamableHTTPServerTransport            ║
  ║  Auth:      OAuth2 + Path Secret + CORS                      ║
  ║  Sessions:  In-memory, 1hr sliding TTL                       ║
  ║  Validation: Zod schemas for all inputs & env vars           ║
  ║                                                              ║
  ╚══════════════════════════════════════════════════════════════╝
```

---

## Environment Variables

```
  Required :exclamation:
  ├── MCP_PATH_SECRET .............. API route authentication secret
  ├── GOOGLE_CLIENT_ID ............. OAuth2 client ID
  ├── GOOGLE_CLIENT_SECRET ......... OAuth2 client secret
  └── GOOGLE_REFRESH_TOKEN ......... Long-lived refresh token

  Optional :gear:
  ├── MCP_ALLOWED_ORIGINS .......... CORS origins (default: '*')
  ├── MCP_SERVER_NAME .............. Server name (default: 'google-calendar-mcp')
  ├── MCP_SERVER_VERSION ........... Server version (default: '0.1.0')
  ├── GOOGLE_ACCESS_TOKEN .......... Cached access token
  ├── GOOGLE_TOKEN_EXPIRY_MS ....... Token expiry timestamp
  ├── GOOGLE_CALENDAR_ID ........... Default calendar (default: 'primary')
  ├── GOOGLE_CUSTOM_SEARCH_KEY ..... Enables google_search tool
  └── GOOGLE_CUSTOM_SEARCH_ENGINE_ID Enables google_search tool
```

---

## Quick Start

```
  Step 1: Setup environment
  $ cp .env .env.local
  $ node scripts/oauth.js        # Interactive OAuth2 flow

  Step 2: Start server
  $ npm run dev                   # http://localhost:3000

  Step 3: Connect MCP client
  POST http://localhost:3000/api/mcp/YOUR_SECRET
  Content-Type: application/json

  Step 4: Verify
  $ npm run test:smoke            # Test all 4 Google services
```
