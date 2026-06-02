const { CloudClient, registerEmbeddingFunction } = require('chromadb');
const dotenv = require('dotenv');
dotenv.config();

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

  async generate(texts) {
    console.log(`  Embedding ${texts.length} texts...`);
    return texts.map(() => Array(384).fill(Math.random()));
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

async function test() {
  try {
    console.log('Testing local Chroma with custom embedding function...');

    const client = getClient();
    console.log('Connected to Chroma');

    const collection = await client.getOrCreateCollection({
      name: 'test-collection',
      embeddingFunction: new LocalEmbeddingFunction()
    });
    console.log('✓ Collection created:', collection.name);

    const testData = {
      ids: ['1', '2'],
      embeddings: [Array(384).fill(0.1), Array(384).fill(0.2)],
      documents: ['Hello world', 'Test document'],
      metadatas: [{ source: 'test' }, { source: 'test' }]
    };

    await collection.add(testData);
    console.log('✓ Data added to collection');

    const queryEmbeddings = await new LocalEmbeddingFunction().generate(['hello']);
    const results = await collection.query({
      queryEmbeddings,
      nResults: 2
    });
    console.log('✓ Query results:', results.ids.length, 'documents found');

    console.log('\n✓✓✓ Test passed! Chroma local setup is working.');
  } catch (e) {
    console.error('❌ Test failed:', e.message, e);
    process.exit(1);
  }
}

test();
