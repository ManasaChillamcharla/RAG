const fs = require("fs");
const path = require("path");
const { documents } = require("../src/data/domainKnowledgeBase");

const OUTPUT_DIR = path.join(__dirname, "..", "documents");
const PDF_DIR = path.join(OUTPUT_DIR, "pdfs");

const ensureDir = (dir) => {
  fs.mkdirSync(dir, { recursive: true });
};

const escapePdfText = (value) =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

const wrapText = (text, width = 88) => {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const nextLine = line ? `${line} ${word}` : word;
    if (nextLine.length > width) {
      if (line) {
        lines.push(line);
      }
      line = word;
    } else {
      line = nextLine;
    }
  }

  if (line) {
    lines.push(line);
  }

  return lines;
};

const buildPdf = (document) => {
  const lines = [
    `${document.sourceId} - ${document.title}`,
    `Domain: ${document.domain}`,
    "",
    ...wrapText(document.text),
  ];
  const stream = [
    "BT",
    "/F1 11 Tf",
    "50 760 Td",
    "14 TL",
    ...lines.map((line, index) => `${index === 0 ? "" : "T* " }(${escapePdfText(line)}) Tj`),
    "ET",
  ].join("\n");

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "utf-8")} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "utf-8"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, "utf-8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF\n`;

  return pdf;
};

const buildCombinedMarkdown = () => {
  const grouped = documents.reduce((groups, document) => {
    groups[document.domain] = groups[document.domain] || [];
    groups[document.domain].push(document);
    return groups;
  }, {});

  const lines = [
    "# Backend Domain Knowledge Base",
    "",
    "This file lists the 50 backend source documents used by the domain-specific RAG chatbot.",
    "",
  ];

  for (const [domain, domainDocuments] of Object.entries(grouped)) {
    lines.push(`## ${domain}`);
    lines.push("");
    for (const document of domainDocuments) {
      lines.push(`### ${document.sourceId}: ${document.title}`);
      lines.push("");
      lines.push(document.text);
      lines.push("");
    }
  }

  return `${lines.join("\n")}\n`;
};

ensureDir(OUTPUT_DIR);
ensureDir(PDF_DIR);

fs.writeFileSync(path.join(OUTPUT_DIR, "education-documents.md"), buildCombinedMarkdown(), "utf-8");

for (const document of documents) {
  const domainDir = path.join(PDF_DIR, document.domain);
  ensureDir(domainDir);
  const fileName = `${document.sourceId}-${document.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.pdf`;
  fs.writeFileSync(path.join(domainDir, fileName), buildPdf(document), "binary");
}

console.log(`Exported ${documents.length} PDFs to ${PDF_DIR}`);
console.log(`Exported combined document to ${path.join(OUTPUT_DIR, "education-documents.md")}`);
