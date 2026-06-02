const { retrieveDocuments } = require("./retrieval.service");
const { generateAnswer } = require("./llm.service");

const normalize = (value) => String(value || "").toLowerCase();

const keywordCoverage = (answer, expectedKeywords) => {
  if (!Array.isArray(expectedKeywords) || expectedKeywords.length === 0) {
    return 0;
  }

  const normalizedAnswer = normalize(answer);
  const matched = expectedKeywords.filter((keyword) =>
    normalizedAnswer.includes(normalize(keyword))
  );

  return {
    matched,
    total: expectedKeywords.length,
    score: matched.length / expectedKeywords.length,
  };
};

const hasExpectedSource = (chunks, expectedSourceIds) => {
  const retrievedSourceIds = chunks.map((chunk) => chunk.metadata?.source_id).filter(Boolean);
  const hit = expectedSourceIds.some((sourceId) => retrievedSourceIds.includes(sourceId));
  const rank = hit
    ? retrievedSourceIds.findIndex((sourceId) => expectedSourceIds.includes(sourceId)) + 1
    : null;

  return {
    hit,
    rank,
    retrievedSourceIds,
  };
};

const scoreGrounding = (answer, chunks) => {
  const context = normalize(chunks.map((chunk) => chunk.text).join(" "));
  const answerTokens = [...new Set(normalize(answer).replace(/[^a-z0-9\s]/g, " ").split(/\s+/))]
    .filter((token) => token.length > 4);

  if (answerTokens.length === 0 || !context) {
    return 0;
  }

  const supported = answerTokens.filter((token) => context.includes(token));
  return supported.length / answerTokens.length;
};

const DEFAULT_EVALUATION_CASES = [
  {
    id: "EV-001",
    question: "Replace this with a question answered by your uploaded documents.",
    expectedSourceIds: ["example-source-file.pdf"],
    expectedKeywords: ["expected keyword"],
  },
];

const validateCases = (cases) => {
  if (!Array.isArray(cases) || cases.length === 0) {
    throw new Error("Evaluation cases are required. Provide an array with question, expectedSourceIds, and expectedKeywords.");
  }

  return cases.map((item, index) => {
    if (!item.question || !Array.isArray(item.expectedSourceIds) || item.expectedSourceIds.length === 0) {
      throw new Error(`Evaluation case ${index + 1} must include question and expectedSourceIds.`);
    }

    return {
      id: item.id || `EV-${String(index + 1).padStart(3, "0")}`,
      question: item.question,
      expectedSourceIds: item.expectedSourceIds,
      expectedKeywords: Array.isArray(item.expectedKeywords) ? item.expectedKeywords : [],
    };
  });
};

const evaluateRag = async ({
  topK = 5,
  includeAnswers = true,
  retrievalOptions = {},
  cases: requestedCases,
  domain = "education",
} = {}) => {
  const evaluationCases = validateCases(requestedCases);
  const evaluatedCases = [];
  const enforcedDomain = "education";

  for (const item of evaluationCases) {
    const retrievalResult = await retrieveDocuments(
      item.question,
      topK,
      {
        searchMode: "hybrid",
        rerank: true,
        optimizeQuery: false,
        domain: enforcedDomain,
        ...retrievalOptions,
      },
      []
    );

    const chunks = retrievalResult.chunks || [];
    const sourceScore = hasExpectedSource(chunks, item.expectedSourceIds);
    let answer = null;
    let quality = {
      keywordCoverage: { matched: [], total: item.expectedKeywords.length, score: 0 },
      groundedness: 0,
      score: 0,
    };

    if (includeAnswers) {
      answer = await generateAnswer(item.question, chunks, []);
      const coverage = keywordCoverage(answer, item.expectedKeywords);
      const groundedness = scoreGrounding(answer, chunks);

      quality = {
        keywordCoverage: coverage,
        groundedness: Number(groundedness.toFixed(4)),
        score: Number(((coverage.score * 0.7) + (groundedness * 0.3)).toFixed(4)),
      };
    }

    evaluatedCases.push({
      id: item.id,
      question: item.question,
      expectedSourceIds: item.expectedSourceIds,
      expectedKeywords: item.expectedKeywords,
      retrieval: {
        hit: sourceScore.hit,
        rank: sourceScore.rank,
        retrievedSourceIds: sourceScore.retrievedSourceIds,
        bestScore: chunks[0]?.finalScore ?? chunks[0]?.relevanceScore ?? 0,
      },
      answer,
      quality,
    });
  }

  const retrievalHits = evaluatedCases.filter((item) => item.retrieval.hit).length;
  const reciprocalRanks = evaluatedCases.map((item) => item.retrieval.rank ? 1 / item.retrieval.rank : 0);
  const averageAnswerQuality = evaluatedCases.reduce((sum, item) => sum + item.quality.score, 0) / evaluatedCases.length;

  return {
    domain,
    totalCases: evaluatedCases.length,
    metrics: {
      retrievalAccuracyAtK: Number((retrievalHits / evaluatedCases.length).toFixed(4)),
      meanReciprocalRank: Number((reciprocalRanks.reduce((sum, value) => sum + value, 0) / evaluatedCases.length).toFixed(4)),
      answerQuality: Number(averageAnswerQuality.toFixed(4)),
    },
    cases: evaluatedCases,
  };
};

module.exports = {
  evaluateRag,
  DEFAULT_EVALUATION_CASES,
};
