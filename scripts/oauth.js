const http = require('node:http');
const { URL } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const { google } = require('googleapis');

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\n/);
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function parseScopes(input) {
  if (!input) return null;
  return input
    .split(/[\s,]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

loadEnvLocal();

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in .env.local');
  process.exit(1);
}

const port = Number(process.env.OAUTH_PORT || 3000);
const redirectUri = process.env.OAUTH_REDIRECT_URI || `http://localhost:${port}/oauth2callback`;

const defaultScopes = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/tasks.readonly',
  'https://www.googleapis.com/auth/drive.readonly'
];

const scopes = parseScopes(process.env.GOOGLE_OAUTH_SCOPES) || defaultScopes;

const oauth2Client = new google.auth.OAuth2(
  clientId,
  clientSecret,
  redirectUri
);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: scopes
});

console.log('Open this URL in your browser and complete the consent screen:');
console.log(authUrl);
console.log('Waiting for OAuth callback on:', redirectUri);

const server = http.createServer(async (req, res) => {
  if (!req.url) {
    res.statusCode = 400;
    res.end('Missing URL');
    return;
  }

  const requestUrl = new URL(req.url, `http://localhost:${port}`);
  if (requestUrl.pathname !== '/oauth2callback') {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  const code = requestUrl.searchParams.get('code');
  const error = requestUrl.searchParams.get('error');

  if (error) {
    res.statusCode = 400;
    res.end(`OAuth error: ${error}`);
    console.error('OAuth error:', error);
    server.close();
    return;
  }

  if (!code) {
    res.statusCode = 400;
    res.end('Missing code');
    return;
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Authorization complete. You can close this tab.');

    console.log('\nTokens received:');
    console.log(JSON.stringify(tokens, null, 2));

    console.log('\n.env.local snippet:');
    if (tokens.refresh_token) {
      console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
    } else {
      console.log('# WARNING: refresh_token was not returned. Ensure prompt=consent and no existing consent reuse.');
    }
    if (tokens.access_token) {
      console.log(`GOOGLE_ACCESS_TOKEN=${tokens.access_token}`);
    }
    if (tokens.expiry_date) {
      console.log(`GOOGLE_TOKEN_EXPIRY_MS=${tokens.expiry_date}`);
    }

    server.close();
  } catch (err) {
    res.statusCode = 500;
    res.end('Failed to exchange code for tokens.');
    console.error('Token exchange failed:', err);
    server.close();
  }
});

server.listen(port, () => {
  console.log(`OAuth callback server running on http://localhost:${port}`);
});
