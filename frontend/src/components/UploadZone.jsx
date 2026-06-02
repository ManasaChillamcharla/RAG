import { useState, useRef } from 'react';
import { UploadCloud, File, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../services/api';

const UploadZone = () => {
  const [domain, setDomain] = useState('education');
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('idle'); // idle, uploading, success, error
  const [message, setMessage] = useState('');
  const [metadata, setMetadata] = useState(null);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0]);
      setStatus('idle');
      setMessage('');
      setMetadata(null);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setStatus('idle');
      setMessage('');
      setMetadata(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setStatus('uploading');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('domain', domain);

    try {
      const response = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setStatus('success');
      setMessage('File processed successfully!');
      setMetadata(response.data.data);
    } catch (error) {
      setStatus('error');
      setMessage(error.response?.data?.error || 'Failed to upload and process file.');
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div className="rounded-lg border border-white/10 bg-black/30 p-4">
        <label className="block text-sm font-medium text-white mb-2" htmlFor="domain-select">
          Domain
        </label>
        <select
          id="domain-select"
          value={domain}
          onChange={(event) => setDomain(event.target.value)}
          className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="education">Education</option>
        </select>
      </div>
      <div 
        className={`relative border-2 border-dashed rounded-2xl p-10 transition-all duration-300 flex flex-col items-center justify-center text-center
          ${isDragging 
            ? 'border-primary bg-primary/10' 
            : 'border-white/20 bg-card/40 hover:border-white/40 hover:bg-card/60'
          }
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          onChange={handleFileChange}
          accept=".pdf,.docx,.txt,.csv,.json"
        />
        
        <AnimatePresence mode="wait">
          {!file ? (
            <motion.div 
              key="empty"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col items-center pointer-events-none"
            >
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4 text-primary">
                <UploadCloud size={32} />
              </div>
              <h3 className="text-xl font-semibold mb-2">Drag & Drop your document here</h3>
              <p className="text-muted-foreground text-sm mb-6">Supports PDF, DOCX, TXT, CSV, JSON</p>
              <button className="px-6 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-medium transition-colors pointer-events-auto">
                Browse Files
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="file"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-white">
                <File size={32} />
              </div>
              <h3 className="text-lg font-medium mb-1 truncate max-w-[80%]">{file.name}</h3>
              <p className="text-muted-foreground text-sm mb-6">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              
              {status === 'idle' && (
                <div className="flex gap-3">
                  <button 
                    onClick={() => setFile(null)}
                    className="px-5 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleUpload}
                    className="px-5 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium shadow-lg shadow-primary/25 transition-all"
                  >
                    Upload & Process
                  </button>
                </div>
              )}

              {status === 'uploading' && (
                <div className="flex flex-col items-center text-primary">
                  <Loader2 className="animate-spin mb-3" size={28} />
                  <p className="font-medium">Extracting text & generating embeddings...</p>
                </div>
              )}

              {status === 'success' && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center w-full"
                >
                  <div className="flex items-center gap-2 text-green-400 mb-4">
                    <CheckCircle2 size={20} />
                    <span className="font-medium">{message}</span>
                  </div>
                  
                  {metadata && (
                    <div className="w-full text-left bg-black/40 rounded-lg p-4 border border-white/5">
                      <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Document Data stored in ChromaDB</h4>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-white/70">File Name</span>
                        <span className="font-medium">{metadata.fileName}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-white/70">Domain</span>
                        <span className="font-medium">{metadata.domain}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-white/70">Source ID</span>
                        <span className="font-medium">{metadata.sourceId}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-white/70">Total Chunks generated</span>
                        <span className="font-medium text-primary">{metadata.totalChunks} chunks</span>
                      </div>
                    </div>
                  )}
                  
                  <button 
                    onClick={() => { setFile(null); setStatus('idle'); }}
                    className="mt-6 text-sm text-muted-foreground hover:text-white transition-colors"
                  >
                    Upload another file
                  </button>
                </motion.div>
              )}

              {status === 'error' && (
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-2 text-red-400 mb-4">
                    <AlertCircle size={20} />
                    <span className="font-medium">{message}</span>
                  </div>
                  <button 
                    onClick={() => setStatus('idle')}
                    className="px-5 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white font-medium transition-colors"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default UploadZone;
