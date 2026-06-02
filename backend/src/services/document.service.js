const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
const { embeddings } = require("../utils/embeddings");
const { getCollection } = require("../chroma/chroma.client");
const { v4: uuidv4 } = require("uuid");
const { traceable } = require("langsmith/traceable");

const processAndStoreDocument = traceable(async (text, fileName, metadata = {}) => {
  // 1. Chunking
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 100,
  });

  const chunks = await splitter.createDocuments([text]);

  if (chunks.length === 0) {
    throw new Error("No text chunks generated from the document.");
  }

  // 2. Prepare data for ChromaDB
  const ids = [];
  const documents = [];
  const metadatas = [];
  const stablePrefix = metadata.source_id || metadata.sourceId;

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const id = stablePrefix ? `${stablePrefix}:chunk-${i}` : uuidv4();
    
    ids.push(id);
    documents.push(chunk.pageContent);
    metadatas.push({
      source_file: fileName,
      source_id: stablePrefix || fileName,
      domain: metadata.domain || "uploaded",
      title: metadata.title || fileName,
      chunk_index: i,
      timestamp: new Date().toISOString()
    });
  }

  // 3. Generate embeddings
  console.log(`Generating embeddings for ${documents.length} chunks (${fileName})...`);
  const startTime = Date.now();
  const embeddingsArray = await embeddings.embedDocuments(documents);
  const elapsed = Math.round((Date.now() - startTime) / 1000);
  console.log(`✓ Embeddings generated in ${elapsed}s for ${documents.length} chunks`);

  // 4. Store in ChromaDB
  console.log(`Storing ${documents.length} chunks into ChromaDB...`);
  const collection = await getCollection();
  
  const writePayload = {
    ids: ids,
    embeddings: embeddingsArray,
    documents: documents,
    metadatas: metadatas
  };

  const storeStart = Date.now();
  if (typeof collection.upsert === "function") {
    await collection.upsert(writePayload);
  } else {
    await collection.add(writePayload);
  }
  const storeElapsed = Math.round((Date.now() - storeStart) / 1000);
  console.log(`✓ Chunks stored in ChromaDB (${storeElapsed}s)`);

  return {
    totalChunks: chunks.length,
    fileName,
    sourceId: stablePrefix || fileName,
  };
}, {
  name: "Process And Store Document",
  run_type: "chain",
  processInputs: ({ args }) => ({
    fileName: args[1],
    metadata: args[2],
    textLength: typeof args[0] === "string" ? args[0].length : 0,
  }),
});

module.exports = {
  processAndStoreDocument
};
