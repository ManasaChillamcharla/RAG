import { motion, AnimatePresence } from 'framer-motion';
import { Database, X, FileText } from 'lucide-react';

const getSearchLabel = (searchMode) => {
  if (searchMode === 'hybrid') return 'Hybrid';
  if (searchMode === 'vector') return 'Semantic Vector';
  if (searchMode === 'none') return 'Skipped';
  return 'Vector';
};

const RetrievalDebugPanel = ({ chunks, isOpen, onClose, retrieval }) => {
  const getChunkNumber = (chunk) => Number(chunk.metadata?.chunk_index ?? 0) + 1;
  const getChunkSize = (chunk) => String(chunk.text || '').length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="fixed top-0 right-0 h-full w-full md:w-[450px] glass-panel border-l border-white/10 z-50 flex flex-col shadow-2xl"
        >
          <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/20">
            <div className="flex items-center gap-2 text-primary font-semibold">
              <Database size={20} />
              <span>Retrieval Visualization</span>
            </div>
            <button 
              onClick={onClose}
              className="p-1 rounded-md hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-black/10">
            {retrieval && (
              <div className="bg-card/70 border border-white/5 rounded-xl p-3 text-xs text-muted-foreground space-y-2">
                {retrieval.adaptive && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="uppercase tracking-wider">Adaptive Route</span>
                      <span className="text-primary font-medium">
                        {retrieval.adaptive.enabled ? retrieval.adaptive.route : 'Off'}
                      </span>
                    </div>
                    {retrieval.adaptive.enabled && (
                      <div className="flex items-center justify-between">
                        <span className="uppercase tracking-wider">Retry</span>
                        <span className="text-white/80">{retrieval.adaptive.retried ? 'Yes' : 'No'}</span>
                      </div>
                    )}
                    {retrieval.adaptive.enabled && retrieval.adaptive.corrective && (
                      <div className="flex items-center justify-between">
                        <span className="uppercase tracking-wider">Corrective</span>
                        <span className="text-white/80">
                          {retrieval.adaptive.corrective.triggered ? 'Triggered' : 'Ready'}
                        </span>
                      </div>
                    )}
                  </>
                )}
                <div className="flex items-center justify-between">
                  <span className="uppercase tracking-wider">Search</span>
                  <span className="text-primary font-medium">
                    {getSearchLabel(retrieval.options?.searchMode)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="uppercase tracking-wider">Query Optimization</span>
                  <span className="text-white/80">{retrieval.options?.optimizeQuery ? 'On' : 'Off'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="uppercase tracking-wider">Reranking</span>
                  <span className="text-white/80">{retrieval.options?.rerank ? 'On' : 'Off'}</span>
                </div>
                {retrieval.optimizedQuery && (
                  <p className="pt-2 border-t border-white/5 text-white/80">
                    {retrieval.optimizedQuery}
                  </p>
                )}
                {retrieval.adaptive?.reason && (
                  <p className="pt-2 border-t border-white/5 text-white/70">
                    {retrieval.adaptive.reason}
                  </p>
                )}
                {retrieval.adaptive?.corrective?.triggered && (
                  <div className="pt-2 border-t border-white/5 text-white/70 space-y-1">
                    <p>{retrieval.adaptive.corrective.reason}</p>
                    <p>
                      Score {retrieval.adaptive.corrective.beforeScore?.toFixed?.(3) ?? retrieval.adaptive.corrective.beforeScore}
                      {' -> '}
                      {retrieval.adaptive.corrective.afterScore?.toFixed?.(3) ?? retrieval.adaptive.corrective.afterScore}
                    </p>
                  </div>
                )}
                {retrieval.adaptive?.techniques?.length > 0 && (
                  <div className="pt-2 border-t border-white/5">
                    <p className="uppercase tracking-wider mb-2">Techniques Used</p>
                    <div className="flex flex-wrap gap-1.5">
                      {retrieval.adaptive.techniques.map((technique) => (
                        <span
                          key={technique}
                          className="rounded-md border border-primary/20 bg-primary/10 px-2 py-1 text-[11px] text-primary"
                        >
                          {technique}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {chunks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-70 text-sm">
                <Database size={40} className="mb-3 opacity-50" />
                <p>No chunks retrieved for this query.</p>
              </div>
            ) : (
              chunks.map((chunk, idx) => (
                <motion.div 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: idx * 0.1 }}
                  key={chunk.id} 
                  className="bg-card/80 border border-white/5 rounded-xl overflow-hidden"
                >
                  <div className="p-3 border-b border-white/5 bg-black/30 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-white/80 max-w-[70%]">
                      <FileText size={14} className="text-primary flex-shrink-0" />
                      <span className="truncate">{chunk.metadata.source_file}</span>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground bg-white/5 px-2 py-0.5 rounded-sm">
                      Chunk #{getChunkNumber(chunk)}
                    </span>
                  </div>
                  
                  <div className="p-3">
                    <p className="text-sm text-foreground/90 leading-relaxed mb-3 line-clamp-4">
                      "{chunk.text}"
                    </p>
                    
                    <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-white/5">
                      <div className="flex flex-col">
                        <span className="text-[10px] text-muted-foreground uppercase">Size</span>
                        <span className="text-sm font-semibold text-white/90">{getChunkSize(chunk)} chars</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-muted-foreground uppercase">Vector</span>
                        <span className="text-sm font-semibold text-white/90">{(chunk.vectorScore ?? 0).toFixed(3)}</span>
                      </div>
                      <div className="flex flex-col items-end border-l border-white/10 pl-2">
                        <span className="text-[10px] text-primary font-bold uppercase">Final</span>
                        <span className="text-sm font-bold text-primary">{(chunk.relevanceScore ?? chunk.finalScore ?? 0).toFixed(3)}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default RetrievalDebugPanel;
