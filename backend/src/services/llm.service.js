const { ChatGroq } = require("@langchain/groq");
const { PromptTemplate } = require("@langchain/core/prompts");
const { traceable } = require("langsmith/traceable");
const dotenv = require("dotenv");
dotenv.config();

const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";

const callGroq = traceable(async (prompt) => {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is missing from .env file.");
  }

  const llm = new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    model: GROQ_MODEL,
    temperature: 0,
  });

  const response = await llm.invoke(prompt);
  const content = response?.content;

  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part.text || ""))
      .join("")
      .trim();
  }

  throw new Error("LLM returned an empty response.");
}, {
  name: "Groq Chat Completion",
  run_type: "llm",
  getInvocationParams: () => ({
    ls_provider: "groq",
    ls_model_name: GROQ_MODEL,
    ls_temperature: 0,
  }),
  processInputs: ({ input }) => ({ prompt: input }),
});

const generateText = traceable(async (prompt) => {
  return callGroq(prompt);
}, {
  name: "Generate Text",
  run_type: "chain",
  processInputs: ({ input }) => ({ prompt: input }),
});

const optimizeQuery = traceable(async (query, chatHistory = []) => {
  const historyContext = chatHistory
    .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
    .join('\n');

  const promptTemplate = `
Rewrite the user's query for searching inside uploaded documents.

Rules:
1. Preserve the user's intent.
2. Keep the user's original important terms and acronyms.
3. Expand abbreviations only when obvious.
4. Include important entities, metrics, dates, and synonyms.
5. Do not turn the query into a general definition or web-search question.
6. Return only the optimized retrieval query as one plain sentence.

Previous Chat History:
{history}

User Query: {query}

Optimized Query:
`;

  const prompt = PromptTemplate.fromTemplate(promptTemplate);
  const formattedPrompt = await prompt.format({
    history: historyContext || "No previous history.",
    query
  });

  const optimized = await generateText(formattedPrompt);
  const cleaned = optimized
    .split(/Optimized Query:/i)
    .pop()
    .replace(/^["']|["']$/g, '')
    .trim();

  return cleaned || query;
}, {
  name: "Optimize Retrieval Query",
  run_type: "chain",
  processInputs: ({ args }) => ({
    query: args[0],
    historyLength: Array.isArray(args[1]) ? args[1].length : 0,
  }),
});

const generateAnswer = traceable(async (query, retrievedChunks, chatHistory) => {
  const context = retrievedChunks.map((chunk, index) => `[Document ${index + 1} - ${chunk.metadata.source_file}]:\n${chunk.text}`).join('\n\n');
  const historyContext = chatHistory.map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`).join('\n');

  const promptTemplate = `
You are an AI Document Retrieval Assistant. Your ONLY purpose is to answer the user's question based strictly on the provided Context Documents.

Context Documents:
{context}

Previous Chat History:
{history}

User Question: {query}

CRITICAL RULES:
1. You must answer ONLY using the facts from the Context Documents.
2. No hallucinations. Do not use external knowledge or assumptions.
3. If the user asks a broad keyword question and related facts exist in the Context Documents, summarize only those related facts.
4. If the answer cannot be found in the Context Documents, you MUST return exactly: "I could not find the answer in the backend documents."
5. Do not list related facts and then say the answer was not found. Choose one: answer from the context, or say it was not found.

Answer:
`;

  const prompt = PromptTemplate.fromTemplate(promptTemplate);
  const formattedPrompt = await prompt.format({
    context: context || "No documents retrieved.",
    history: historyContext || "No previous history.",
    query: query
  });

  return generateText(formattedPrompt);
}, {
  name: "Generate RAG Answer",
  run_type: "chain",
  processInputs: ({ args }) => ({
    query: args[0],
    retrievedChunks: Array.isArray(args[1]) ? args[1].length : 0,
    historyLength: Array.isArray(args[2]) ? args[2].length : 0,
  }),
});

module.exports = {
  generateAnswer,
  optimizeQuery
};
