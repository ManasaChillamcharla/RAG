const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import Routes
const uploadRoutes = require('./routes/upload.routes');
const chatRoutes = require('./routes/chat.routes');
const searchRoutes = require('./routes/search.routes');
const memoryRoutes = require('./routes/memory.routes');
const evaluationRoutes = require('./routes/evaluation.routes');

// Use Routes
app.use('/api/upload', uploadRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/memory', memoryRoutes);
app.use('/api/evaluation', evaluationRoutes);

app.get('/api', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Backend API is running',
    endpoints: [
      '/api/health',
      '/api/upload',
      '/api/chat',
      '/api/search',
      '/api/memory',
      '/api/evaluation',
    ],
  });
});

// Basic health check route
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Backend is running without MongoDB' });
});

// Start Server
const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

server.on('error', (error) => {
  console.error('Server startup error:', error);
  process.exit(1);
});

module.exports = app;
