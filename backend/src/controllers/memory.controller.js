const { getHistory, getAllSessions } = require('../services/memory.service');

const getSessionHistory = async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID is required' });
    }

    const history = await getHistory(sessionId, 50); // Get up to 50 messages
    res.status(200).json({ history });
  } catch (error) {
    console.error('History Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
};

const getSessionsList = async (req, res) => {
  try {
    const sessions = await getAllSessions();
    res.status(200).json({ sessions });
  } catch (error) {
    console.error('Sessions Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
};

module.exports = {
  getSessionHistory,
  getAllSessions: getSessionsList
};
