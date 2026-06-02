const express = require("express");
const {
  handleCorpusSummary,
  handleSeedBackendDocuments,
  handleEvaluate,
} = require("../controllers/evaluation.controller");

const router = express.Router();

router.get("/corpus", handleCorpusSummary);
router.post("/seed-backend-docs", handleSeedBackendDocuments);
router.post("/run", handleEvaluate);

module.exports = router;
