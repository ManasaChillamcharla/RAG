const { documents, evaluationCases } = require("../data/domainKnowledgeBase");
const { processAndStoreDocument } = require("./document.service");

const countByDomain = () =>
  documents.reduce((counts, document) => {
    counts[document.domain] = (counts[document.domain] || 0) + 1;
    return counts;
  }, {});

const chunkCountByDomain = () => countByDomain();

const seedBackendDocuments = async (domain = "education") => {
  const normalizedDomain = "education";
  const selectedDocuments = documents.filter((document) => document.domain === normalizedDomain);

  if (selectedDocuments.length === 0) {
    throw new Error(`No backend documents found for domain "education".`);
  }

  const results = [];

  for (const document of selectedDocuments) {
    const result = await processAndStoreDocument(document.text, `${document.sourceId}.txt`, {
      source_id: document.sourceId,
      domain: document.domain,
      title: document.title,
    });

    results.push({
      sourceId: document.sourceId,
      domain: document.domain,
      title: document.title,
      chunks: result.totalChunks,
    });
  }

  return {
    seeded: results.length,
    totalChunks: results.reduce((sum, item) => sum + item.chunks, 0),
    domains: countByDomain(),
    documents: results,
  };
};

const getBackendCorpusSummary = () => ({
  sourceDocuments: documents.length,
  totalChunks: documents.length,
  domains: countByDomain(),
  chunksByDomain: chunkCountByDomain(),
  evaluationCases: evaluationCases.length,
  sampleEvaluationCases: evaluationCases,
  sampleSourceIds: documents.slice(0, 10).map((document) => document.sourceId),
});

module.exports = {
  seedBackendDocuments,
  getBackendCorpusSummary,
};
