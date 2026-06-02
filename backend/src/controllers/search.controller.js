const { retrieveDocuments } = require('../services/retrieval.service');
const { traceable } = require('langsmith/traceable');

const runSearch = traceable(async ({ query, retrievalOptions }) => {
  const retrievalResult = await retrieveDocuments(query, 5, retrievalOptions);

  return {
    retrieval: {
      optimizedQuery: retrievalResult.optimizedQuery,
      options: retrievalResult.options,
    },
    retrievedChunks: retrievalResult.chunks,
  };
}, {
  name: 'Search Documents',
  run_type: 'chain',
});

const handleSearch = async (req, res) => {
  try {
    const { query, retrievalOptions = {} } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const result = await runSearch({ query, retrievalOptions });
    res.status(200).json(result);
  } catch (error) {
    console.error('Search Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
};

module.exports = {
  handleSearch
};
