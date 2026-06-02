import UploadZone from '../components/UploadZone';
import { motion } from 'framer-motion';

const Upload = () => {
  return (
    <div className="p-8 h-full flex flex-col">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-bold mb-2">Knowledge Base</h1>
        <p className="text-muted-foreground max-w-2xl">
          Upload education documents only. For evaluation, use at least 50 education documents in the knowledge base.
        </p>
      </motion.div>

      <div className="flex-1 flex flex-col justify-center items-center pb-20">
        <UploadZone />
      </div>
    </div>
  );
};

export default Upload;
