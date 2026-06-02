const { evaluateRag, DEFAULT_EVALUATION_CASES } = require("../services/evaluation.service");
const { getBackendCorpusSummary, seedBackendDocuments } = require("../services/backendCorpus.service");

const handleCorpusSummary = async (req, res) => {
  res.status(200).json({
    supportedDomains: ["education"],
    minimumRecommendedSourceDocuments: 50,
    backendCorpus: getBackendCorpusSummary(),
    sourceIdRule: "For uploaded files, expectedSourceIds should use the exact uploaded file name.",
    exampleEvaluationCases: DEFAULT_EVALUATION_CASES,
  });
};

const handleSeedBackendDocuments = async (req, res) => {
  try {
    const result = await seedBackendDocuments('education');
    res.status(200).json({
      message: "Backend documents seeded successfully",
      data: result,
    });
  } catch (error) {
    console.error("Backend Document Seed Error:", error);
    res.status(500).json({ error: error.message || "Internal Server Error" });
  }
};

const handleEvaluate = async (req, res) => {
  try {
    const result = await evaluateRag({ ...(req.body || {}), domain: 'education' });
    res.status(200).json(result);
  } catch (error) {
    console.error("RAG Evaluation Error:", error);
    res.status(500).json({ error: error.message || "Internal Server Error" });
  }
};

module.exports = {
  handleCorpusSummary,
  handleSeedBackendDocuments,
  handleEvaluate,
};
