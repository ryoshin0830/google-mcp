const { randomUUID } = require('node:crypto');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { isInitializeRequest } = require('@modelcontextprotocol/sdk/types.js');
const { createMcpServer } = require('../../../lib/mcpServer');
const { config } = require('../../../lib/env');

const transports = {};
const SESSION_TTL_MS = 60 * 60 * 1000;

function cleanupTransport(sessionId) {
  const entry = transports[sessionId];
  if (!entry) return;
  if (entry.timeout) {
    clearTimeout(entry.timeout);
  }
  delete transports[sessionId];
}

function storeTransport(sessionId, transport) {
  cleanupTransport(sessionId);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const timeout = setTimeout(() => {
    const entry = transports[sessionId];
    if (!entry) return;
    cleanupTransport(sessionId);
    if (typeof entry.transport.close === 'function') {
      entry.transport.close();
    }
  }, SESSION_TTL_MS);

  transports[sessionId] = {
    transport,
    expiresAt,
    timeout
  };
}

function getTransport(sessionId) {
  const entry = transports[sessionId];
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cleanupTransport(sessionId);
    return null;
  }
  storeTransport(sessionId, entry.transport);
  return entry.transport;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', config.mcp.allowedOrigins);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, mcp-session-id, mcp-session-timeout, mcp-session-status'
  );
}

module.exports = async function handler(req, res) {
  const secret = Array.isArray(req.query.secret)
    ? req.query.secret[0]
    : req.query.secret;

  if (secret !== config.mcp.pathSecret) {
    res.status(404).send('Not Found');
    return;
  }

  setCors(res);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).send('Method Not Allowed');
    return;
  }

  try {
    const sessionId = req.headers['mcp-session-id'];
    let transport = sessionId ? getTransport(sessionId) : null;

    if (!transport) {
      if (!isInitializeRequest(req.body)) {
        res.status(400).json({
          jsonrpc: '2.0',
          error: {
            code: -32000,
            message: 'Bad Request: No valid session ID provided'
          },
          id: null
        });
        return;
      }

      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        enableJsonResponse: true,
        onsessioninitialized: newSessionId => {
          storeTransport(newSessionId, transport);
          transport.onclose = () => {
            cleanupTransport(newSessionId);
          };
        }
      });

      const server = createMcpServer();
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return;
    }

    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error('Error handling MCP request:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error'
        },
        id: null
      });
    }
  }
};

module.exports.config = {
  api: {
    bodyParser: {
      sizeLimit: '2mb'
    }
  }
};
