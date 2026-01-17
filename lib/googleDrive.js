const { getDriveClient } = require('./googleAuth');

async function listFiles({ q, pageSize, pageToken, fields }) {
  const drive = await getDriveClient();
  const response = await drive.files.list({
    q,
    pageSize: pageSize || 50,
    pageToken,
    fields: fields || 'nextPageToken, files(id, name, mimeType, modifiedTime, webViewLink, parents)'
  });

  return {
    files: response.data.files || [],
    nextPageToken: response.data.nextPageToken || null
  };
}

async function getFile({ fileId, fields }) {
  const drive = await getDriveClient();
  const response = await drive.files.get({
    fileId,
    fields: fields || 'id, name, mimeType, modifiedTime, webViewLink, parents, size'
  });
  return response.data;
}

async function createFolder({ name, parentId }) {
  const drive = await getDriveClient();
  const requestBody = {
    name,
    mimeType: 'application/vnd.google-apps.folder'
  };
  if (parentId) {
    requestBody.parents = [parentId];
  }

  const response = await drive.files.create({
    requestBody,
    fields: 'id, name, mimeType, parents, webViewLink'
  });

  return response.data;
}

async function renameFile({ fileId, name }) {
  const drive = await getDriveClient();
  const response = await drive.files.update({
    fileId,
    requestBody: { name },
    fields: 'id, name, mimeType, modifiedTime, webViewLink'
  });
  return response.data;
}

async function deleteFile({ fileId }) {
  const drive = await getDriveClient();
  await drive.files.update({
    fileId,
    requestBody: { trashed: true }
  });
  return { deleted: true, fileId, trashed: true };
}

module.exports = {
  listFiles,
  getFile,
  createFolder,
  renameFile,
  deleteFile
};
