const { config } = require('./env');
const { getCalendarClient } = require('./googleAuth');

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
    creator: event.creator,
    recurrence: event.recurrence,
    recurringEventId: event.recurringEventId,
    originalStartTime: event.originalStartTime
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

  const effectiveSingleEvents = singleEvents ?? true;

  // orderBy='startTime' is only valid when singleEvents=true (Google API constraint)
  let effectiveOrderBy = orderBy;
  if (!effectiveSingleEvents && (!orderBy || orderBy === 'startTime')) {
    effectiveOrderBy = 'updated';
  } else if (!effectiveOrderBy) {
    effectiveOrderBy = 'startTime';
  }

  const response = await calendar.events.list({
    calendarId: calendarId || config.google.calendarId,
    timeMin: timeMin || defaultTimeMin,
    timeMax: timeMax || defaultTimeMax,
    q,
    maxResults: maxResults || 50,
    singleEvents: effectiveSingleEvents,
    orderBy: effectiveOrderBy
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
  allDay,
  recurrence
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
    attendees: attendees ? attendees.map(email => ({ email })) : undefined,
    recurrence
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
  recurrence,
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
      allDay,
      recurrence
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
  recurrence,
  sendUpdates
}) {
  const calendar = await getCalendarClient();

  const requestBody = {
    summary,
    description,
    location
  };

  if (recurrence !== undefined) {
    requestBody.recurrence = recurrence;
  }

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
        allDay,
        recurrence: undefined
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

async function listEventInstances({
  calendarId,
  eventId,
  timeMin,
  timeMax,
  maxResults
}) {
  const calendar = await getCalendarClient();
  const response = await calendar.events.instances({
    calendarId: calendarId || config.google.calendarId,
    eventId,
    timeMin,
    timeMax,
    maxResults: maxResults || 50
  });

  return {
    timeZone: response.data.timeZone,
    items: (response.data.items || []).map(formatEvent)
  };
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
  listEventInstances,
  deleteEvent
};
