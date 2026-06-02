import MemoryList from '../components/MemoryList';
import { motion } from 'framer-motion';

const History = () => {
  return (
    <div className="p-4 md:p-8 h-full flex flex-col">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-bold mb-2">Memory History</h1>
        <p className="text-muted-foreground max-w-2xl">
          Review past conversations. The naive RAG assistant uses MongoDB to store chat history, ensuring contextual memory across your active sessions.
        </p>
      </motion.div>

      <div className="flex-1 overflow-hidden">
        <MemoryList />
      </div>
    </div>
  );
};

export default History;
