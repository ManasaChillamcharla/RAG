const { traceable } = require("langsmith/traceable");
const { retrieveDocuments } = require("./retrieval.service");

const GREETING_PATTERN = /^(hi|hello|hey|yo|thanks|thank you|good morning|good afternoon|good evening)[!.?\s]*$/i;
const META_PATTERN = /\b(what can you do|who are you|help me|how do i use|how to use)\b/i;
const COMPARISON_PATTERN = /\b(compare|difference|different|versus|vs\.?|pros and cons|tradeoffs?)\b/i;
const SUMMARY_PATTERN = /\b(summarize|summary|overview|explain|why|how|steps|recommend|analyze)\b/i;
const FACT_PATTERN = /\b(who|what|when|where|which|how many|how much|define|list|name)\b/i;
const FOLLOW_UP_PATTERN = /\b(it|they|them|that|this|those|these|above|previous|same|more detail|elaborate)\b/i;
const MULTI_PART_PATTERN = /\b(and|also|along with|as well as|both)\b|[,;:]/i;
const QUOTED_OR_EXACT_PATTERN = /"[^"]+"|'[^']+'|\b(exact|quote|verbatim|specific|mentioned|according to)\b/i;

const buildTechniques = (options, extras = {}) => {
  const techniques = [];

  if (options?.searchMode === "vector" || options?.searchMode === "hybrid") {
    techniques.push("Semantic vector search");
  }

  if (options?.searchMode === "hybrid") {
    techniques.push("Keyword + semantic hybrid search");
  }

  if (options?.optimizeQuery) {
    techniques.push("LLM query rewriting");
  }

  if (options?.rerank) {
    techniques.push("Score-based reranking");
  }

  if (extras.confidenceCheck) {
    techniques.push("Retrieval confidence check");
  }

  if (extras.retry) {
    techniques.push("Low-confidence retry");
  }

  if (extras.corrective) {
    techniques.push("Corrective retrieval loop");
  }

  if (techniques.length === 0) {
    techniques.push("No document retrieval");
  }

  return techniques;
};

const getQuerySignals = (query, chatHistory = []) => {
  const trimmed = String(query || "").trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const hasHistory = Array.isArray(chatHistory) && chatHistory.length > 1;

  return {
    trimmed,
    wordCount: words.length,
    hasHistory,
    isFollowUp: hasHistory && FOLLOW_UP_PATTERN.test(trimmed),
    asksComparison: COMPARISON_PATTERN.test(trimmed),
    asksSummary: SUMMARY_PATTERN.test(trimmed),
    asksFact: FACT_PATTERN.test(trimmed),
    hasMultiPart: MULTI_PART_PATTERN.test(trimmed),
    asksExactEvidence: QUOTED_OR_EXACT_PATTERN.test(trimmed),
  };
};

const directResponse = (route) => {
  if (route === "greeting") {
    return "Hello! Ask me a question about your uploaded documents and I will answer from those documents only.";
  }

  return "I can answer questions from your uploaded documents, show retrieved chunks, and adapt the retrieval strategy based on the question.";
};

const analyzeQuery = (query, chatHistory = []) => {
  const signals = getQuerySignals(query, chatHistory);
  const { trimmed, wordCount } = signals;

  if (GREETING_PATTERN.test(trimmed)) {
    const retrievalOptions = {
      optimizeQuery: false,
      searchMode: "none",
      rerank: false,
    };

    return {
      route: "greeting",
      needsRetrieval: false,
      reason: "Casual greeting, so document retrieval is skipped.",
      retrievalOptions,
      techniques: buildTechniques(retrievalOptions),
      topK: 0,
    };
  }

  if (META_PATTERN.test(trimmed) && wordCount <= 10) {
    const retrievalOptions = {
      optimizeQuery: false,
      searchMode: "none",
      rerank: false,
    };

    return {
      route: "assistant_help",
      needsRetrieval: false,
      reason: "Assistant capability question, so document retrieval is skipped.",
      retrievalOptions,
      techniques: buildTechniques(retrievalOptions),
      topK: 0,
    };
  }

  const complexityScore = [
    signals.asksComparison,
    signals.asksSummary,
    signals.isFollowUp,
    signals.hasMultiPart && !signals.asksExactEvidence,
  ].filter(Boolean).length;

  if (signals.isFollowUp) {
    const retrievalOptions = {
      optimizeQuery: true,
      searchMode: "hybrid",
      rerank: true,
    };

    return {
      route: "follow_up",
      needsRetrieval: true,
      reason: "Follow-up question detected; query rewriting, hybrid search, and reranking use the chat context.",
      retrievalOptions,
      techniques: buildTechniques(retrievalOptions, { confidenceCheck: true }),
      topK: 7,
      minBestScore: 0.18,
    };
  }

  if (signals.asksComparison || signals.asksSummary || (signals.hasMultiPart && !signals.asksExactEvidence)) {
    const retrievalOptions = {
      optimizeQuery: true,
      searchMode: "hybrid",
      rerank: true,
    };

    return {
      route: signals.asksComparison ? "comparison" : "reasoning",
      needsRetrieval: true,
      reason: signals.asksComparison
        ? "Comparison question detected; hybrid search gathers matching evidence and reranking orders it."
        : "Summary or reasoning question detected; query rewriting, hybrid search, and reranking improve coverage.",
      retrievalOptions,
      techniques: buildTechniques(retrievalOptions, { confidenceCheck: true }),
      topK: 7,
      minBestScore: 0.18,
    };
  }

  if (signals.asksExactEvidence) {
    const retrievalOptions = {
      optimizeQuery: false,
      searchMode: "hybrid",
      rerank: true,
    };

    return {
      route: "evidence_lookup",
      needsRetrieval: true,
      reason: "Exact evidence question detected; hybrid search keeps important terms while reranking the best chunks.",
      retrievalOptions,
      techniques: buildTechniques(retrievalOptions, { confidenceCheck: true }),
      topK: 5,
      minBestScore: 0.16,
    };
  }

  const isLongButFocusedFact = signals.asksFact && wordCount > 16;
  const retrievalOptions = {
    optimizeQuery: false,
    searchMode: signals.asksFact ? "vector" : "hybrid",
    rerank: !signals.asksFact,
  };

  return {
    route: signals.asksFact ? "factual" : "default_document",
    needsRetrieval: true,
    reason: signals.asksFact
      ? isLongButFocusedFact
        ? "Long but focused factual question detected; semantic vector search is enough, so it is not treated as complex."
        : "Focused factual question detected; semantic vector search keeps the answer precise."
      : "Document question detected; using balanced hybrid retrieval.",
    retrievalOptions,
    techniques: buildTechniques(retrievalOptions, { confidenceCheck: true }),
    topK: 5,
    minBestScore: 0.16,
  };
};

const getBestScore = (chunks = []) => {
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return 0;
  }

  return Math.max(...chunks.map((chunk) => chunk.finalScore ?? chunk.relevanceScore ?? 0));
};

const buildCorrectiveQueries = (query, decision) => {
  const trimmed = String(query || "").trim();
  const queries = [
    trimmed,
    `${trimmed} supporting evidence details facts`,
  ];

  if (decision.route === "comparison") {
    queries.push(`${trimmed} similarities differences comparison evidence`);
  } else if (decision.route === "reasoning") {
    queries.push(`${trimmed} explanation causes steps supporting context`);
  } else if (decision.route === "evidence_lookup") {
    queries.push(trimmed.replace(/["']/g, ""));
  } else {
    queries.push(`${trimmed} relevant document context`);
  }

  return [...new Set(queries.map((item) => item.trim()).filter(Boolean))];
};

const mergeUniqueChunks = (chunkGroups, topK) => {
  const byKey = new Map();

  for (const chunks of chunkGroups) {
    for (const chunk of chunks || []) {
      const key = chunk.id || `${chunk.metadata?.source_file || "unknown"}:${chunk.metadata?.chunk_index ?? chunk.text}`;
      const existing = byKey.get(key);
      const currentScore = chunk.finalScore ?? chunk.relevanceScore ?? 0;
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

const runCorrectiveRetrieval = async (query, decision, currentResult, chatHistory) => {
  const correctionQueries = buildCorrectiveQueries(query, decision);
  const correctiveOptions = {
    optimizeQuery: true,
    searchMode: "hybrid",
    rerank: true,
    domain: decision.domain || "education",
  };
  const results = [];

  for (const correctionQuery of correctionQueries) {
    const result = await retrieveDocuments(
      correctionQuery,
      Math.max(decision.topK, 7),
      correctiveOptions,
      chatHistory
    );

    results.push({
      query: correctionQuery,
      optimizedQuery: result.optimizedQuery,
      chunks: result.chunks,
      options: result.options,
    });
  }

  const mergedChunks = mergeUniqueChunks(
    [currentResult.chunks, ...results.map((result) => result.chunks)],
    Math.max(decision.topK, 7)
  );

  return {
    query,
    optimizedQuery: results.map((result) => result.optimizedQuery).filter(Boolean).join(" | "),
    options: results[0]?.options || correctiveOptions,
    chunks: mergedChunks,
    correctionQueries,
    optimizedQueries: results.map((result) => result.optimizedQuery).filter(Boolean),
  };
};

const runAdaptiveRetrieval = traceable(async (query, manualOptions = {}, chatHistory = []) => {
  const decision = analyzeQuery(query, chatHistory);
  const correctiveEnabled = manualOptions.corrective !== false;
  const selectedDomain = "education";
  decision.domain = selectedDomain;

  if (!decision.needsRetrieval) {
    return {
      answer: directResponse(decision.route),
      retrieval: {
        adaptive: {
          enabled: true,
          route: decision.route,
          reason: decision.reason,
          techniques: decision.techniques,
          skippedRetrieval: true,
          retried: false,
          corrective: {
            enabled: correctiveEnabled,
            triggered: false,
          },
          bestScore: 0,
        },
        optimizedQuery: query,
        options: {
          optimizeQuery: false,
          searchMode: "none",
          rerank: false,
          domain: selectedDomain,
        },
      },
      retrievedChunks: [],
    };
  }

  const firstOptions = {
    ...decision.retrievalOptions,
    domain: selectedDomain,
    adaptive: undefined,
  };

  let retrievalResult = await retrieveDocuments(query, decision.topK, firstOptions, chatHistory);
  let bestScore = getBestScore(retrievalResult.chunks);
  const firstBestScore = bestScore;
  let retried = false;
  let retryReason = null;
  let corrective = {
    enabled: correctiveEnabled,
    triggered: false,
  };

  if (bestScore < decision.minBestScore && !firstOptions.optimizeQuery) {
    retried = true;
    retryReason = "Low retrieval confidence; retried with query optimization, hybrid search, and reranking.";

    retrievalResult = await retrieveDocuments(
      query,
      Math.max(decision.topK, 7),
      {
        optimizeQuery: true,
        searchMode: "hybrid",
        rerank: true,
        domain: selectedDomain,
      },
      chatHistory
    );
    bestScore = getBestScore(retrievalResult.chunks);
  }

  if (correctiveEnabled && bestScore < decision.minBestScore) {
    const beforeScore = bestScore;
    const beforeChunkCount = Array.isArray(retrievalResult.chunks) ? retrievalResult.chunks.length : 0;
    retryReason = "Low retrieval confidence; corrective RAG reformulated the query and merged recovered evidence.";

    retrievalResult = await runCorrectiveRetrieval(query, decision, retrievalResult, chatHistory);
    bestScore = getBestScore(retrievalResult.chunks);

    corrective = {
      enabled: true,
      triggered: true,
      reason: beforeChunkCount === 0
        ? "No chunks passed the confidence check, so corrective retrieval expanded the search."
        : "Retrieved chunks were below the confidence threshold, so corrective retrieval expanded the search.",
      beforeScore: Number(beforeScore.toFixed(4)),
      afterScore: Number(bestScore.toFixed(4)),
      threshold: decision.minBestScore,
      queries: retrievalResult.correctionQueries,
      optimizedQueries: retrievalResult.optimizedQueries,
      recoveredChunkCount: Math.max((retrievalResult.chunks?.length || 0) - beforeChunkCount, 0),
    };
  }

  return {
    retrieval: {
      adaptive: {
        enabled: true,
        route: decision.route,
        reason: retryReason || decision.reason,
        techniques: buildTechniques(retrievalResult.options, {
          confidenceCheck: true,
          retry: retried,
          corrective: corrective.triggered,
        }),
        skippedRetrieval: false,
        retried,
        corrective,
        firstBestScore: Number(firstBestScore.toFixed(4)),
        bestScore: Number(bestScore.toFixed(4)),
      },
      optimizedQuery: retrievalResult.optimizedQuery,
      options: retrievalResult.options,
    },
    retrievedChunks: retrievalResult.chunks,
  };
}, {
  name: "Adaptive RAG Router",
  run_type: "chain",
  processInputs: ({ args }) => ({
    query: args[0],
    manualOptions: args[1],
    historyLength: Array.isArray(args[2]) ? args[2].length : 0,
  }),
  processOutputs: (outputs) => ({
    route: outputs.retrieval?.adaptive?.route,
    retried: outputs.retrieval?.adaptive?.retried,
    correctiveTriggered: outputs.retrieval?.adaptive?.corrective?.triggered,
    skippedRetrieval: outputs.retrieval?.adaptive?.skippedRetrieval,
    bestScore: outputs.retrieval?.adaptive?.bestScore,
    retrievedChunkCount: Array.isArray(outputs.retrievedChunks) ? outputs.retrievedChunks.length : 0,
  }),
});

module.exports = {
  analyzeQuery,
  runAdaptiveRetrieval,
};
