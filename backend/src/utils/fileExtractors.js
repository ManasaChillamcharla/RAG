const fs = require('fs');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const csvParser = require('csv-parser');

const cleanExtractedText = (text) =>
  String(text || '')
    .replace(/^```(?:text)?/i, '')
    .replace(/```$/i, '')
    .trim();

const extractTextFromPDF = async (filePath, originalname) => {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);
  const parsedText = cleanExtractedText(data.text);

  if (parsedText) {
    return parsedText;
  }

  console.warn(`pdf-parse found no text in ${originalname}; the PDF likely has scanned pages or image-only content.`);
  return '';
};

const extractTextFromDOCX = async (filePath) => {
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
};

const extractTextFromTXT = (filePath) => {
  return fs.readFileSync(filePath, 'utf-8');
};

const extractTextFromCSV = (filePath) => {
  return new Promise((resolve, reject) => {
    let results = '';
    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('data', (data) => {
        results += Object.values(data).join(' ') + '\n';
      })
      .on('end', () => {
        resolve(results);
      })
      .on('error', (err) => reject(err));
  });
};

const extractTextFromJSON = (filePath) => {
  const data = fs.readFileSync(filePath, 'utf-8');
  try {
    const parsed = JSON.parse(data);
    return JSON.stringify(parsed, null, 2); // Simple stringification for text chunking
  } catch (err) {
    throw new Error('Invalid JSON file');
  }
};

const extractText = async (filePath, mimetype, originalname) => {
  const ext = originalname.split('.').pop().toLowerCase();
  
  if (mimetype === 'application/pdf' || ext === 'pdf') {
    return await extractTextFromPDF(filePath, originalname);
  } else if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === 'docx') {
    return await extractTextFromDOCX(filePath);
  } else if (mimetype === 'text/plain' || ext === 'txt') {
    return extractTextFromTXT(filePath);
  } else if (mimetype === 'text/csv' || ext === 'csv') {
    return await extractTextFromCSV(filePath);
  } else if (mimetype === 'application/json' || ext === 'json') {
    return extractTextFromJSON(filePath);
  }
  
  throw new Error(`Unsupported file type: ${mimetype}`);
};

module.exports = {
  extractText
};
