const { ChromaClient } = require('chromadb');
const dotenv = require('dotenv');
dotenv.config();

const client = new ChromaClient({
    host: "api.trychroma.com",
    port: 443,
    ssl: true,
    tenant: process.env.CHROMA_TENANT,
    database: process.env.CHROMA_DATABASE,
    fetchOptions: {
        headers: {
            'x-chroma-token': process.env.CHROMA_API_KEY,
            'Authorization': `Bearer ${process.env.CHROMA_API_KEY}`
        }
    }
});

async function test() {
  try {
    console.log("Testing Chroma connection...");
    const heartbeat = await client.heartbeat();
    console.log("Heartbeat:", heartbeat);
    
    console.log("Getting collection...");
    const collection = await client.getOrCreateCollection({ name: "naive-rag-documents" });
    console.log("Collection ready:", collection.name);
  } catch(e) {
    console.error("FAILED:", e);
  }
}
test();
