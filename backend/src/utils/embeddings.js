const { pipeline } = require('@xenova/transformers');

class LocalEmbeddings {
  constructor() {
    // Lazy load the pipeline
    this.extractorPromise = null;
  }

  async getExtractor() {
    if (!this.extractorPromise) {
      // Use the standard MiniLM model for embeddings
      this.extractorPromise = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        quantized: true, // Uses less memory and runs faster locally
      });
    }
    return this.extractorPromise;
  }

  async embedDocuments(documents) {
    const extractor = await this.getExtractor();
    const output = await extractor(documents, { pooling: 'mean', normalize: true });
    return output.tolist();
  }

  async embedQuery(query) {
    const extractor = await this.getExtractor();
    const output = await extractor([query], { pooling: 'mean', normalize: true });
    return output.tolist()[0];
  }
}

const embeddings = new LocalEmbeddings();

module.exports = { embeddings };
