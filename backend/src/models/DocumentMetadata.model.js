const mongoose = require('mongoose');

const documentMetadataSchema = new mongoose.Schema({
  fileName: { type: String, required: true },
  fileType: { type: String },
  totalChunks: { type: Number, required: true },
  uploadDate: { type: Date, default: Date.now }
});

module.exports = mongoose.model('DocumentMetadata', documentMetadataSchema);
