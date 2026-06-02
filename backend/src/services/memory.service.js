// In-memory store for sessions instead of MongoDB
const sessionsStore = new Map();

const getSession = async (sessionId) => {
  if (!sessionsStore.has(sessionId)) {
    sessionsStore.set(sessionId, {
      sessionId,
      messages: [],
      updatedAt: new Date()
    });
  }
  return sessionsStore.get(sessionId);
};

const addMessage = async (sessionId, role, content, retrievedChunks = []) => {
  const session = await getSession(sessionId);
  session.messages.push({
    _id: Date.now().toString() + Math.random().toString(), // Mock ID
    role,
    content,
    retrievedChunks,
    timestamp: new Date()
  });
  session.updatedAt = new Date();
  sessionsStore.set(sessionId, session);
  return session;
};

const getHistory = async (sessionId, limit = 10) => {
  const session = await getSession(sessionId);
  return session.messages.slice(-limit);
};

const getAllSessions = async () => {
  return Array.from(sessionsStore.values()).sort((a, b) => b.updatedAt - a.updatedAt);
};

module.exports = {
  getSession,
  addMessage,
  getHistory,
  getAllSessions
};
