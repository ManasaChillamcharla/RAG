const dotenv = require("dotenv");
const { seedBackendDocuments } = require("../src/services/backendCorpus.service");

dotenv.config();

const domain = "education";

seedBackendDocuments(domain)
  .then((result) => {
    console.log(JSON.stringify(result, null, 2));
    process.exit(0);
  })
  .catch((error) => {
    console.error("Failed to seed backend documents:", error);
    process.exit(1);
  });
