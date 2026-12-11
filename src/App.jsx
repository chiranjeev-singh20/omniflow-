import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import {
  FileCheck2,
  UserCog,
  ShieldCheck,
  Eye,
  EyeOff,
  Sparkles,
  Palette,
  X,
  Database,
  RefreshCw,
  Volume2,
  VolumeX,
  CheckCircle2,
  XCircle,
  Upload,
  Camera,
  RotateCcw,
  ShieldAlert,
  Trash2,
  CheckSquare,
  FileSpreadsheet,
  WifiOff,
  CloudUpload
} from 'lucide-react';

// Paste your Supabase URL and Publishable Key here
const DEFAULT_SUPABASE_URL = 'https://lqtujjntgavgadnbgfyj.supabase';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_JNdRj7FV34qyEDkj4FDSqA_aUu-jRgu'

const THEMES = {
  obsidian: {
    name: 'Obsidian Glass',
    bg: 'bg-slate-950',
    surface: 'bg-slate-900/90 backdrop-blur-md',
    surfaceAlt: 'bg-slate-950/80',
    border: 'border-slate-800/90',
    text: 'text-slate-100',
    muted: 'text-slate-400',
    accentBg: 'bg-indigo-600',
    accentHover: 'hover:bg-indigo-500',
    accentText: 'text-indigo-400',
    accentSoft: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300',
  },
  emerald: {
    name: 'Cyber Emerald',
    bg: 'bg-zinc-950',
    surface: 'bg-zinc-900/90 backdrop-blur-md',
    surfaceAlt: 'bg-zinc-950/80',
    border: 'border-zinc-800/90',
    text: 'text-zinc-100',
    muted: 'text-zinc-400',
    accentBg: 'bg-emerald-600',
    accentHover: 'hover:bg-emerald-500',
    accentText: 'text-emerald-400',
    accentSoft: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
  },
  daylight: {
    name: 'Daylight Clean',
    bg: 'bg-slate-100',
    surface: 'bg-white',
    surfaceAlt: 'bg-slate-50',
    border: 'border-slate-200',
    text: 'text-slate-900',
    muted: 'text-slate-500',
    accentBg: 'bg-blue-600',
    accentHover: 'hover:bg-blue-500',
    accentText: 'text-blue-600',
    accentSoft: 'bg-blue-50 border-blue-200 text-blue-700',
  },
};

const FORM_TEMPLATES = {
  farmer: {
    id: 'farmer',
    name: 'Farmer Crop & Subsidy (PM-KISAN)',
    docs: {
      'en-IN': 'Required documents: 12-digit Government ID, Land Passbook / RTC, and Income Certificate.',
      'hi-IN': 'आवश्यक दस्तावेज: 12-अंकीय पहचान पत्र, भूमि पासबुक और आय प्रमाण पत्र।',
      'kn-IN': 'ಅಗತ್ಯ ದಾಖಲೆಗಳು: 12-ಅಂಕಿಯ ಗುರುತಿನ ಚೀಟಿ, ಪಹಣಿ (RTC) ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ.',
    },
    fields: [
      { key: 'fullName', label: 'Farmer Full Name', placeholder: 'e.g., Ramesh Gowda', validate: (v) => v.trim().length >= 3 },
      { key: 'govId', label: '12-Digit Government ID', placeholder: '12-digit ID number', isSensitiveId: true, validate: (v) => /^\d{12}$/.test(v.replace(/\s+/g, '')) },
      { key: 'mobile', label: 'Mobile Number (10 Digits)', placeholder: '10-digit mobile', validate: (v) => /^\d{10}$/.test(v.replace(/\D/g, '').slice(-10)) }, { key: 'villageDistrict', label: 'Village / District', placeholder: 'e.g., Maddur, Mandya', validate: (v) => v.trim().length >= 3 }, { key: 'landSurvey', label: 'Land Survey / Patta No.', placeholder: 'e.g., SY-142/2B', validate: (v) => v.trim().length >= 2 }, { key: 'annualIncome', label: 'Annual Income (₹)', placeholder: 'e.g., 85000', validate: (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0 },
    ],
    samples: {
      partial: { fullName: 'Savitha Devi', govId: '991204', mobile: '9900112233', villageDistrict: 'Kolar District', landSurvey: '', annualIncome: '72000' },
      complete: { fullName: 'Manjunath K', govId: '541288903412', mobile: '9880112233', villageDistrict: 'Nanjangud, Mysuru', landSurvey: 'SY-88/1A', annualIncome: '95000' },
    },
  },
  pension: {
    id: 'pension',
    name: 'Senior / Disability Welfare Pension',
    docs: {
      'en-IN': 'Required documents: 12-digit Government ID, Age / Medical Certificate, and Bank Passbook.',
      'hi-IN': 'आवश्यक दस्तावेज: 12-अंकीय पहचान पत्र, आयु प्रमाण पत्र और बैंक पासबुक।',
      'kn-IN': 'ಅಗತ್ಯ ದಾಖಲೆಗಳು: 12-ಅಂಕಿಯ ಗುರುತಿನ ಚೀಟಿ, ವಯಸ್ಸಿನ ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್.',
    },
    fields: [
      { key: 'fullName', label: 'Beneficiary Full Name', placeholder: 'e.g., Lakshmamma', validate: (v) => v.trim().length >= 3 },
      { key: 'govId', label: '12-Digit Government ID', placeholder: '12-digit ID number', isSensitiveId: true, validate: (v) => /^\d{12}$/.test(v.replace(/\s+/g, '')) },
      { key: 'ageYears', label: 'Age (Years)', placeholder: 'e.g., 68', validate: (v) => /^\d{1,3}$/.test(v.trim()) && Number(v) >= 18 && Number(v) <= 120 }, { key: 'mobile', label: 'Contact / Nominee Mobile', placeholder: '10-digit mobile', validate: (v) => /^\d{10}$/.test(v.replace(/\D/g, '').slice(-10)) },
      { key: 'villageDistrict', label: 'Village / District', placeholder: 'e.g., Hoskote, Bengaluru Rural', validate: (v) => v.trim().length >= 3 },
      { key: 'bankIfsc', label: 'Bank Account / IFSC', placeholder: 'e.g., SBIN0004122', validate: (v) => v.trim().length >= 6 },
    ],
    samples: {
      partial: { fullName: 'Venkatappa', govId: '77120', ageYears: '67', mobile: '9845011223', villageDistrict: 'Tumakuru', bankIfsc: '' },
      complete: { fullName: 'Kamalamma R', govId: '623490128834', ageYears: '71', mobile: '9448123456', villageDistrict: 'Hassan', bankIfsc: 'CNRB0001822' },
    },
  },
  scholarship: {
    id: 'scholarship',
    name: 'Student Scholarship & Income Cert',
    docs: {
      'en-IN': 'Required documents: Student 12-digit ID, Previous Marks Card, and Family Income Certificate.',
      'hi-IN': 'आवश्यक दस्तावेज: छात्र का 12-अंकीय पहचान पत्र, अंक पत्र और परिवार का आय प्रमाण पत्र।',
      'kn-IN': 'ಅಗತ್ಯ ದಾಖಲೆಗಳು: ವಿದ್ಯಾರ್ಥಿಯ 12-ಅಂಕಿಯ ಗುರುತಿನ ಚೀಟಿ, ಅಂಕಪಟ್ಟಿ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ.',
    },
    fields: [
      { key: 'fullName', label: 'Student Full Name', placeholder: 'e.g., Kavya S', validate: (v) => v.trim().length >= 3 },
      { key: 'govId', label: 'Student 12-Digit ID', placeholder: '12-digit ID number', isSensitiveId: true, validate: (v) => /^\d{12}$/.test(v.replace(/\s+/g, '')) },
      { key: 'guardianName', label: 'Parent / Guardian Name', placeholder: 'e.g., Suresh Babu', validate: (v) => v.trim().length >= 3 },
      { key: 'mobile', label: 'Parent Mobile Number', placeholder: '10-digit mobile', validate: (v) => /^\d{10}$/.test(v.replace(/\D/g, '').slice(-10)) }, { key: 'institution', label: 'School / College Name', placeholder: 'e.g., Govt PU College, Mandya', validate: (v) => v.trim().length >= 3 }, { key: 'annualIncome', label: 'Family Annual Income (₹)', placeholder: 'e.g., 60000', validate: (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0 },
    ],
    samples: {
      partial: { fullName: 'Darshan M', govId: '88219033', guardianName: 'Mohan Kumar', mobile: '9740112233', institution: '', annualIncome: '55000' },
      complete: { fullName: 'Ananya P', govId: '412398765432', guardianName: 'Prakash R', mobile: '9611223344', institution: 'Govt First Grade College', annualIncome: '48000' },
    },
  },
};

const PRIVACY_SCRIPTS = {
  'en-IN': {
    label: 'English',
    privacyNotice:
      'Privacy Guarantee: Any document uploaded or photographed is read only in temporary memory to fill your form and is immediately deleted. Only your filled answers and missing fields are saved. Do you accept?',
  },
  'hi-IN': {
    label: 'हिन्दी (Hindi)',
    privacyNotice:
      'गोपनीयता सूचना: अपलोड की गई फ़ाइल या खींची गई फ़ोटो केवल फ़ॉर्म भरने के लिए पढ़ी जाएगी और तुरंत हटा दी जाएगी। केवल भरे गए उत्तर और अधूरे फ़ील्ड सहेजे जाएंगे। क्या आप सहमत हैं?',
  },
  'kn-IN': {
    label: 'ಕನ್ನಡ (Kannada)',
    privacyNotice:
      'ಗೌಪ್ಯತಾ ಖಾತರಿ: ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ದಾಖಲೆ ಅಥವಾ ತೆಗೆದ ಫೋಟೋವನ್ನು ಫಾರ್ಮ್ ತುಂಬಲು ಮಾತ್ರ ಬಳಸಿ ತಕ್ಷಣವೇ ಅಳಿಸಲಾಗುತ್ತದೆ. ಭರ್ತಿ ಮಾಡಿದ ವಿವರಗಳು ಮತ್ತು ಬಾಕಿ ಮಾಹಿತಿಯನ್ನು ಮಾತ್ರ ಉಳಿಸಲಾಗುತ್ತದೆ. ನೀವು ಒಪ್ಪುತ್ತೀರಾ?',
  },
};

export default function App() {
  const [workspaceName, setWorkspaceName] = useState(() => localStorage.getItem('of_name') || 'OMNI FLOW');
  const [reviewerName, setReviewerName] = useState(() => localStorage.getItem('of_op') || 'HITL Reviewer');
  const [themeKey, setThemeKey] = useState(() => localStorage.getItem('of_theme') || 'obsidian');
  const [sbUrl, setSbUrl] = useState(() => localStorage.getItem('of_sb_url') || DEFAULT_SUPABASE_URL);
  const [sbKey, setSbKey] = useState(() => localStorage.getItem('of_sb_key') || DEFAULT_SUPABASE_KEY);
  const [showSettings, setShowSettings] = useState(false);

  const t = THEMES[themeKey] || THEMES.obsidian;

  useEffect(() => {
    localStorage.setItem('of_name', workspaceName);
    localStorage.setItem('of_op', reviewerName);
    localStorage.setItem('of_theme', themeKey);
    localStorage.setItem('of_sb_url', sbUrl);
    localStorage.setItem('of_sb_key', sbKey);
  }, [workspaceName, reviewerName, themeKey, sbUrl, sbKey]);

  const isConfigured = sbUrl.startsWith('https://') && !sbUrl.includes('YOUR-PROJECT-ID') && sbKey.length > 20;
  const supabase = useMemo(() => {
    if (!isConfigured) return null;
    try {
      return createClient(sbUrl.trim(), sbKey.trim());
    } catch {
      return null;
    }
  }, [sbUrl, sbKey, isConfigured]);

  const [dbStatus, setDbStatus] = useState('offline');
  const [activeTab, setActiveTab] = useState('intake'); // 'intake' | 'hitl' | 'privacy'
  const [piiMasked, setPiiMasked] = useState(true);

  // Template, Voice & Consent State
  const [templateKey, setTemplateKey] = useState('farmer');
  const activeTemplate = FORM_TEMPLATES[templateKey];
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [consentStatus, setConsentStatus] = useState('pending'); // 'pending' | 'accepted' | 'declined'

  // Ephemeral Upload / Camera Capture & Form State
  const [captureSource, setCaptureSource] = useState(''); // 'camera' | 'file' | 'sample'
  const [ephemeralFileName, setEphemeralFileName] = useState('');
  const [cameraPreviewUrl, setCameraPreviewUrl] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [formData, setFormData] = useState({});
  const [editingSubmissionId, setEditingSubmissionId] = useState(null);
  const [hasExtracted, setHasExtracted] = useState(false);

  // Saved Submissions, Offline Queue & Audit Logs
  const [submissions, setSubmissions] = useState(() => {
    try {
      return JSON.parse(localStorage.get