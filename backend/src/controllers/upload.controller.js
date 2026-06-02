const { extractText } = require('../utils/fileExtractors');
const { processAndStoreDocument } = require('../services/document.service');
const fs = require('fs');

const uploadFile = async (req, res) => {
  let uploadedPath;

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { path, mimetype, originalname } = req.file;
    uploadedPath = path;
    const domain = 'education';

    // 1. Extract Text
    const text = await extractText(path, mimetype, originalname);

    if (!text || text.trim() === '') {
      return res.status(400).json({
        error: 'Could not extract any text from the file. This PDF appears to be scanned or image-only. Groq text models can answer from extracted text, but they cannot OCR a PDF image by themselves. Upload a text-selectable PDF, DOCX, TXT, CSV, or JSON file.'
      });
    }

    // 2. Process and Store (Chunking & Embeddings)
    const result = await processAndStoreDocument(text, originalname, {
      domain,
      source_id: originalname,
      title: originalname,
    });

    // No MongoDB metadata storage

    res.status(200).json({
      message: 'File processed and stored successfully',
      data: {
        fileName: originalname,
        domain,
        sourceId: result.sourceId,
        totalChunks: result.totalChunks
      }
    });
  } catch (error) {
    console.error('Upload Error:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Internal Server Error' });
  } finally {
    if (uploadedPath && fs.existsSync(uploadedPath)) {
      fs.unlinkSync(uploadedPath);
    }
  }
};

module.exports = {
  uploadFile
};
