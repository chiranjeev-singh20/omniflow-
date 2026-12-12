import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';
import { FORM_TEMPLATES } from '../config/templates.js';
import { preprocessForOcr } from './cvPipeline.js';

pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';

const workerCache = new Map();
let progressCallback = null;

async function getOcrWorker(ocrLang = 'eng') {
  if (!workerCache.has(ocrLang)) {
    const promise = createWorker(ocrLang, 1, {
      workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
      corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.0/tesseract-core.wasm.js',
      workerBlobURL: true,
      logger: (m) => {
        if (progressCallback && typeof m?.progress === 'number') {
          progressCallback({
            stage: `${m.status || 'Processing'} (${ocrLang})`,
            progress: Math.round(m.progress * 100),
          });
        }
      },
    }).catch((err) => {
      workerCache.delete(ocrLang);
      throw err;
    });
    workerCache.set(ocrLang, promise);
  }
  return workerCache.get(ocrLang);
}

function cleanLineValue(val) {
  return (val || '')
    .replace(/^[:=\-\s]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchLabeledLine(text, labelPattern) {
  const regex = new RegExp(`(?:^|\\n)\\s*(?:${labelPattern})\\s*[:=\\-]?\\s*([^\\n]+)`, 'i');
  const match = text.match(regex);
  return match?.[1] ? cleanLineValue(match[1]) : '';
}

function extractAgeFromDob(text) {
  const dobMatch = text.match(/(?:dob|date\s*of\s*birth|birth\s*date)\s*[:=\-]?\s*(\d{2})[\/\-](\d{2})[\/\-](\d{4})/i);
  if (dobMatch) {
    const year = Number(dobMatch[3]);
    const age = new Date().getFullYear() - year;
    if (age >= 1 && age <= 120) return String(age);
  }
  const yobMatch = text.match(/(?:year\s*of\s*birth|yob)\s*[:=\-]?\s*(19\d{2}|20[0-2]\d)/i);
  if (yobMatch) {
    const age = new Date().getFullYear() - Number(yobMatch[1]);
    if (age >= 1 && age <= 120) return String(age);
  }
  return '';
}

export function parseFormFieldsFromText(rawText, templateFieldsOrKey) {
  const text = (rawText || '').replace(/\r\n/g, '\n');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const templateFields = Array.isArray(templateFieldsOrKey)
    ? templateFieldsOrKey
    : FORM_TEMPLATES[templateFieldsOrKey]?.fields || [];

  let govId = '';
  const labeledId = matchLabeledLine(text, 'gov(?:ernment)?\\s*id|aadhaar|aadhar|uid|id\\s*no\\.?|student\\s*id');
  if (labeledId) {
    const digits = labeledId.replace(/\D/g, '');
    if (digits.length >= 12) govId = digits.slice(0, 12);
  }
  if (!govId) {
    const idCandidates = [...text.matchAll(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g)];
    if (idCandidates.length > 0) {
      govId = `${idCandidates[0][1]}${idCandidates[0][2]}${idCandidates[0][3]}`;
    }
  }

  let mobile = '';
  const labeledMobile = matchLabeledLine(text, 'mobile(?:\\s*no\\.?)?|phone(?:\\s*no\\.?)?|contact|nominee\\s*mobile');
  if (labeledMobile) {
    const digits = labeledMobile.replace(/\D/g, '');
    if (digits.length >= 10) mobile = digits.slice(-10);
  }
  if (!mobile) {
    const mobileMatch = text.match(/(?:\+91[\s-]?)?\b([6-9]\d{9})\b/);
    if (mobileMatch) mobile = mobileMatch[1];
  }

  let fullName = matchLabeledLine(
    text,
    'farmer\\s*full\\s*name|beneficiary\\s*full\\s*name|student\\s*full\\s*name|applicant\\s*name|full\\s*name|name'
  );
  if (!fullName) {
    const anchorIdx = lines.findIndex((l) => /\b(?:dob|date\s*of\s*birth|yob|male|female)\b/i.test(l));
    if (anchorIdx > 0) {
      const candidate = lines[anchorIdx - 1].replace(/[^A-Za-z.\s]/g, '').trim();
      if (candidate.length >= 3 && !/government|india|authority|aadhaar/i.test(candidate)) {
        fullName = candidate;
      }
    }
  }

  const villageDistrict = matchLabeledLine(
    text,
    'village\\s*\\/\\s*district|village|district|taluk|address|location'
  );

  let landSurvey = matchLabeledLine(text, 'land\\s*survey(?:\\s*\\/\\s*patta\\s*no\\.?)?|survey\\s*no\\.?|patta\\s*no\\.?|rtc|khata');
  if (!landSurvey) {
    const syMatch = text.match(/\b(SY[-\s\/]?\d+(?:\/[A-Z0-9]+)?)\b/i);
    if (syMatch) landSurvey = syMatch[1].toUpperCase();
  }

  let annualIncome = '';
  const labeledIncome = matchLabeledLine(text, 'family\\s*annual\\s*income|annual\\s*income|income');
  if (labeledIncome) {
    const digits = labeledIncome.replace(/[^\d]/g, '');
    if (digits) annualIncome = digits;
  }
  if (!annualIncome) {
    const rsMatch = text.match(/(?:₹|Rs\.?|INR)\s*([\d,]{3,9})/i);
    if (rsMatch) annualIncome = rsMatch[1].replace(/,/g, '');
  }

  let ageYears = '';
  const labeledAge = matchLabeledLine(text, 'age(?:\\s*\\(years\\))?');
  if (labeledAge) {
    const ageDigits = labeledAge.match(/\d{1,3}/);
    if (ageDigits) ageYears = ageDigits[0];
  }
  if (!ageYears) {
    ageYears = extractAgeFromDob(text);
  }

  let bankIfsc = '';
  const ifscMatch = text.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/);
  if (ifscMatch) {
    bankIfsc = ifscMatch[1];
  } else {
    bankIfsc = matchLabeledLine(text, 'bank\\s*account\\s*\\/\\s*ifsc|ifsc|bank\\s*account|a\\/c');
  }

  let guardianName = matchLabeledLine(text, 'parent\\s*\\/\\s*guardian\\s*name|guardian\\s*name|father\\s*name|mother\\s*name|guardian|parent');
  if (!guardianName) {
    const relMatch = text.match(/\b(?:S\/O|D\/O|W\/O|C\/O)\s*[:\-]?\s*([A-Za-z.\s]{3,40})/i);
    if (relMatch) guardianName = cleanLineValue(relMatch[1]);
  }

  const institution = matchLabeledLine(text, 'school\\s*\\/\\s*college\\s*name|institution|college|school|university');

  const knownExtracted = {
    fullName,
    govId,
    mobile,
    villageDistrict,
    landSurvey,
    annualIncome,
    ageYears,
    bankIfsc,
    guardianName,
    institution,
  };

  const result = {};
  for (const field of templateFields) {
    if (knownExtracted[field.key]) {
      result[field.key] = knownExtracted[field.key];
      continue;
    }
    const dynamicMatch = matchLabeledLine(text, escapeRegExp(field.label));
    if (dynamicMatch) {
      result[field.key] = dynamicMatch;
    }
  }
  return result;
}

export function detectFormFieldsFromText(rawText) {
  const lines = (rawText || '').replace(/\r\n/g, '\n').split('\n');
  const fields = [];
  const seen = new Set();

  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z][A-Za-z0-9\s\/()\-]{2,32})\s*[:=]\s*(.*)$/);
    if (!match) continue;
    const label = match[1].trim();
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const lower = label.toLowerCase();
    fields.push({
      key,
      label,
      isSensitiveId: /aadhaar|uid|gov.*id|passport|ssn/.test(lower),
      type: /mobile|phone|contact/.test(lower)
        ? 'mobile'
        : /income|age|amount|year/.test(lower)
        ? 'number'
        : 'text',
      initialValue: cleanLineValue(match[2]),
    });
  }
  return fields;
}

async function recognizeCanvas(canvas, ocrLang, onProgress) {
  progressCallback = onProgress;
  try {
    const worker = await getOcrWorker(ocrLang);
    const result = await worker.recognize(canvas);
    return {
      text: result?.data?.text || '',
      confidence: Math.round(result?.data?.confidence || 0),
    };
  } finally {
    progressCallback = null;
  }
}

export async function scanImageWithCv(
  source,
  { templateFields, ocrLang = 'eng', rotation = 0, filterMode = 'adaptive', onProgress }
) {
  onProgress?.({ stage: 'Running CV edge detection & filtering', progress: 15 });
  const cvResult = await preprocessForOcr(source, {
    autoCrop: true,
    rotation,
    filterMode,
  });

  onProgress?.({ stage: `Running in-app OCR (${ocrLang})`, progress: 35 });
  const ocr = await recognizeCanvas(cvResult.processedCanvas, ocrLang, onProgress);

  const extractedFields = parseFormFieldsFromText(ocr.text, templateFields);
  return {
    extractedFields,
    rawText: ocr.text.trim(),
    confidence: ocr.confidence,
    previewUrl: cvResult.previewUrl,
    metrics: cvResult.metrics,
    method: `CV (${filterMode}) + OCR`,
    cleanup: cvResult.cleanup,
  };
}

export async function scanPdfDocument(
  file,
  { templateFields, ocrLang = 'eng', rotation = 0, filterMode = 'adaptive', onProgress }
) {
  onProgress?.({ stage: 'Reading PDF in memory', progress: 15 });
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  let combinedText = '';
  const maxPages = Math.min(pdf.numPages, 3);
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(' ');
    combinedText += `${pageText}\n`;
  }

  if (combinedText.replace(/\s+/g, '').length >= 40) {
    onProgress?.({ stage: 'Extracting fields from PDF text', progress: 95 });
    return {
      extractedFields: parseFormFieldsFromText(combinedText, templateFields),
      rawText: combinedText.trim(),
      confidence: 98,
      previewUrl: '',
      metrics: null,
      method: 'PDF Text Layer',
      cleanup: () => {},
    };
  }

  onProgress?.({ stage: 'Scanned PDF detected — rendering for CV + OCR', progress: 25 });
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 });
  const pdfCanvas = document.createElement('canvas');
  pdfCanvas.width = Math.round(viewport.width);
  pdfCanvas.height = Math.round(viewport.height);
  const ctx = pdfCanvas.getContext('2d');
  await page.render({ canvasContext: ctx, viewport }).promise;

  try {
    const scanRes = await scanImageWithCv(pdfCanvas, {
      templateFields,
      ocrLang,
      rotation,
      filterMode,
      onProgress,
    });
    return { ...scanRes, method: 'PDF CV + OCR' };
  } finally {
    pdfCanvas.width = 0;
    pdfCanvas.height = 0;
  }
}

export async function scanStructuredTextFile(file, { templateFields }) {
  const text = await file.text();

  if (file.name.toLowerCase().endsWith('.json')) {
    try {
      const json = JSON.parse(text);
      const extractedFields = {};
      for (const field of templateFields || []) {
        if (json[field.key] !== undefined && json[field.key] !== null) {
          extractedFields[field.key] = String(json[field.key]);
        }
      }
      if (Object.keys(extractedFields).length > 0) {
        return {
          extractedFields,
          rawText: text.trim(),
          confidence: 100,
          previewUrl: '',
          metrics: null,
          method: 'JSON Parse',
          cleanup: () => {},
        };
      }
    } catch {}
  }

  return {
    extractedFields: parseFormFieldsFromText(text, templateFields),
    rawText: text.trim(),
    confidence: 100,
    previewUrl: '',
    metrics: null,
    method: 'Text Parse',
    cleanup: () => {},
  };
}
