import { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Code2, Loader2, Database, Blend, Sparkles, SlidersHorizontal, BrainCircuit, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';
import RetrievalDebugPanel from './RetrievalDebugPanel';

const generateSessionId = () => {
  return 'sess_' + Math.random().toString(36).substring(2, 9);
};

const welcomeMessage = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hello! I am your Adaptive RAG Assistant. Upload documents in the Knowledge Base, and I will choose the retrieval strategy based on each question.',
  chunks: []
};

const ToggleButton = ({ active, onClick, icon: Icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${
      active
        ? 'bg-primary text-primary-foreground'
        : 'text-muted-foreground hover:text-white'
    }`}
    title={label}
  >
    <Icon size={14} />
    <span className="hidden sm:inline">{label}</span>
  </button>
);

const ChatInterface = () => {
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(generateSessionId);
  const [showDebug, setShowDebug] = useState(false);
  const [currentChunks, setCurrentChunks] = useState([]);
  const [retrievalInfo, setRetrievalInfo] = useState(null);
  const [retrievalOptions, setRetrievalOptions] = useState({
    adaptive: true,
    corrective: true,
    optimizeQuery: true,
    searchMode: 'hybrid',
    rerank: true,
    domain: 'education',
  });
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = { id: Date.now().toString(), role: 'user', content: input, chunks: [] };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await api.post('/chat', {
        sessionId,
        query: userMessage.content,
        retrievalOptions
      });

      const assistantMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.data.answer,
        chunks: response.data.retrievedChunks || []
      };
      
      setCurrentChunks(response.data.retrievedChunks || []);
      setRetrievalInfo(response.data.retrieval || null);
      setMessages(prev => [...prev, assistantMessage]);
      
    } catch (error) {
      console.error('Chat error', error);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error while processing your request.',
        isError: true,
        chunks: []
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex-1 flex h-full relative overflow-hidden">
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full max-w-4xl mx-auto w-full p-4 md:p-8">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-6 glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary">
              <Bot size={24} />
            </div>
            <div>
              <h2 className="font-semibold text-white">Document Assistant</h2>
              <p className="text-xs text-muted-foreground">Strict Context-Grounded AI</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={retrievalOptions.domain}
              onChange={(event) => setRetrievalOptions(prev => ({ ...prev, domain: event.target.value }))}
              className="hidden lg:block rounded-lg border border-white/10 bg-background px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-primary"
              title="Domain"
            >
              <option value="education">Education</option>
            </select>
            <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-1">
              <ToggleButton
                active={retrievalOptions.adaptive}
                onClick={() => setRetrievalOptions(prev => ({ ...prev, adaptive: !prev.adaptive }))}
                icon={BrainCircuit}
                label="Adaptive"
              />
              <ToggleButton
                active={retrievalOptions.corrective}
                onClick={() => setRetrievalOptions(prev => ({ ...prev, corrective: !prev.corrective }))}
                icon={RefreshCw}
                label="Corrective"
              />
            </div>
            <div className={`flex items-center rounded-lg border border-white/10 bg-white/5 p-1 ${retrievalOptions.adaptive ? 'opacity-45' : ''}`}>
              <ToggleButton
                active={retrievalOptions.optimizeQuery}
                onClick={() => setRetrievalOptions(prev => ({ ...prev, optimizeQuery: !prev.optimizeQuery }))}
                icon={Sparkles}
                label="Optimize"
              />
              <ToggleButton
                active={retrievalOptions.searchMode === 'hybrid'}
                onClick={() => setRetrievalOptions(prev => ({ ...prev, searchMode: prev.searchMode === 'hybrid' ? 'vector' : 'hybrid' }))}
                icon={Blend}
                label="Hybrid"
              />
              <ToggleButton
                active={retrievalOptions.rerank}
                onClick={() => setRetrievalOptions(prev => ({ ...prev, rerank: !prev.rerank }))}
                icon={SlidersHorizontal}
                label="Rerank"
              />
            </div>
            <button
              onClick={() => setShowDebug(!showDebug)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors border ${
                showDebug
                  ? 'bg-primary/20 text-primary border-primary/40'
                  : 'bg-white/5 text-muted-foreground border-white/10 hover:text-white hover:bg-white/10'
              }`}
              title="Debug retrieval"
            >
              <Database size={16} />
              <span className="hidden sm:inline">Debug</span>
            </button>
          </div>
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto space-y-6 mb-6 custom-scrollbar pr-2">
          {messages.map((msg) => (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              key={msg.id} 
              className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-primary/20 flex-shrink-0 flex items-center justify-center text-primary mt-1">
                  <Bot size={18} />
                </div>
              )}
              
              <div className={`flex flex-col gap-1 max-w-[85%] md:max-w-[75%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div 
                  className={`px-5 py-3 rounded-2xl shadow-sm ${
                    msg.role === 'user' 
                      ? 'bg-primary text-primary-foreground rounded-tr-sm' 
                      : msg.isError 
                        ? 'bg-red-500/10 border border-red-500/20 text-red-200 rounded-tl-sm'
                        : 'glass-panel rounded-tl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                </div>
                
                {msg.role === 'assistant' && msg.chunks?.length > 0 && (
                  <button 
                    onClick={() => {
                      setCurrentChunks(msg.chunks);
                      setShowDebug(true);
                    }}
                    className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-primary transition-colors ml-1 mt-1"
                  >
                    <Code2 size={12} />
                    <span>View {msg.chunks.length} Retrieved Chunks</span>
                  </button>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-white/10 flex-shrink-0 flex items-center justify-center text-white/80 mt-1">
                  <User size={18} />
                </div>
              )}
            </motion.div>
          ))}
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="flex gap-4 justify-start"
            >
              <div className="w-8 h-8 rounded-full bg-primary/20 flex-shrink-0 flex items-center justify-center text-primary mt-1">
                <Loader2 size={18} className="animate-spin" />
              </div>
              <div className="px-5 py-3 rounded-2xl glass-panel rounded-tl-sm text-muted-foreground">
                <span className="flex gap-1 items-center">
                  <span className="animate-pulse">Thinking</span>
                  <span className="animate-pulse delay-75">.</span>
                  <span className="animate-pulse delay-150">.</span>
                  <span className="animate-pulse delay-300">.</span>
                </span>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="glass-panel rounded-2xl p-2 relative flex items-end">
          <textarea
            className="flex-1 bg-transparent border-0 resize-none focus:ring-0 p-3 max-h-32 min-h-[50px] custom-scrollbar text-sm placeholder:text-muted-foreground/60"
            placeholder="Ask a question about your documents..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="p-3 m-1 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50 disabled:hover:bg-primary transition-all flex-shrink-0"
          >
            <Send size={18} className={isLoading ? "opacity-0" : ""} />
            {isLoading && <Loader2 size={18} className="animate-spin absolute top-4 left-4" />}
          </button>
        </div>
      </div>

      {/* Debug Panel */}
      <RetrievalDebugPanel 
        isOpen={showDebug} 
        onClose={() => setShowDebug(false)} 
        chunks={currentChunks} 
        retrieval={retrievalInfo}
      />
    </div>
  );
};

export default ChatInterface;
