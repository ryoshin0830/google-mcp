const z = require('zod/v4');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { config } = require('./env');
const {
  listCalendars,
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent
} = require('./googleCalendar');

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
      description: 'List events in a calendar within a time window.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        timeMin: z.z.string().optional().describe('RFC3339 start time (defaults to now).'),
        timeMax: z.z.string().optional().describe('RFC3339 end time (defaults to 7 days from now).'),
        q: z.z.string().optional().describe('Free-text search query.'),
        maxResults: z.z.number().int().min(1).max(2500).optional(),
        singleEvents: z.z.boolean().optional(),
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
      description: 'Get a single event by ID.',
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
      description: 'Create a calendar event.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        summary: z.z.string().describe('Event title.'),
        description: z.z.string().optional(),
        location: z.z.string().optional(),
        start: z.z.string().describe('RFC3339 start (or YYYY-MM-DD for all-day).'),
        end: z.z.string().describe('RFC3339 end (or YYYY-MM-DD for all-day).'),
        timeZone: z.z.string().optional().describe('IANA time zone name.'),
        attendees: z.z.array(z.z.string()).optional().describe('Attendee emails.'),
        allDay: z.z.boolean().optional().describe('Use all-day date-only format.'),
        sendUpdates: z.z.enum(['all', 'externalOnly', 'none']).optional()
      })
    },
    async args => jsonContent(await createEvent(args))
  );

  server.registerTool(
    'update_event',
    {
      description: 'Update fields on an existing event.',
      inputSchema: z.z.object({
        calendarId: z.z.string().optional().describe('Calendar ID (defaults to primary).'),
        eventId: z.z.string().describe('Event ID.'),
        summary: z.z.string().optional(),
        description: z.z.string().optional(),
        location: z.z.string().optional(),
        start: z.z.string().optional().describe('RFC3339 start (or YYYY-MM-DD for all-day).'),
        end: z.z.string().optional().describe('RFC3339 end (or YYYY-MM-DD for all-day).'),
        timeZone: z.z.string().optional().describe('IANA time zone name.'),
        attendees: z.z.array(z.z.string()).optional().describe('Attendee emails.'),
        allDay: z.z.boolean().optional().describe('Use all-day date-only format.'),
        sendUpdates: z.z.enum(['all', 'externalOnly', 'none']).optional()
      })
    },
    async args => jsonContent(await updateEvent(args))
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

  return server;
}

module.exports = {
  createMcpServer
};
