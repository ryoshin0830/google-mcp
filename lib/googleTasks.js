const { getTasksClient } = require('./googleAuth');

async function listTaskLists() {
  const tasks = await getTasksClient();
  const response = await tasks.tasklists.list();
  return response.data.items || [];
}

async function listTasks({ tasklistId, maxResults, showCompleted, showDeleted, showHidden, dueMin, dueMax, pageToken }) {
  const tasks = await getTasksClient();
  const response = await tasks.tasks.list({
    tasklist: tasklistId,
    maxResults: maxResults || 50,
    showCompleted,
    showDeleted,
    showHidden,
    dueMin,
    dueMax,
    pageToken
  });

  return {
    items: response.data.items || [],
    nextPageToken: response.data.nextPageToken || null
  };
}

async function getTask({ tasklistId, taskId }) {
  const tasks = await getTasksClient();
  const response = await tasks.tasks.get({
    tasklist: tasklistId,
    task: taskId
  });
  return response.data;
}

async function createTask({ tasklistId, title, notes, due, status, parent }) {
  const tasks = await getTasksClient();
  const response = await tasks.tasks.insert({
    tasklist: tasklistId,
    requestBody: {
      title,
      notes,
      due,
      status,
      parent
    }
  });
  return response.data;
}

async function updateTask({ tasklistId, taskId, title, notes, due, status, completed }) {
  const tasks = await getTasksClient();
  const response = await tasks.tasks.patch({
    tasklist: tasklistId,
    task: taskId,
    requestBody: {
      title,
      notes,
      due,
      status,
      completed
    }
  });
  return response.data;
}

async function deleteTask({ tasklistId, taskId }) {
  const tasks = await getTasksClient();
  await tasks.tasks.delete({
    tasklist: tasklistId,
    task: taskId
  });
  return { deleted: true, taskId };
}

module.exports = {
  listTaskLists,
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask
};
