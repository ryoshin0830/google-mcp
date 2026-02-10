const z = require('zod/v4');

const envSchema = z.z.object({
  MCP_PATH_SECRET: z.z.string().min(1, 'MCP_PATH_SECRET is required'),
  MCP_ALLOWED_ORIGINS: z.z.string().optional(),
  MCP_SERVER_NAME: z.z.string().optional(),
  MCP_SERVER_VERSION: z.z.string().optional(),
  GOOGLE_CLIENT_ID: z.z.string().min(1, 'GOOGLE_CLIENT_ID is required'),
  GOOGLE_CLIENT_SECRET: z.z.string().min(1, 'GOOGLE_CLIENT_SECRET is required'),
  GOOGLE_REFRESH_TOKEN: z.z.string().min(1, 'GOOGLE_REFRESH_TOKEN is required'),
  GOOGLE_ACCESS_TOKEN: z.z.string().optional(),
  GOOGLE_TOKEN_EXPIRY_MS: z.z.string().optional(),
  GOOGLE_CALENDAR_ID: z.z.string().optional(),
  GOOGLE_CUSTOM_SEARCH_KEY: z.z.string().min(1).optional(),
  GOOGLE_CUSTOM_SEARCH_ENGINE_ID: z.z.string().min(1).optional()
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map(issue => `${issue.path.join('.')}: ${issue.message}`)
    .join(', ');
  throw new Error(`Invalid environment variables: ${issues}`);
}

const env = parsed.data;

const tokenExpiryMs = env.GOOGLE_TOKEN_EXPIRY_MS
  ? Number(env.GOOGLE_TOKEN_EXPIRY_MS)
  : undefined;

if (tokenExpiryMs !== undefined && Number.isNaN(tokenExpiryMs)) {
  throw new Error('GOOGLE_TOKEN_EXPIRY_MS must be a number if provided');
}

const config = {
  mcp: {
    pathSecret: env.MCP_PATH_SECRET,
    allowedOrigins: env.MCP_ALLOWED_ORIGINS ?? '*',
    serverName: env.MCP_SERVER_NAME ?? 'google-calendar-mcp',
    serverVersion: env.MCP_SERVER_VERSION ?? '0.1.0'
  },
  google: {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    refreshToken: env.GOOGLE_REFRESH_TOKEN,
    accessToken: env.GOOGLE_ACCESS_TOKEN,
    tokenExpiryMs,
    calendarId: env.GOOGLE_CALENDAR_ID ?? 'primary',
    customSearchKey: env.GOOGLE_CUSTOM_SEARCH_KEY,
    customSearchEngineId: env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID
  }
};

module.exports = {
  config
};
