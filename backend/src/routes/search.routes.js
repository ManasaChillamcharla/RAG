const express = require('express');
const { handleSearch } = require('../controllers/search.controller');

const router = express.Router();

router.post('/', handleSearch);

module.exports = router;
