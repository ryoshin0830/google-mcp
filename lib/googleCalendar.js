const { google } = require('googleapis');
const { config } = require('./env');

function createOAuthClient() {
  const oauth2Client = new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret
  );

  const credentials = {
    refresh_token: config.google.refreshToken
  };

  if (config.google.accessToken) {
    credentials.access_token = config.google.accessToken;
  }

  if (config.google.tokenExpiryMs) {
    credentials.expiry_date = config.google.tokenExpiryMs;
  }

  oauth2Client.setCredentials(credentials);
  return oauth2Client;
}

async function getCalendarClient() {
  const auth = createOAuthClient();
  await auth.getAccessToken();
  return google.calendar({ version: 'v3', auth });
}

function formatEvent(event) {
  return {
    id: event.id,
    summary: event.summary,
    description: event.description,
    location: event.location,
    status: event.status,
    htmlLink: event.htmlLink,
    start: event.start,
    end: event.end,
    attendees: event.attendees,
    organizer: event.organizer,
    creator: event.creator
  };
}

async function listCalendars() {
  const calendar = await getCalendarClient();
  const response = await calendar.calendarList.list();
  return (response.data.items || []).map(item => ({
    id: item.id,
    summary: item.summary,
    description: item.description,
    timeZone: item.timeZone,
    accessRole: item.accessRole,
    primary: item.primary
  }));
}

async function listEvents({
  calendarId,
  timeMin,
  timeMax,
  q,
  maxResults,
  singleEvents,
  orderBy
}) {
  const calendar = await getCalendarClient();
  const now = new Date();
  const defaultTimeMin = now.toISOString();
  const defaultTimeMax = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const response = await calendar.events.list({
    calendarId: calendarId || config.google.calendarId,
    timeMin: timeMin || defaultTimeMin,
    timeMax: timeMax || defaultTimeMax,
    q,
    maxResults: maxResults || 50,
    singleEvents: singleEvents ?? true,
    orderBy: orderBy || 'startTime'
  });

  return {
    timeZone: response.data.timeZone,
    items: (response.data.items || []).map(formatEvent)
  };
}

async function getEvent({ calendarId, eventId }) {
  const calendar = await getCalendarClient();
  const response = await calendar.events.get({
    calendarId: calendarId || config.google.calendarId,
    eventId
  });
  return formatEvent(response.data);
}

function buildEventResource({
  summary,
  description,
  location,
  start,
  end,
  timeZone,
  attendees,
  allDay
}) {
  const startField = allDay
    ? { date: start }
    : { dateTime: start, timeZone };
  const endField = allDay
    ? { date: end }
    : { dateTime: end, timeZone };

  return {
    summary,
    description,
    location,
    start: startField,
    end: endField,
    attendees: attendees ? attendees.map(email => ({ email })) : undefined
  };
}

async function createEvent({
  calendarId,
  summary,
  description,
  location,
  start,
  end,
  timeZone,
  attendees,
  allDay,
  sendUpdates
}) {
  const calendar = await getCalendarClient();
  const response = await calendar.events.insert({
    calendarId: calendarId || config.google.calendarId,
    requestBody: buildEventResource({
      summary,
      description,
      location,
      start,
      end,
      timeZone,
      attendees,
      allDay
    }),
    sendUpdates: sendUpdates || 'none'
  });

  return formatEvent(response.data);
}

async function updateEvent({
  calendarId,
  eventId,
  summary,
  description,
  location,
  start,
  end,
  timeZone,
  attendees,
  allDay,
  sendUpdates
}) {
  const calendar = await getCalendarClient();

  const requestBody = {
    summary,
    description,
    location
  };

  if (start && end) {
    Object.assign(
      requestBody,
      buildEventResource({
        summary: undefined,
        description: undefined,
        location: undefined,
        start,
        end,
        timeZone,
        attendees,
        allDay
      })
    );
  } else if (attendees) {
    requestBody.attendees = attendees.map(email => ({ email }));
  }

  const response = await calendar.events.patch({
    calendarId: calendarId || config.google.calendarId,
    eventId,
    requestBody,
    sendUpdates: sendUpdates || 'none'
  });

  return formatEvent(response.data);
}

async function deleteEvent({ calendarId, eventId, sendUpdates }) {
  const calendar = await getCalendarClient();
  await calendar.events.delete({
    calendarId: calendarId || config.google.calendarId,
    eventId,
    sendUpdates: sendUpdates || 'none'
  });

  return { deleted: true, eventId };
}

module.exports = {
  listCalendars,
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent
};
