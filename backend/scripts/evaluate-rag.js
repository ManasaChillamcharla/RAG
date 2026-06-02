const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");
const { evaluateRag } = require("../src/services/evaluation.service");
const { evaluationCases } = require("../src/data/domainKnowledgeBase");

dotenv.config();

const includeAnswers = process.argv.includes("--retrieval-only") ? false : true;
const fileArgIndex = process.argv.findIndex((arg) => arg === "--cases");

const domain = "education";
const cases = fileArgIndex === -1 || !process.argv[fileArgIndex + 1]
  ? evaluationCases.filter((item) => item.domain === domain)
  : JSON.parse(fs.readFileSync(path.resolve(process.cwd(), process.argv[fileArgIndex + 1]), "utf-8"));

evaluateRag({ includeAnswers, cases, domain })
  .then((result) => {
    console.log(JSON.stringify(result, null, 2));
    process.exit(0);
  })
  .catch((error) => {
    console.error("Failed to evaluate RAG:", error);
    process.exit(1);
  });
