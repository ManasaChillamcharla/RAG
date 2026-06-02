const { CloudClient, registerEmbeddingFunction } = require('chromadb');
const { embeddings } = require('../utils/embeddings');
const dotenv = require('dotenv');
dotenv.config();

const COLLECTION_NAME = "naive-rag-documents-local";

class LocalEmbeddingFunction {
  constructor(config = {}) {
    this.name = 'local-xenova';
    this.model = config.model || 'xenova';
  }

  getConfig() {
    return {
      model: this.model
    };
  }

  static buildFromConfig(config = {}) {
    return new LocalEmbeddingFunction(config);
  }

  validateConfig(config = {}) {
    if (config.model && typeof config.model !== 'string') {
      throw new Error('LocalEmbeddingFunction config.model must be a string');
    }
  }

  defaultSpace() {
    return 'cosine';
  }

  supportedSpaces() {
    return ['cosine'];
  }

  async generate(texts) {
    return embeddings.embedDocuments(texts);
  }
}

registerEmbeddingFunction('local-xenova', LocalEmbeddingFunction);

const getClient = () => {
  const apiKey = process.env.CHROMA_API_KEY;
  if (!apiKey) {
    throw new Error('CHROMA_API_KEY is required to connect to Chroma Cloud');
  }

  return new CloudClient({
    apiKey,
    host: process.env.CHROMA_HOST,
    tenant: process.env.CHROMA_TENANT,
    database: process.env.CHROMA_DATABASE
  });
};

const getCollection = async () => {
  const client = getClient();
  return client.getOrCreateCollection({
    name: COLLECTION_NAME,
    embeddingFunction: new LocalEmbeddingFunction()
  });
};

module.exports = {
  getCollection,
  COLLECTION_NAME
};
