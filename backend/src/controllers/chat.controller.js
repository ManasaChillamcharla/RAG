const { retrieveDocuments } = require('../services/retrieval.service');
const { generateAnswer } = require('../services/llm.service');
const { addMessage, getHistory } = require('../services/memory.service');
const { runAdaptiveRetrieval } = require('../services/adaptiveRag.service');
const { traceable } = require('langsmith/traceable');

const runChatPipeline = traceable(async ({ sessionId, query, retrievalOptions }) => {
  // 1. Save user query to history
  await addMessage(sessionId, 'user', query);

  // 2. Get Chat History (limit to last 6 messages to save context)
  const chatHistory = await getHistory(sessionId, 6);

  const useAdaptive = retrievalOptions.adaptive !== false;
  let retrieval;
  let retrievedChunks;
  let answer;

  if (useAdaptive) {
    const adaptiveResult = await runAdaptiveRetrieval(query, retrievalOptions, chatHistory);
    retrieval = adaptiveResult.retrieval;
    retrievedChunks = adaptiveResult.retrievedChunks;
    answer = adaptiveResult.answer || (await generateAnswer(query, retrievedChunks, chatHistory));
  } else {
    // 3. Retrieve top chunks
    const retrievalResult = await retrieveDocuments(query, 5, retrievalOptions, chatHistory);
    retrievedChunks = retrievalResult.chunks;
    retrieval = {
      adaptive: {
        enabled: false,
      },
      optimizedQuery: retrievalResult.optimizedQuery,
      options: retrievalResult.options,
    };

    // 4. Generate Answer
    answer = await generateAnswer(query, retrievedChunks, chatHistory);
  }

  // 5. Save assistant response to history, along with retrieved chunks for debug
  await addMessage(sessionId, 'assistant', answer, retrievedChunks);

  return {
    answer,
    retrieval,
    retrievedChunks,
  };
}, {
  name: 'Chat RAG Pipeline',
  run_type: 'chain',
  processInputs: ({ input }) => ({
    sessionId: input.sessionId,
    query: input.query,
    retrievalOptions: input.retrievalOptions,
  }),
  processOutputs: (outputs) => ({
    answer: outputs.answer,
    retrieval: outputs.retrieval,
    retrievedChunkCount: Array.isArray(outputs.retrievedChunks) ? outputs.retrievedChunks.length : 0,
  }),
});

const handleChat = async (req, res) => {
  try {
    const { sessionId, query, retrievalOptions = {} } = req.body;

    if (!sessionId || !query) {
      return res.status(400).json({ error: 'Session ID and query are required' });
    }

    const result = await runChatPipeline({ sessionId, query, retrievalOptions });
    res.status(200).json(result);
  } catch (error) {
    console.error('Chat Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
};

module.exports = {
  handleChat
};
