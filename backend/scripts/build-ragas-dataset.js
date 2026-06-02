const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { evaluationCases } = require("../src/data/domainKnowledgeBase");
const { runAdaptiveRetrieval } = require("../src/services/adaptiveRag.service");
const { generateAnswer } = require("../src/services/llm.service");

dotenv.config();

const getArg = (name, fallback) => {
  const index = process.argv.findIndex((arg) => arg === name);
  return index === -1 ? fallback : process.argv[index + 1];
};

const domain = "education";
const outputPath = path.resolve(
  process.cwd(),
  getArg("--out", "ragas_eval/datasets/ragas_dataset.json")
);

const selectedCases = evaluationCases.filter((item) => item.domain === domain);

const run = async () => {
  if (selectedCases.length === 0) {
    throw new Error(`No evaluation cases found for domain "${domain}".`);
  }

  const rows = [];

  for (const item of selectedCases) {
    const retrievalResult = await runAdaptiveRetrieval(
      item.question,
      {
        adaptive: true,
        corrective: true,
        domain: item.domain,
      },
      []
    );

    const chunks = retrievalResult.retrievedChunks || [];
    const answer = await generateAnswer(item.question, chunks, []);

    rows.push({
      id: item.id,
      domain: item.domain,
      question: item.question,
      answer,
      contexts: chunks.map((chunk) => chunk.text),
      ground_truth: item.reference,
      reference: item.reference,
      expected_source_ids: item.expectedSourceIds,
      retrieved_source_ids: chunks.map((chunk) => chunk.metadata?.source_id).filter(Boolean),
    });
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(rows, null, 2), "utf-8");

  console.log(`Wrote ${rows.length} RAGAS samples to ${outputPath}`);
};

run().catch((error) => {
  console.error("Failed to build RAGAS dataset:", error);
  process.exit(1);
});
