import { useCallback, useEffect, useState } from 'react';
import { History as HistoryIcon, Search, Calendar, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';

const MemoryList = () => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      const response = await api.get('/memory');
      setSessions(response.data.sessions);
    } catch (error) {
      console.error('Failed to fetch sessions:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSessions();
  }, [fetchSessions]);

  const loadSession = async (sessionId) => {
    setSelectedSessionId(sessionId);
    setLoadingHistory(true);
    try {
      const response = await api.get(`/memory/${sessionId}`);
      setSessionHistory(response.data.history);
    } catch (error) {
      console.error('Failed to load history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-6 max-w-6xl mx-auto w-full">
      {/* Sessions List */}
      <div className="w-full md:w-80 flex flex-col gap-4">
        <div className="glass-panel rounded-2xl p-4 flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2">
            <HistoryIcon size={18} className="text-primary" />
            Chat Sessions
          </h2>
          <div className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full font-medium">
            {sessions.length}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
          {loading ? (
            <div className="text-center p-8 text-muted-foreground animate-pulse">Loading sessions...</div>
          ) : sessions.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground border border-dashed border-white/10 rounded-xl">
              No chat history found.
            </div>
          ) : (
            sessions.map((session, idx) => (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={session.sessionId}
                onClick={() => loadSession(session.sessionId)}
                className={`p-4 rounded-xl cursor-pointer transition-all border ${
                  selectedSessionId === session.sessionId
                    ? 'bg-primary/10 border-primary/30'
                    : 'glass-panel border-transparent hover:border-white/10 hover:bg-white/5'
                }`}
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium text-sm truncate pr-2">{session.sessionId}</span>
                  <ChevronRight size={16} className={selectedSessionId === session.sessionId ? 'text-primary' : 'text-muted-foreground'} />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar size={12} />
                  {formatDate(session.updatedAt)}
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>

      {/* Session Details */}
      <div className="flex-1 glass-panel rounded-2xl border border-white/5 flex flex-col h-[calc(100vh-12rem)] md:h-auto overflow-hidden">
        {selectedSessionId ? (
          <>
            <div className="p-4 border-b border-white/5 bg-black/20 flex justify-between items-center">
              <h3 className="font-medium text-white/90">Session Detail</h3>
              <span className="text-xs text-muted-foreground font-mono">{selectedSessionId}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {loadingHistory ? (
                <div className="h-full flex items-center justify-center text-primary">Loading messages...</div>
              ) : sessionHistory.length === 0 ? (
                <div className="h-full flex items-center justify-center text-muted-foreground">No messages in this session.</div>
              ) : (
                sessionHistory.map((msg) => (
                  <div key={msg._id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 px-1">
                      {msg.role} • {formatDate(msg.timestamp)}
                    </span>
                    <div className={`px-4 py-3 rounded-2xl max-w-[85%] text-sm ${
                      msg.role === 'user' 
                        ? 'bg-primary/20 text-white border border-primary/20 rounded-tr-sm' 
                        : 'bg-white/5 border border-white/10 text-white/90 rounded-tl-sm'
                    }`}>
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      
                      {msg.role === 'assistant' && msg.retrievedChunks?.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-white/10 text-xs text-muted-foreground">
                          Used {msg.retrievedChunks.length} documents for context.
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-70">
            <Search size={48} className="mb-4 opacity-50" />
            <p>Select a session to view its history</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MemoryList;
