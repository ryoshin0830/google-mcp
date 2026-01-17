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

async function getAuthClient() {
  const auth = createOAuthClient();
  await auth.getAccessToken();
  return auth;
}

async function getCalendarClient() {
  const auth = await getAuthClient();
  return google.calendar({ version: 'v3', auth });
}

async function getGmailClient() {
  const auth = await getAuthClient();
  return google.gmail({ version: 'v1', auth });
}

async function getTasksClient() {
  const auth = await getAuthClient();
  return google.tasks({ version: 'v1', auth });
}

async function getDriveClient() {
  const auth = await getAuthClient();
  return google.drive({ version: 'v3', auth });
}

module.exports = {
  getAuthClient,
  getCalendarClient,
  getGmailClient,
  getTasksClient,
  getDriveClient
};
