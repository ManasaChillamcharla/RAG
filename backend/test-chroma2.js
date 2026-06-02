const { ChromaClient } = require('chromadb');
const dotenv = require('dotenv');
dotenv.config();

const client = new ChromaClient({
    host: "api.trychroma.com",
    port: 443,
    ssl: true,
    fetchOptions: {
        headers: {
            'x-chroma-token': process.env.CHROMA_API_KEY
        }
    }
});

async function test() {
  try {
    const list = await client.listCollections();
    console.log("Collections:", list);
  } catch(e) {
    console.error("FAILED:", e);
  }
}
test();
