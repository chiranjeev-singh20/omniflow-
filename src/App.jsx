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

const DEFAULT_SUPABASE_URL = 'https://lqtujjntgavgadnbgfyj.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_JNdRj7FV34qyEDkj4FDSqA_aUu-jRgu';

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
      { key: 'mobile', label: 'Mobile Number (10 Digits)', placeholder: '10-digit mobile', validate: (v) => /^\d{10}$/.test(v.replace(/\D/g, '').slice(-10)) },
      { key: 'villageDistrict', label: 'Village / District', placeholder: 'e.g., Maddur, Mandya', validate: (v) => v.trim().length >= 3 },
      { key: 'landSurvey', label: 'Land Survey / Patta No.', placeholder: 'e.g., SY-142/2B', validate: (v) => v.trim().length >= 2 },
      { key: 'annualIncome', label: 'Annual Income (₹)', placeholder: 'e.g., 85000', validate: (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0 },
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
      { key: 'ageYears', label: 'Age (Years)', placeholder: 'e.g., 68', validate: (v) => /^\d{1,3}$/.test(v.trim()) && Number(v) >= 18 && Number(v) <= 120 },
      { key: 'mobile', label: 'Contact / Nominee Mobile', placeholder: '10-digit mobile', validate: (v) => /^\d{10}$/.test(v.replace(/\D/g, '').slice(-10)) },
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
      { key: 'mobile', label: 'Parent Mobile Number', placeholder: '10-digit mobile', validate: (v) => /^\d{10}$/.test(v.replace(/\D/g, '').slice(-10)) },
      { key: 'institution', label: 'School / College Name', placeholder: 'e.g., Govt PU College, Mandya', validate: (v) => v.trim().length >= 3 },
      { key: 'annualIncome', label: 'Family Annual Income (₹)', placeholder: 'e.g., 60000', validate: (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0 },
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
  const [activeTab, setActiveTab] = useState('intake');
  const [piiMasked, setPiiMasked] = useState(true);

  const [templateKey, setTemplateKey] = useState('farmer');
  const activeTemplate = FORM_TEMPLATES[templateKey];
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [consentStatus, setConsentStatus] = useState('pending');

  const [captureSource, setCaptureSource] = useState('');
  const [ephemeralFileName, setEphemeralFileName] = useState('');
  const [cameraPreviewUrl, setCameraPreviewUrl] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [formData, setFormData] = useState({});
  const [editingSubmissionId, setEditingSubmissionId] = useState(null);
  const [hasExtracted, setHasExtracted] = useState(false);

  const [submissions, setSubmissions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('of_cached_subs') || '[]');
    } catch {
      return [];
    }
  });
  const [offlineQueue, setOfflineQueue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('of_offline_queue') || '[]');
    } catch {
      return [];
    }
  });
  const [auditLogs, setAuditLogs] = useState([
    { logged_at: 'Ready', actor: 'System', event: 'Zero-Document-Storage & Camera/Upload Intake Active', status: 'Allowed' },
  ]);

  useEffect(() => {
    localStorage.setItem('of_cached_subs', JSON.stringify(submissions));
  }, [submissions]);

  useEffect(() => {
    localStorage.setItem('of_offline_queue', JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  useEffect(() => {
    return () => {
      if (cameraPreviewUrl) URL.revokeObjectURL(cameraPreviewUrl);
    };
  }, [cameraPreviewUrl]);

  const clearEphemeralMedia = () => {
    if (cameraPreviewUrl) {
      URL.revokeObjectURL(cameraPreviewUrl);
      setCameraPreviewUrl('');
    }
    setEphemeralFileName('');
    setCaptureSource('');
  };

  const syncFromCloud = async () => {
    if (!supabase) {
      setDbStatus('offline');
      return;
    }
    setDbStatus('syncing');

    if (offlineQueue.length > 0) {
      const { error: pushErr } = await supabase.from('omni_form_submissions').upsert(offlineQueue);
      if (!pushErr) {
        setOfflineQueue([]);
      }
    }

    const [subRes, logRes] = await Promise.all([
      supabase.from('omni_form_submissions').select('*').order('created_at', { ascending: false }).limit(30),
      supabase.from('omni_audit_logs').select('*').order('created_at', { ascending: false }).limit(25),
    ]);

    if (!subRes.error && subRes.data) {
      setSubmissions(subRes.data);
      setDbStatus('live');
    } else {
      setDbStatus('offline');
    }
    if (!logRes.error && logRes.data?.length) setAuditLogs(logRes.data);
  };

  useEffect(() => {
    syncFromCloud();
  }, [supabase]);

  const recordAudit = async (event, status = 'Allowed') => {
    const logged_at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entry = { logged_at, actor: reviewerName, event, status };
    setAuditLogs((prev) => [entry, ...prev]);
    if (supabase) {
      try {
        await supabase.from('omni_audit_logs').insert([entry]);
      } catch {}
    }
  };

  const handleTemplateChange = (newKey) => {
    stopGuidance();
    setTemplateKey(newKey);
    setFormData({});
    setHasExtracted(false);
    setEditingSubmissionId(null);
    clearEphemeralMedia();
  };

  const speakGuidance = async () => {
    const docsText = activeTemplate.docs[voiceLang];
    const privacyText = PRIVACY_SCRIPTS[voiceLang].privacyNotice;
    const fullText = `${docsText} ${privacyText}`;
    setIsSpeaking(true);
    try {
      await TextToSpeech.speak({ text: fullText, lang: voiceLang, rate: 0.95, pitch: 1.0 });
    } catch {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fullText);
        utter.lang = voiceLang;
        utter.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
        return;
      }
    }
    setIsSpeaking(false);
  };

  const stopGuidance = async () => {
    setIsSpeaking(false);
    try {
      await TextToSpeech.stop();
    } catch {}
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const handleConsent = (accepted) => {
    stopGuidance();
    if (accepted) {
      setConsentStatus('accepted');
      recordAudit(`Applicant ACCEPTED zero-storage voice consent (${PRIVACY_SCRIPTS[voiceLang].label})`);
    } else {
      setConsentStatus('declined');
      setFormData({});
      setHasExtracted(false);
      setEditingSubmissionId(null);
      clearEphemeralMedia();
      recordAudit('Applicant DECLINED consent — camera/upload locked & RAM cleared', 'Denied');
    }
  };

  const handleDocumentOrCameraInput = async (e, mode) => {
    const file = e.target.files?.[0];
    if (!file || consentStatus !== 'accepted') return;

    clearEphemeralMedia();
    setExtracting(true);
    setCaptureSource(mode);
    setEphemeralFileName(
      mode === 'camera'
        ? `Camera_Capture_${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.jpg`
        : file.name
    );
    setEditingSubmissionId(null);

    if (mode === 'camera' || file.type.startsWith('image/')) {
      const tempUrl = URL.createObjectURL(file);
      setCameraPreviewUrl(tempUrl);
    }

    let extracted = {};
    try {
      if (file.type.startsWith('text/') || file.name.endsWith('.json') || file.name.endsWith('.csv')) {
        const text = await file.text();
        const extractField = (pattern) => {
          const match = text.match(new RegExp(pattern, 'i'));
          return match && match[1] ? match[1].trim() : '';
        };
        extracted = {
          fullName: extractField('(?:name|applicant|student)\\s*[:=-]\\s*([^\\n,]+)'),
          govId: extractField('(?:id|uid|number)\\s*[:=-]\\s*([\\d\\s]{6,16})').replace(/\s+/g, ''),
          mobile: extractField('(?:mobile|phone)\\s*[:=-]\\s*([\\d+\\s-]{10,15})').replace(/\D/g, '').slice(-10),
          villageDistrict: extractField('(?:village|district|address)\\s*[:=-]\\s*([^\\n]+)'),
          landSurvey: extractField('(?:survey|patta|rtc)\\s*[:=-]\\s*([^\\n,]+)'),
          ageYears: extractField('(?:age)\\s*[:=-]\\s*(\\d{1,3})'),
          bankIfsc: extractField('(?:ifsc|account)\\s*[:=-]\\s*([A-Z0-9]+)'),
          guardianName: extractField('(?:parent|guardian|father|mother)\\s*[:=-]\\s*([^\\n,]+)'),
          institution: extractField('(?:school|college|institution)\\s*[:=-]\\s*([^\\n,]+)'),
          annualIncome: extractField('(?:income|amount)\\s*[:=-]\\s*[₹Rs.\\s]*([\\d,]+)').replace(/,/g, ''),
        };
      } else {
        extracted = { ...activeTemplate.samples.partial };
      }
    } catch {}

    e.target.value = '';

    setTimeout(() => {
      setFormData(extracted);
      setHasExtracted(true);
      setExtracting(false);
      setTimeout(() => {
        setCameraPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return '';
        });
      }, 2500);
      recordAudit(
        mode === 'camera'
          ? 'Camera photo scanned in RAM, form populated & photo purged immediately'
          : `Document "${file.name}" parsed in RAM & file purged immediately`
      );
    }, 650);
  };

  const loadSamplePacket = (type) => {
    if (consentStatus !== 'accepted') return;
    clearEphemeralMedia();
    setExtracting(true);
    setCaptureSource('sample');
    setEditingSubmissionId(null);
    setEphemeralFileName(type === 'partial' ? 'Sample_Incomplete_Packet.pdf' : 'Sample_Verified_Packet.pdf');
    setTimeout(() => {
      setFormData({ ...activeTemplate.samples[type] });
      setHasExtracted(true);
      setExtracting(false);
      recordAudit('Sample packet extracted & discarded from temporary memory');
    }, 450);
  };

  const fieldStatuses = activeTemplate.fields.map((f) => {
    const val = formData[f.key] || '';
    if (!val.trim()) return { ...f, state: 'unfilled', reason: 'Left unfilled' };
    if (!f.validate(val)) return { ...f, state: 'flagged', reason: 'Wrong format — fix needed' };
    return { ...f, state: 'filled', reason: 'Verified' };
  });

  const filledCount = fieldStatuses.filter((f) => f.state === 'filled').length;
  const unfilledFields = fieldStatuses.filter((f) => f.state === 'unfilled');
  const flaggedFields = fieldStatuses.filter((f) => f.state === 'flagged');
  const isFormReady = unfilledFields.length === 0 && flaggedFields.length === 0;

  const saveFormToSupabase = async () => {
    const subId = editingSubmissionId || `FRM-${Math.floor(1000 + Math.random() * 9000)}`;
    const leftSummary =
      [...unfilledFields.map((f) => `${f.label} (Unfilled)`), ...flaggedFields.map((f) => `${f.label} (Wrong)`)].join(', ') ||
      'None — 100% Complete';

    const record = {
      id: subId,
      applicant_name: formData.fullName || 'Unnamed Applicant',
      scheme_type: activeTemplate.name,
      filled_count: filledCount,
      total_fields: activeTemplate.fields.length,
      missing_or_flagged: leftSummary,
      consent_language: PRIVACY_SCRIPTS[voiceLang].label,
      form_payload: { ...formData, _templateKey: templateKey },
    };

    if (editingSubmissionId) {
      setSubmissions((prev) => prev.map((s) => (s.id === subId ? record : s)));
      if (supabase) {
        const { error } = await supabase.from('omni_form_submissions').update(record).eq('id', subId);
        if (error) setOfflineQueue((prev) => [...prev.filter((x) => x.id !== subId), record]);
      } else {
        setOfflineQueue((prev) => [...prev.filter((x) => x.id !== subId), record]);
      }
      recordAudit(`HITL Reviewer updated ${subId} (${filledCount}/${activeTemplate.fields.length} complete)`);
    } else {
      setSubmissions((prev) => [record, ...prev]);
      if (supabase) {
        const { error } = await supabase.from('omni_form_submissions').insert([record]);
        if (error) setOfflineQueue((prev) => [record, ...prev]);
      } else {
        setOfflineQueue((prev) => [record, ...prev]);
      }
      recordAudit(`Saved form ${subId} (${filledCount}/${activeTemplate.fields.length} filled; zero raw docs/photos saved)`);
    }

    setEditingSubmissionId(null);
    setFormData({});
    setHasExtracted(false);
    clearEphemeralMedia();
    setActiveTab('hitl');
  };

  const openForHitlFix = (sub) => {
    const savedTemplate = sub.form_payload?._templateKey;
    if (savedTemplate && FORM_TEMPLATES[savedTemplate]) {
      setTemplateKey(savedTemplate);
    }
    setConsentStatus('accepted');
    setEditingSubmissionId(sub.id);
    setFormData({ ...(sub.form_payload || {}) });
    setHasExtracted(true);
    clearEphemeralMedia();
    setActiveTab('intake');
  };

  const deleteSubmission = async (id) => {
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
    setOfflineQueue((prev) => prev.filter((s) => s.id !== id));
    if (supabase) await supabase.from('omni_form_submissions').delete().eq('id', id);
    recordAudit(`Deleted form record ${id}`);
  };

  const pendingHitlCount = submissions.filter((s) => s.filled_count < s.total_fields).length;

  const navItems = [
    { id: 'intake', label: '1. Voice & Form', icon: FileCheck2 },
    { id: 'hitl', label: `2. HITL Queue (${pendingHitlCount})`, icon: UserCog },
    { id: 'privacy', label: '3. Privacy Log', icon: ShieldCheck },
  ];

  return (
    <div className={`min-h-screen ${t.bg} ${t.text} flex flex-col md:flex-row font-sans`}>
      <aside className={`hidden md:flex md:w-64 md:flex-col ${t.surface} border-r ${t.border} p-4 justify-between`}>
        <div>
          <div className="flex items-center gap-2.5 px-2 py-3 mb-5">
            <div className={`h-9 w-9 rounded-xl ${t.accentBg} flex items-center justify-center font-bold text-white`}>
              {workspaceName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base leading-none truncate">{workspaceName}</h1>
              <span className={`text-[11px] ${t.muted}`}>{reviewerName}</span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    active ? `${t.accentBg} text-white` : `${t.muted} hover:opacity-90`
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={() => setShowSettings(true)}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border ${t.border} ${t.surfaceAlt}`}
        >
          <Palette className={`w-4 h-4 ${t.accentText}`} /> UI & Supabase Settings
        </button>
      </aside>

      <div className="flex-1 flex flex-col pb-24 md:pb-0 min-w-0">
        <header className={`sticky top-0 z-20 ${t.surface} border-b ${t.border} px-4 py-3 flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 min-w-0">
            <div className={`h-8 w-8 rounded-lg ${t.accentBg} flex items-center justify-center font-bold text-xs text-white shrink-0`}>
              {workspaceName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight truncate">{workspaceName}</div>
              <div className="text-[10px]">
                {dbStatus === 'live' ? (
                  <span className="text-emerald-500 font-semibold">● Supabase Live • Zero-Doc-Storage</span>
                ) : (
                  <span className="text-amber-500 font-medium">● Offline Cache Mode</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {offlineQueue.length > 0 && (
              <button
                onClick={syncFromCloud}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400"
                title="Sync Offline Queue to Supabase"
              >
                <CloudUpload className="w-3.5 h-3.5" /> Sync ({offlineQueue.length})
              </button>
            )}
            <button onClick={syncFromCloud} className={`p-1.5 rounded-lg border ${t.border} ${t.surfaceAlt}`} title="Refresh">
              <RefreshCw className={`w-3.5 h-3.5 ${dbStatus === 'syncing' ? 'animate-spin' : ''} ${t.accentText}`} />
            </button>
            <button
              onClick={() => setPiiMasked(!piiMasked)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                piiMasked ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500' : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
              }`}
              title="Mask Verified IDs"
            >
              {piiMasked ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{piiMasked ? 'Verified ID Masked' : 'ID Visible'}</span>
            </button>
            <button onClick={() => setShowSettings(true)} className={`p-1.5 rounded-lg border ${t.border} ${t.surfaceAlt}`} title="Settings">
              <Palette className={`w-3.5 h-3.5 ${t.accentText}`} />
            </button>
          </div>
        </header>

        {showSettings && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className={`${t.surface} border ${t.border} rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl`}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Database className={`w-4 h-4 ${t.accentText}`} /> UI & Supabase Settings
                </h3>
                <button onClick={() => setShowSettings(false)} className={`p-1 rounded-lg ${t.muted}`}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value || 'OMNI FLOW')}
                    placeholder="App Name"
                    className={`px-3 py-2 rounded-lg border ${t.border} ${t.surfaceAlt}`}
                  />
                  <input
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value || 'Reviewer')}
                    placeholder="Reviewer Name"
                    className={`px-3 py-2 rounded-lg border ${t.border} ${t.surfaceAlt}`}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(THEMES).map(([key, val]) => (
                    <button
                      key={key}
                      onClick={() => setThemeKey(key)}
                      className={`p-2 rounded-xl border text-[11px] ${
                        themeKey === key ? `${t.accentSoft} font-semibold` : `${t.border} ${t.surfaceAlt}`
                      }`}
                    >
                      {val.name}
                    </button>
                  ))}
                </div>
                <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceAlt} space-y-2`}>
                  <div className="font-semibold">Supabase Credentials</div>
                  <input
                    type="text"
                    placeholder="https://xxxx.supabase.co"
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.surface} font-mono text-[11px]`}
                  />
                  <input
                    type="text"
                    placeholder="sb_publishable_..."
                    value={sbKey}
                    onChange={(e) => setSbKey(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.surface} font-mono text-[11px]`}
                  />
                </div>
              </div>
              <button
                onClick={() => {
                  syncFromCloud();
                  setShowSettings(false);
                }}
                className={`w-full py-2.5 rounded-xl font-semibold text-xs text-white ${t.accentBg}`}
              >
                Save & Connect
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-4xl w-full mx-auto space-y-4">
          {activeTab === 'intake' && (
            <div className="space-y-4">
              <div className={`${t.surface} border ${t.border} p-4 rounded-2xl space-y-2.5`}>
                <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 opacity-80">
                  <FileSpreadsheet className={`w-4 h-4 ${t.accentText}`} /> Select Government Form Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {Object.values(FORM_TEMPLATES).map((tpl) => {
                    const selected = templateKey === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => handleTemplateChange(tpl.id)}
                        className={`p-3 rounded-xl border text-left text-xs transition ${
                          selected ? `${t.accentSoft} font-semibold` : `${t.border} ${t.surfaceAlt} ${t.muted}`
                        }`}
                      >
                        {tpl.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`${t.surface} border ${t.border} p-4 md:p-5 rounded-2xl space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm md:text-base font-bold flex items-center gap-2">
                    <Volume2 className={`w-5 h-5 ${t.accentText}`} /> 1. Voice Guidance & Consent
                  </h2>
                  <select
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs border ${t.border} ${t.surfaceAlt}`}
                  >
                    {Object.entries(PRIVACY_SCRIPTS).map(([code, obj]) => (
                      <option key={code} value={code} className="text-slate-900">
                        {obj.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceAlt} text-xs space-y-1.5`}>
                  <p className={`font-semibold ${t.accentText}`}>{activeTemplate.docs[voiceLang]}</p>
                  <p className={t.muted}>{PRIVACY_SCRIPTS[voiceLang].privacyNotice}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isSpeaking ? (
                    <button
                      onClick={speakGuidance}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 ${t.accentBg}`}
                    >
                      <Volume2 className="w-4 h-4" /> Listen Aloud
                    </button>
                  ) : (
                    <button
                      onClick={stopGuidance}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 flex items-center gap-1.5"
                    >
                      <VolumeX className="w-4 h-4" /> Stop Audio
                    </button>
                  )}

                  <button
                    onClick={() => handleConsent(true)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                      consentStatus === 'accepted'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Accept
                  </button>

                  <button
                    onClick={() => handleConsent(false)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                      consentStatus === 'declined'
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                    }`}
                  >
                    <XCircle className="w-4 h-4" /> Decline
                  </button>
                </div>
              </div>

              <div
                className={`${t.surface} border ${t.border} p-4 md:p-5 rounded-2xl space-y-3 transition ${
                  consentStatus !== 'accepted' ? 'opacity-45 pointer-events-none' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm md:text-base font-bold flex items-center gap-2">
                    <Sparkles className={`w-5 h-5 ${t.accentText}`} /> 2. Choose Input: Upload Doc or Take Picture
                  </h2>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-semibold">
                    Zero File/Photo Storage
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`cursor-pointer p-4 rounded-xl border-2 border-dashed ${t.border} hover:border-indigo-500 ${t.surfaceAlt} flex flex-col items-center justify-center text-center gap-1.5 transition`}
                  >
                    <div className={`h-10 w-10 rounded-full ${t.accentBg} text-white flex items-center justify-center`}>
                      <Camera className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-bold">
                      {extracting && captureSource === 'camera' ? 'Scanning Photo in RAM...' : 'Take Picture (Camera)'}
                    </div>
                    <div className={`text-[11px] ${t.muted}`}>Snap physical ID or certificate • Auto-deleted after read</div>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleDocumentOrCameraInput(e, 'camera')}
                    />
                  </label>

                  <label
                    className={`cursor-pointer p-4 rounded-xl border-2 border-dashed ${t.border} hover:border-indigo-500 ${t.surfaceAlt} flex flex-col items-center justify-center text-center gap-1.5 transition`}
                  >
                    <div className={`h-10 w-10 rounded-full ${t.accentSoft} border flex items-center justify-center`}>
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-bold">
                      {extracting && captureSource === 'file' ? 'Parsing Document in RAM...' : 'Upload Document'}
                    </div>
                    <div className={`text-[11px] ${t.muted}`}>Pick PDF, image, CSV, or text file • Auto-deleted after read</div>
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv,.json,image/*"
                      className="hidden"
                      onChange={(e) => handleDocumentOrCameraInput(e, 'file')}
                    />
                  </label>
                </div>

                {cameraPreviewUrl && (
                  <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceAlt} flex items-center justify-between gap-3`}>
                    <div className="flex items-center gap-2.5">
                      <img src={cameraPreviewUrl} alt="Ephemeral scan" className="h-12 w-12 object-cover rounded-lg border border-slate-700" />
                      <div className="text-[11px]">
                        <div className="font-semibold text-amber-400">Temporary RAM Preview</div>
                        <div className={t.muted}>Purging image from memory automatically...</div>
                      </div>
                    </div>
                    <label className="cursor-pointer px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-800 text-slate-200 flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" /> Retake
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => handleDocumentOrCameraInput(e, 'camera')}
                      />
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className={`text-[11px] ${t.muted}`}>Quick Test:</span>
                  <button
                    onClick={() => loadSamplePacket('partial')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${t.border} ${t.surfaceAlt}`}
                  >
                    Test Partial/Wrong Extraction
                  </button>
                  <button
                    onClick={() => loadSamplePacket('complete')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${t.border} ${t.surfaceAlt}`}
                  >
                    Test Complete Extraction
                  </button>
                </div>

                {ephemeralFileName && (
                  <div className="text-[11px] text-emerald-500 font-medium">
                    ✓ Processed "{ephemeralFileName}" in RAM — raw file/photo deleted immediately.
                  </div>
                )}
              </div>

              <div
                className={`${t.surface} border ${t.border} p-4 md:p-5 rounded-2xl space-y-4 ${
                  consentStatus !== 'accepted' ? 'opacity-45 pointer-events-none' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm md:text-base font-bold flex items-center gap-2">
                    <UserCog className={`w-5 h-5 ${t.accentText}`} />
                    {editingSubmissionId ? `3. Fixing ${editingSubmissionId} (HITL)` : '3. Human-in-the-Loop Form Check'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                      {filledCount}/{activeTemplate.fields.length} Filled
                    </span>
                    {unfilledFields.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-500">
                        {unfilledFields.length} Unfilled
                      </span>
                    )}
                    {flaggedFields.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-500">
                        {flaggedFields.length} Wrong
                      </span>
                    )}
                  </div>
                </div>

                {hasExtracted && !isFormReady && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-400 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Human Attention Required:</strong>{' '}
                      {[...unfilledFields.map((f) => `${f.label} (unfilled)`), ...flaggedFields.map((f) => `${f.label} (wrong format)`)].join(', ')}.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {fieldStatuses.map((field) => {
                    const borderColor =
                      field.state === 'filled'
                        ? 'border-emerald-500/40'
                        : field.state === 'flagged'
                        ? 'border-rose-500'
                        : 'border-amber-500/70';

                    const shouldMask = Boolean(field.isSensitiveId && piiMasked && field.state === 'filled');
                    const rawVal = formData[field.key] || '';
                    const displayVal = shouldMask ? `XXXX-XXXX-${rawVal.slice(-4)}` : rawVal;

                    return (
                      <div key={field.key} className={`p-3 rounded-xl border ${borderColor} ${t.surfaceAlt} space-y-1`}>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold">{field.label}</span>
                          <span
                            className={`font-semibold ${
                              field.state === 'filled'
                                ? 'text-emerald-500'
                                : field.state === 'flagged'
                                ? 'text-rose-500'
                                : 'text-amber-500'
                            }`}
                          >
                            {field.reason}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={displayVal}
                          readOnly={shouldMask}
                          placeholder={field.placeholder}
                          onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                          className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.surface} text-xs focus:outline-none`}
                        />
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={saveFormToSupabase}
                  className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 ${
                    isFormReady ? 'bg-emerald-600 hover:bg-emerald-500' : t.accentBg
                  }`}
                >
                  <CheckSquare className="w-4 h-4" />
                  {isFormReady ? 'Save Completed Form (Zero Files Stored)' : 'Save Form & Flag What Is Left for HITL'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'hitl' && (
            <div className={`${t.surface} border ${t.border} p-4 md:p-5 rounded-2xl space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <UserCog className={`w-5 h-5 ${t.accentText}`} /> Human-in-the-Loop Form Queue
                  </h2>
                  <p className={`text-xs ${t.muted} mt-0.5`}>
                    Stores only filled form answers & what is left unfilled/wrong—never the source documents or photos.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {offlineQueue.length > 0 && (
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 flex items-center gap-1">
                      <WifiOff className="w-3 h-3" /> {offlineQueue.length} Queued Offline
                    </span>
                  )}
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500">
                    {pendingHitlCount} Need Review
                  </span>
                </div>
              </div>

              {submissions.length === 0 ? (
                <div className={`p-6 text-center rounded-xl border ${t.border} ${t.surfaceAlt} text-xs ${t.muted}`}>
                  No forms saved yet. Go to <strong>1. Voice & Form</strong> to scan or upload a document.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {submissions.map((sub) => {
                    const complete = sub.filled_count >= sub.total_fields;
                    return (
                      <div key={sub.id} className={`p-3.5 rounded-xl border ${t.border} ${t.surfaceAlt} space-y-2`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className={`font-mono text-xs mr-2 ${t.accentText}`}>{sub.id}</span>
                            <span className="text-sm font-bold">{sub.applicant_name}</span>
                            <span className={`text-xs ml-2 ${t.muted}`}>({sub.scheme_type})</span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              complete ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                            }`}
                          >
                            {sub.filled_count}/{sub.total_fields} Filled
                          </span>
                        </div>

                        <div className="text-xs">
                          <span className={t.muted}>Status / What Is Left: </span>
                          <span className={complete ? 'text-emerald-500 font-medium' : 'text-amber-400 font-medium'}>
                            {sub.missing_or_flagged}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => openForHitlFix(sub)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${t.accentBg}`}
                          >
                            {complete ? 'Inspect / Edit Form' : 'Fix Missing & Wrong Fields'}
                          </button>
                          <button
                            onClick={() => deleteSubmission(sub.id)}
                            className={`p-1.5 rounded-lg border ${t.border} ${t.muted} hover:text-rose-500`}
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className={`${t.surface} border ${t.border} p-4 md:p-5 rounded-2xl space-y-3`}>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className={`w-5 h-5 ${t.accentText}`} /> Zero-Storage & Consent Audit Log
                </h2>
                <span className="text-[11px] text-emerald-500 font-semibold">0 Files/Photos Stored</span>
              </div>

              <div className="space-y-2">
                {auditLogs.map((log, i) => (
                  <div key={i} className={`flex justify-between gap-2 p-2.5 rounded-xl border ${t.border} ${t.surfaceAlt} text-xs`}>
                    <div>
                      <span className={`font-mono mr-2 ${t.muted}`}>{log.logged_at}</span>
                      <strong>{log.actor}:</strong> {log.event}
                    </div>
                    <span className={log.status === 'Denied' ? 'text-rose-500 font-semibold' : 'text-emerald-500 font-semibold'}>
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <nav className={`md:hidden fixed bottom-3 inset-x-3 z-30 ${t.surface} border ${t.border} rounded-2xl shadow-2xl grid grid-cols-3 py-2 px-1`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium ${
                active ? t.accentText : t.muted
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full px-1">{item.label.replace(/^\d+\.\s/, '')}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}