const express = require('express');
const { getSessionHistory, getAllSessions } = require('../controllers/memory.controller');

const router = express.Router();

router.get('/', getAllSessions);
router.get('/:sessionId', getSessionHistory);

module.exports = router;
