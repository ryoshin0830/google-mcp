const z = require('zod/v4');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { config } = require('./env');
const {
  listCalendars,
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  listEventInstances,
  deleteEvent
} = require('./googleCalendar');
const {
  getProfile,
  listLabels,
  listMessages,
  getMessage,
  sendMessage,
  modifyMessageLabels
} = require('./googleGmail');
const {
  listTaskLists,
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask
} = require('./googleTasks');
const {
  listFiles,
  getFile,
  createFolder,
  renameFile,
  deleteFile
} = require('./googleDrive');
const { search } = require('./googleSearch');

function jsonContent(data) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(data, null, 2)
      }
    ]
  };
}

function createMcpServer() {
  const server = new McpServer(
    {
      name: config.mcp.serverName,
      version: config.mcp.serverVersion
    },
    {
      capabilities: {
        logging: {}
      }
    }
  );

  server.registerTool(
    'list_calendars',
    {
      description: 'List accessible Google calendars.',
      inputSchema: z.z.object({}),
      annotations: {
        readOnlyHint: true
      }
    },
    async () => jsonContent(await listCalendars())
  );

  server.registerTool(
    'list_events',
    {
      description: 'List events in a calendar within a time window. By default, recurring events are expanded into individual instances (singleEvents=true).',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        timeMin: z.z.string().optional().describe('RFC3339 start time (defaults to now).'),
        timeMax: z.z.string().optional().describe('RFC3339 end time (defaults to 7 days from now).'),
        q: z.z.string().optional().describe('Free-text search query.'),
        maxResults: z.z.number().int().min(1).max(2500).optional(),
        singleEvents: z.z.boolean().optional().describe(
          'When true (default), recurring events are expanded into individual instances. When false, recurring events appear as a single entry with recurrence rules. Note: orderBy=startTime requires singleEvents=true.'
        ),
        orderBy: z.z.enum(['startTime', 'updated']).optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await listEvents(args))
  );

  server.registerTool(
    'get_event',
    {
      description: 'Get a single event by ID. For recurring events: use the base event ID to get the series definition (includes recurrence rules), or an instance ID to get a specific occurrence.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        eventId: z.z.string().describe('Event ID.')
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await getEvent(args))
  );

  server.registerTool(
    'create_event',
    {
      description: 'Create a calendar event. Supports one-time and recurring events via recurrence rules.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        summary: z.z.string().describe('Event title.'),
        description: z.z.string().optional(),
        location: z.z.string().optional(),
        start: z.z.string().describe('RFC3339 start (or YYYY-MM-DD for all-day).'),
        end: z.z.string().describe('RFC3339 end (or YYYY-MM-DD for all-day).'),
        timeZone: z.z.string().optional().describe('IANA time zone name. Strongly recommended for recurring events.'),
        attendees: z.z.array(z.z.string()).optional().describe('Attendee emails.'),
        allDay: z.z.boolean().optional().describe('Use all-day date-only format.'),
        recurrence: z.z.array(z.z.string()).optional().describe(
          'RFC 5545 recurrence rules. Example: ["RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR"]. ' +
          'FREQ values: DAILY, WEEKLY, MONTHLY, YEARLY. ' +
          'Optional parts: INTERVAL, COUNT, UNTIL (mutually exclusive with COUNT, e.g. 20261231T235959Z), BYDAY, BYMONTH, BYMONTHDAY. ' +
          'Can include EXDATE lines to skip specific dates. ' +
          'Do NOT include DTSTART or DTEND in the recurrence array.'
        ),
        sendUpdates: z.z.enum(['all', 'externalOnly', 'none']).optional()
      })
    },
    async args => jsonContent(await createEvent(args))
  );

  server.registerTool(
    'update_event',
    {
      description: 'Update fields on an existing event. Can update a recurring series (by base event ID) or a single instance (by instance ID).',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        eventId: z.z.string().describe('Event ID. Use the base event ID to update the entire series, or an instance ID (e.g. baseId_20260301T090000Z) to modify a single occurrence.'),
        summary: z.z.string().optional(),
        description: z.z.string().optional(),
        location: z.z.string().optional(),
        start: z.z.string().optional().describe('RFC3339 start (or YYYY-MM-DD for all-day).'),
        end: z.z.string().optional().describe('RFC3339 end (or YYYY-MM-DD for all-day).'),
        timeZone: z.z.string().optional().describe('IANA time zone name.'),
        attendees: z.z.array(z.z.string()).optional().describe('Attendee emails.'),
        allDay: z.z.boolean().optional().describe('Use all-day date-only format.'),
        recurrence: z.z.array(z.z.string()).optional().describe(
          'RFC 5545 recurrence rules for the series (e.g. ["RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR"]). ' +
          'Pass an empty array [] to remove recurrence and make the event a single occurrence. ' +
          'Do not set recurrence when updating a single instance by instance ID.'
        ),
        sendUpdates: z.z.enum(['all', 'externalOnly', 'none']).optional()
      })
    },
    async args => jsonContent(await updateEvent(args))
  );

  server.registerTool(
    'list_event_instances',
    {
      description: 'List all instances of a recurring event within an optional time window.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        eventId: z.z.string().describe('The recurring event ID (base event ID of the series).'),
        timeMin: z.z.string().optional().describe('RFC3339 lower bound (inclusive) for instance end time.'),
        timeMax: z.z.string().optional().describe('RFC3339 upper bound (exclusive) for instance start time.'),
        maxResults: z.z.number().int().min(1).max(2500).optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await listEventInstances(args))
  );

  server.registerTool(
    'delete_event',
    {
      description: 'Delete an event by ID.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        eventId: z.z.string().describe('Event ID.'),
        sendUpdates: z.z.enum(['all', 'externalOnly', 'none']).optional()
      })
    },
    async args => jsonContent(await deleteEvent(args))
  );

  server.registerTool(
    'gmail_get_profile',
    {
      description: 'Get Gmail profile details for the authenticated user.',
      inputSchema: z.z.object({
        userId: z.z.string().optional().describe('User ID (defaults to me).')
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await getProfile(args))
  );

  server.registerTool(
    'gmail_list_labels',
    {
      description: 'List Gmail labels.',
      inputSchema: z.z.object({
        userId: z.z.string().optional().describe('User ID (defaults to me).')
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await listLabels(args))
  );

  server.registerTool(
    'gmail_list_messages',
    {
      description: 'List Gmail messages with optional search query.',
      inputSchema: z.z.object({
        userId: z.z.string().optional().describe('User ID (defaults to me).'),
        q: z.z.string().optional().describe('Gmail search query.'),
        maxResults: z.z.number().int().min(1).max(500).optional(),
        pageToken: z.z.string().optional(),
        labelIds: z.z.array(z.z.string()).optional(),
        includeSpamTrash: z.z.boolean().optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await listMessages(args))
  );

  server.registerTool(
    'gmail_get_message',
    {
      description: 'Get a Gmail message by ID.',
      inputSchema: z.z.object({
        userId: z.z.string().optional().describe('User ID (defaults to me).'),
        messageId: z.z.string().describe('Message ID.'),
        format: z.z.enum(['minimal', 'full', 'raw', 'metadata']).optional(),
        metadataHeaders: z.z.array(z.z.string()).optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await getMessage(args))
  );

  server.registerTool(
    'gmail_send_message',
    {
      description: 'Send a Gmail message.',
      inputSchema: z.z.object({
        userId: z.z.string().optional().describe('User ID (defaults to me).'),
        raw: z.z.string().optional().describe('Base64url encoded raw message (overrides structured fields).'),
        to: z.z.string().optional().describe('Recipient email.'),
        subject: z.z.string().optional(),
        body: z.z.string().optional().describe('Plain text body.'),
        cc: z.z.string().optional(),
        bcc: z.z.string().optional(),
        replyTo: z.z.string().optional(),
        threadId: z.z.string().optional()
      }).refine(data => data.raw || (data.to && data.subject && data.body), {
        message: 'Provide raw or (to, subject, body).'
      })
    },
    async args => jsonContent(await sendMessage(args))
  );

  server.registerTool(
    'gmail_modify_labels',
    {
      description: 'Modify labels on a Gmail message.',
      inputSchema: z.z.object({
        userId: z.z.string().optional().describe('User ID (defaults to me).'),
        messageId: z.z.string().describe('Message ID.'),
        addLabelIds: z.z.array(z.z.string()).optional(),
        removeLabelIds: z.z.array(z.z.string()).optional()
      })
    },
    async args => jsonContent(await modifyMessageLabels(args))
  );

  server.registerTool(
    'tasks_list_tasklists',
    {
      description: 'List Google Tasks tasklists.',
      inputSchema: z.z.object({}),
      annotations: {
        readOnlyHint: true
      }
    },
    async () => jsonContent(await listTaskLists())
  );

  server.registerTool(
    'tasks_list',
    {
      description: 'List tasks in a tasklist.',
      inputSchema: z.z.object({
        tasklistId: z.z.string().describe('Tasklist ID.'),
        maxResults: z.z.number().int().min(1).max(100).optional(),
        showCompleted: z.z.boolean().optional(),
        showDeleted: z.z.boolean().optional(),
        showHidden: z.z.boolean().optional(),
        dueMin: z.z.string().optional(),
        dueMax: z.z.string().optional(),
        pageToken: z.z.string().optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await listTasks(args))
  );

  server.registerTool(
    'tasks_get',
    {
      description: 'Get a single task.',
      inputSchema: z.z.object({
        tasklistId: z.z.string().describe('Tasklist ID.'),
        taskId: z.z.string().describe('Task ID.')
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await getTask(args))
  );

  server.registerTool(
    'tasks_create',
    {
      description: 'Create a task.',
      inputSchema: z.z.object({
        tasklistId: z.z.string().describe('Tasklist ID.'),
        title: z.z.string().describe('Task title.'),
        notes: z.z.string().optional(),
        due: z.z.string().optional().describe('RFC3339 due date.'),
        status: z.z.enum(['needsAction', 'completed']).optional(),
        parent: z.z.string().optional()
      })
    },
    async args => jsonContent(await createTask(args))
  );

  server.registerTool(
    'tasks_update',
    {
      description: 'Update a task.',
      inputSchema: z.z.object({
        tasklistId: z.z.string().describe('Tasklist ID.'),
        taskId: z.z.string().describe('Task ID.'),
        title: z.z.string().optional(),
        notes: z.z.string().optional(),
        due: z.z.string().optional(),
        status: z.z.enum(['needsAction', 'completed']).optional(),
        completed: z.z.string().optional().describe('RFC3339 completion time.')
      })
    },
    async args => jsonContent(await updateTask(args))
  );

  server.registerTool(
    'tasks_delete',
    {
      description: 'Delete a task.',
      inputSchema: z.z.object({
        tasklistId: z.z.string().describe('Tasklist ID.'),
        taskId: z.z.string().describe('Task ID.')
      })
    },
    async args => jsonContent(await deleteTask(args))
  );

  server.registerTool(
    'drive_list_files',
    {
      description: 'List files in Google Drive.',
      inputSchema: z.z.object({
        q: z.z.string().optional().describe('Drive search query.'),
        pageSize: z.z.number().int().min(1).max(1000).optional(),
        pageToken: z.z.string().optional(),
        fields: z.z.string().optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await listFiles(args))
  );

  server.registerTool(
    'drive_get_file',
    {
      description: 'Get Drive file metadata.',
      inputSchema: z.z.object({
        fileId: z.z.string().describe('File ID.'),
        fields: z.z.string().optional()
      }),
      annotations: {
        readOnlyHint: true
      }
    },
    async args => jsonContent(await getFile(args))
  );

  server.registerTool(
    'drive_create_folder',
    {
      description: 'Create a Drive folder.',
      inputSchema: z.z.object({
        name: z.z.string().describe('Folder name.'),
        parentId: z.z.string().optional().describe('Parent folder ID.')
      })
    },
    async args => jsonContent(await createFolder(args))
  );

  server.registerTool(
    'drive_rename_file',
    {
      description: 'Rename a Drive file.',
      inputSchema: z.z.object({
        fileId: z.z.string().describe('File ID.'),
        name: z.z.string().describe('New name.')
      })
    },
    async args => jsonContent(await renameFile(args))
  );

  server.registerTool(
    'drive_delete_file',
    {
      description: 'Move a Drive file to trash.',
      inputSchema: z.z.object({
        fileId: z.z.string().describe('File ID.')
      })
    },
    async args => jsonContent(await deleteFile(args))
  );

  if (config.google.customSearchKey && config.google.customSearchEngineId) {
    server.registerTool(
      'google_search',
      {
        title: 'Google Custom Search',
        description: 'Search the web using Google Custom Search. Returns titles, links, and snippets. Free tier: 100 queries/day.',
        inputSchema: z.z.object({
          q: z.z.string().describe('Search query.'),
          num: z.z.number().int().min(1).max(10).optional().describe('Number of results (1-10, default 10).'),
          start: z.z.number().int().min(1).max(100).optional().describe('1-based result index for pagination.'),
          lr: z.z.string().optional().describe('Language restriction (e.g. "lang_en", "lang_ja").'),
          dateRestrict: z.z.string().optional().describe('Date restriction (e.g. "d7", "m3", "y1").'),
          safe: z.z.enum(['active', 'off']).optional().describe('SafeSearch level.'),
          searchType: z.z.enum(['image']).optional().describe('Set to "image" for image search.'),
          fileType: z.z.string().optional().describe('File extension filter (e.g. "pdf").'),
          exactTerms: z.z.string().optional().describe('Phrase that must appear in all results.'),
          excludeTerms: z.z.string().optional().describe('Terms to exclude from results.'),
          gl: z.z.string().optional().describe('Country code for geolocation boost (e.g. "us", "jp").'),
          siteSearch: z.z.string().optional().describe('Restrict to a specific site (e.g. "example.com").'),
          siteSearchFilter: z.z.enum(['e', 'i']).optional().describe('"i" to include, "e" to exclude siteSearch.'),
          sort: z.z.string().optional().describe('Sort expression (e.g. "date").')
        }),
        annotations: {
          readOnlyHint: true,
          idempotentHint: true,
          openWorldHint: true
        }
      },
      async (args) => {
        try {
          return jsonContent(await search(args));
        } catch (err) {
          const message = (err?.message || String(err)).replace(/key=[^&\s]+/g, 'key=REDACTED');
          return {
            content: [{ type: 'text', text: `Search failed: ${message}` }],
            isError: true
          };
        }
      }
    );
  }

  return server;
}

module.exports = {
  createMcpServer
};
