const { getGmailClient } = require('./googleAuth');

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function encodeHeaderValue(value) {
  if (!/[^\x00-\x7F]/.test(value)) {
    return value;
  }
  const encoded = Buffer.from(value, 'utf8').toString('base64');
  return `=?UTF-8?B?${encoded}?=`;
}

function buildHeader(key, value) {
  return `${key}: ${encodeHeaderValue(value)}`;
}

function buildRawEmail({ to, subject, body, cc, bcc, replyTo }) {
  const headers = [];
  headers.push(buildHeader('To', to));
  if (cc) headers.push(buildHeader('Cc', cc));
  if (bcc) headers.push(buildHeader('Bcc', bcc));
  if (replyTo) headers.push(buildHeader('Reply-To', replyTo));
  headers.push(buildHeader('Subject', subject));
  headers.push('Content-Type: text/plain; charset="UTF-8"');
  headers.push('Content-Transfer-Encoding: 7bit');

  return `${headers.join('\r\n')}\r\n\r\n${body}`;
}

async function getProfile({ userId }) {
  const gmail = await getGmailClient();
  const response = await gmail.users.getProfile({ userId: userId || 'me' });
  return response.data;
}

async function listLabels({ userId }) {
  const gmail = await getGmailClient();
  const response = await gmail.users.labels.list({ userId: userId || 'me' });
  return response.data.labels || [];
}

async function listMessages({ userId, q, maxResults, pageToken, labelIds, includeSpamTrash }) {
  const gmail = await getGmailClient();
  const response = await gmail.users.messages.list({
    userId: userId || 'me',
    q,
    maxResults: maxResults || 50,
    pageToken,
    labelIds,
    includeSpamTrash
  });

  return {
    messages: response.data.messages || [],
    nextPageToken: response.data.nextPageToken || null,
    resultSizeEstimate: response.data.resultSizeEstimate || 0
  };
}

async function getMessage({ userId, messageId, format, metadataHeaders }) {
  const gmail = await getGmailClient();
  const response = await gmail.users.messages.get({
    userId: userId || 'me',
    id: messageId,
    format: format || 'full',
    metadataHeaders
  });
  return response.data;
}

async function sendMessage({ userId, raw, to, subject, body, cc, bcc, replyTo, threadId }) {
  const gmail = await getGmailClient();
  const rawMessage = raw || base64UrlEncode(buildRawEmail({ to, subject, body, cc, bcc, replyTo }));

  const response = await gmail.users.messages.send({
    userId: userId || 'me',
    requestBody: {
      raw: rawMessage,
      threadId
    }
  });

  return response.data;
}

async function modifyMessageLabels({ userId, messageId, addLabelIds, removeLabelIds }) {
  const gmail = await getGmailClient();
  const response = await gmail.users.messages.modify({
    userId: userId || 'me',
    id: messageId,
    requestBody: {
      addLabelIds: addLabelIds || [],
      removeLabelIds: removeLabelIds || []
    }
  });
  return response.data;
}

module.exports = {
  getProfile,
  listLabels,
  listMessages,
  getMessage,
  sendMessage,
  modifyMessageLabels
};
