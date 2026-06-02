const { embeddings } = require("../utils/embeddings");
const { getCollection } = require("../chroma/chroma.client");
const { documents: backendDocuments } = require("../data/domainKnowledgeBase");
const { optimizeQuery } = require("./llm.service");
const { traceable } = require("langsmith/traceable");

const DEFAULT_OPTIONS = {
  optimizeQuery: false,
  searchMode: "vector",
  rerank: false,
  domain: "education",
};

const normalizeOptions = (options = {}) => ({
  optimizeQuery: Boolean(options.optimizeQuery),
  searchMode: options.searchMode === "hybrid" ? "hybrid" : "vector",
  rerank: Boolean(options.rerank),
  domain: "education",
});

const tokenize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9.\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);

const calculateKeywordScore = (query, text) => {
  const queryWords = [...new Set(tokenize(query))];
  const textWords = tokenize(text);

  if (queryWords.length === 0 || textWords.length === 0) {
    return 0;
  }

  let matches = 0;

  for (const queryWord of queryWords) {
    const occurrences = textWords.filter((textWord) => textWord.includes(queryWord)).length;
    if (occurrences > 0) {
      matches += 1 + Math.min(occurrences, 4) * 0.1;
    }
  }

  return Math.min(matches / (queryWords.length * 1.4), 1);
};

const calculateRerankScore = (query, text, baseScore) => {
  const normalizedQuery = query.toLowerCase().trim();
  const normalizedText = text.toLowerCase();
  const exactPhraseBoost = normalizedQuery && normalizedText.includes(normalizedQuery) ? 0.15 : 0;
  const keywordScore = calculateKeywordScore(query, text);

  return Math.min((baseScore * 0.75) + (keywordScore * 0.2) + exactPhraseBoost, 1);
};

const buildChunks = (results, query, options) => {
  const chunks = results.documents[0] || [];
  const distances = results.distances[0] || [];
  const metadatas = results.metadatas[0] || [];
  const ids = results.ids[0] || [];

  const rankedChunks = chunks.map((text, index) => {
    const distance = distances[index];
    const vectorScore = 1 / (1 + distance);
    const keywordScore = calculateKeywordScore(query, text);
    const retrievalScore = options.searchMode === "hybrid"
      ? (vectorScore * 0.7) + (keywordScore * 0.3)
      : vectorScore;
    const finalScore = options.rerank
      ? calculateRerankScore(query, text, retrievalScore)
      : retrievalScore;

    return {
      id: ids[index],
      text,
      metadata: metadatas[index],
      vectorScore: Number(vectorScore.toFixed(4)),
      keywordScore: Number(keywordScore.toFixed(4)),
      relevanceScore: Number(finalScore.toFixed(4)),
      finalScore: Number(finalScore.toFixed(4)),
    };
  });

  return options.rerank || options.searchMode === "hybrid"
    ? rankedChunks.sort((a, b) => b.finalScore - a.finalScore)
    : rankedChunks;
};

const buildLocalChunks = (query, topK, options) => {
  const selectedDocuments = backendDocuments.filter((document) => document.domain === options.domain);
  const queryWords = new Set(tokenize(query));
  const normalizedQuery = String(query || "").toLowerCase().trim();

  return selectedDocuments
    .map((document) => {
      const normalizedText = document.text.toLowerCase();
      const titleScore = calculateKeywordScore(query, document.title);
      const textScore = calculateKeywordScore(query, document.text);
      const exactPhraseBoost = normalizedQuery && normalizedText.includes(normalizedQuery) ? 0.35 : 0;
      const sourceBoost = queryWords.has(document.sourceId.toLowerCase()) ? 0.2 : 0;
      const finalScore = Math.min((textScore * 0.7) + (titleScore * 0.2) + exactPhraseBoost + sourceBoost, 1);

      return {
        id: `${document.sourceId}:local`,
        text: document.text,
        metadata: {
          source_file: `${document.sourceId}.txt`,
          source_id: document.sourceId,
          domain: document.domain,
          title: document.title,
          chunk_index: 0,
          retrieval_source: "backend-corpus-fallback",
        },
        vectorScore: 0,
        keywordScore: Number(Math.max(textScore, titleScore).toFixed(4)),
        relevanceScore: Number(finalScore.toFixed(4)),
        finalScore: Number(finalScore.toFixed(4)),
      };
    })
    .filter((chunk) => chunk.finalScore > 0)
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, topK);
};

const mergeAndRankChunks = (chunkGroups, topK) => {
  const byKey = new Map();

  for (const chunks of chunkGroups) {
    for (const chunk of chunks || []) {
      const key = chunk.metadata?.source_id || chunk.id;
      const currentScore = chunk.finalScore ?? chunk.relevanceScore ?? 0;
      const existing = byKey.get(key);
      const existingScore = existing?.finalScore ?? existing?.relevanceScore ?? 0;

      if (!existing || currentScore > existingScore) {
        byKey.set(key, chunk);
      }
    }
  }

  return [...byKey.values()]
    .sort((a, b) => (b.finalScore ?? b.relevanceScore ?? 0) - (a.finalScore ?? a.relevanceScore ?? 0))
    .slice(0, topK);
};

const retrieveDocuments = traceable(async (query, topK = 5, options = {}, chatHistory = []) => {
  const retrievalOptions = normalizeOptions({ ...DEFAULT_OPTIONS, ...options });
  let retrievalQuery = query;

  if (retrievalOptions.optimizeQuery) {
    try {
      const optimized = await optimizeQuery(query, chatHistory);
      retrievalQuery = optimized.toLowerCase().includes(query.toLowerCase())
        ? optimized
        : `${query} ${optimized}`;
    } catch (error) {
      console.warn("Query optimization failed, using original query:", error.message);
      retrievalQuery = query;
    }
  }

  let chunks = [];
  let fallbackReason = null;

  try {
    const queryEmbedding = await embeddings.embedQuery(retrievalQuery);
    const collection = await getCollection();
    const nResults = retrievalOptions.searchMode === "hybrid" || retrievalOptions.rerank
      ? topK * 3
      : topK;

    const queryPayload = {
      queryEmbeddings: [queryEmbedding],
      nResults,
      include: ["distances", "documents", "metadatas"],
    };

    if (retrievalOptions.domain) {
      queryPayload.where = { domain: retrievalOptions.domain };
    }

    const results = await collection.query(queryPayload);

    if (results.documents[0] && results.documents[0].length > 0) {
      chunks = buildChunks(results, retrievalQuery, retrievalOptions).slice(0, topK);
    } else {
      fallbackReason = "Chroma returned no documents for this query.";
    }
  } catch (error) {
    fallbackReason = `Chroma retrieval unavailable: ${error.message}`;
    console.warn(fallbackReason);
  }

  const localChunks = buildLocalChunks(retrievalQuery, topK, retrievalOptions);
  chunks = mergeAndRankChunks([chunks, localChunks], topK);

  return {
    query,
    optimizedQuery: retrievalQuery,
    options: {
      ...retrievalOptions,
      fallbackReason,
      retrievalSource: chunks.some((chunk) => chunk.metadata?.retrieval_source === "backend-corpus-fallback")
        ? chunks.some((chunk) => chunk.metadata?.retrieval_source !== "backend-corpus-fallback")
          ? "chroma+backend-corpus"
          : "backend-corpus-fallback"
        : "chroma",
    },
    chunks,
  };
}, {
  name: "Retrieve Documents",
  run_type: "retriever",
  processInputs: ({ args }) => ({
    query: args[0],
    topK: args[1],
    options: args[2],
    historyLength: Array.isArray(args[3]) ? args[3].length : 0,
  }),
  processOutputs: (outputs) => ({
    optimizedQuery: outputs.optimizedQuery,
    options: outputs.options,
    chunkCount: Array.isArray(outputs.chunks) ? outputs.chunks.length : 0,
    chunks: outputs.chunks,
  }),
});

module.exports = {
  retrieveDocuments,
  calculateKeywordScore,
};
