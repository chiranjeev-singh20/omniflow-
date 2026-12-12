import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { createClient } from '@supabase/supabase-js';
import {
  FileCheck2,
  UserCog,
  ShieldCheck,
  Eye,
  EyeOff,
  Database,
  RefreshCw,
  Volume2,
  VolumeX,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  CloudUpload,
  X,
  Plus,
  Trash2,
  Printer,
} from 'lucide-react';
import { FORM_TEMPLATES, PRIVACY_SCRIPTS, hydrateCustomTemplate } from './config/templates.js';
import CvDocScanner from './components/CvDocScanner.js';
import FormReviewPanel from './components/FormReviewPanel.js';
import HitlQueue from './components/HitlQueue.js';
import PrivacyLog from './components/PrivacyLog.js';
import CustomFormModal from './components/CustomFormModal.js';

const html = htm.bind(React.createElement);

const DEFAULT_SUPABASE_URL = 'https://lqtujjntgavgadnbgfyj.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_JNdRj7FV34qyEDkj4FDSqA_aUu-jRgu';

export default function App() {
  const [sbUrl, setSbUrl] = useState(() => localStorage.getItem('of_sb_url') || DEFAULT_SUPABASE_URL);
  const [sbKey, setSbKey] = useState(() => localStorage.getItem('of_sb_key') || DEFAULT_SUPABASE_KEY);
  const [showDbSettings, setShowDbSettings] = useState(false);

  const [customTemplatesRaw, setCustomTemplatesRaw] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('of_custom_templates') || '[]');
    } catch {
      return [];
    }
  });
  const [customModalInitFields, setCustomModalInitFields] = useState(null);
  const [showCustomModal, setShowCustomModal] = useState(false);

  useEffect(() => {
    localStorage.setItem('of_sb_url', sbUrl);
    localStorage.setItem('of_sb_key', sbKey);
  }, [sbUrl, sbKey]);

  useEffect(() => {
    localStorage.setItem('of_custom_templates', JSON.stringify(customTemplatesRaw));
  }, [customTemplatesRaw]);

  const allTemplates = useMemo(() => {
    const map = { ...FORM_TEMPLATES };
    for (const raw of customTemplatesRaw) {
      map[raw.id] = hydrateCustomTemplate(raw);
    }
    return map;
  }, [customTemplatesRaw]);

  const isConfigured = sbUrl.startsWith('https://') && sbKey.length > 20;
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
  const [toastMsg, setToastMsg] = useState('');

  const [templateKey, setTemplateKey] = useState('farmer');
  const activeTemplate = allTemplates[templateKey] || FORM_TEMPLATES.farmer;
  const [voiceLang, setVoiceLang] = useState('en-IN');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [consentStatus, setConsentStatus] = useState('pending');

  const [formData, setFormData] = useState({});
  const [fieldSources, setFieldSources] = useState({});
  const [scannedDocs, setScannedDocs] = useState({});
  const [editingSubmissionId, setEditingSubmissionId] = useState(null);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [printRecord, setPrintRecord] = useState(null);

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
    {
      logged_at: 'Ready',
      actor: 'System',
      event: 'In-App CV Document Scanner & Zero-Document-Storage Active',
      status: 'Allowed',
    },
  ]);

  const notify = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 3500);
  };

  useEffect(() => {
    localStorage.setItem('of_cached_subs', JSON.stringify(submissions));
  }, [submissions]);

  useEffect(() => {
    localStorage.setItem('of_offline_queue', JSON.stringify(offlineQueue));
  }, [offlineQueue]);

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
      supabase.from('omni_form_submissions').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('omni_audit_logs').select('*').order('created_at', { ascending: false }).limit(30),
    ]);

    if (!subRes.error && subRes.data) {
      setSubmissions(subRes.data);
      setDbStatus('live');
    } else {
      setDbStatus('offline');
    }
    if (!logRes.error && logRes.data?.length) {
      setAuditLogs(logRes.data);
    }
  };

  useEffect(() => {
    syncFromCloud();
  }, [supabase]);

  const recordAudit = async (event, status = 'Allowed') => {
    const logged_at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entry = { logged_at, actor: 'HITL Reviewer', event, status };
    setAuditLogs((prev) => [entry, ...prev]);
    if (supabase) {
      try {
        await supabase.from('omni_audit_logs').insert([entry]);
      } catch {}
    }
  };

  const stopGuidance = () => {
    setIsSpeaking(false);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const speakText = (text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(true);
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = voiceLang;
    utter.rate = 0.95;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const speakGuidance = () => {
    const fullText = `${activeTemplate.docs[voiceLang]} ${PRIVACY_SCRIPTS[voiceLang].privacyNotice}`;
    speakText(fullText);
  };

  const readBackSummary = () => {
    const filledSummary = activeTemplate.fields
      .map((f) => {
        const val = formData[f.key];
        if (!val) return null;
        if (f.isSensitiveId && piiMasked) return `${f.label}: ending in ${val.slice(-4)}`;
        return `${f.label}: ${val}`;
      })
      .filter(Boolean)
      .join('. ');
    if (filledSummary) {
      speakText(`Form summary for ${activeTemplate.name}. ${filledSummary}`);
    }
  };

  const handleTemplateChange = (newKey) => {
    stopGuidance();
    setTemplateKey(newKey);
    setFormData({});
    setFieldSources({});
    setScannedDocs({});
    setHasExtracted(false);
    setEditingSubmissionId(null);
  };

  const handleConsent = (accepted) => {
    stopGuidance();
    if (accepted) {
      setConsentStatus('accepted');
      recordAudit(`Applicant ACCEPTED zero-storage voice consent (${PRIVACY_SCRIPTS[voiceLang].label})`);
    } else {
      setConsentStatus('declined');
      setFormData({});
      setFieldSources({});
      setScannedDocs({});
      setHasExtracted(false);
      setEditingSubmissionId(null);
      recordAudit('Applicant DECLINED consent — CV scanner locked & RAM cleared', 'Denied');
    }
  };

  const handleScanComplete = (extractedFields) => {
    setFormData((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(extractedFields || {})) {
        if (v && String(v).trim()) {
          next[k] = String(v).trim();
        }
      }
      return next;
    });
    setFieldSources((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(extractedFields || {})) {
        if (v && String(v).trim()) next[k] = 'CV+OCR';
      }
      return next;
    });
    setHasExtracted(true);
  };

  const handleSaveCustomTemplate = (rawTemplate) => {
    setCustomTemplatesRaw((prev) => [...prev, rawTemplate]);
    setTemplateKey(rawTemplate.id);

    const prefilled = {};
    const prefilledSources = {};
    for (const f of rawTemplate.fields) {
      if (f.initialValue) {
        prefilled[f.key] = f.initialValue;
        prefilledSources[f.key] = 'CV+OCR';
      }
    }
    setFormData(prefilled);
    setFieldSources(prefilledSources);
    setScannedDocs({});
    setHasExtracted(Object.keys(prefilled).length > 0);
    setShowCustomModal(false);
    setCustomModalInitFields(null);
    notify(`Created custom form "${rawTemplate.name}"`);
    recordAudit(`Created custom form template "${rawTemplate.name}" (${rawTemplate.fields.length} fields)`);
  };

  const deleteCustomTemplate = (id) => {
    setCustomTemplatesRaw((prev) => prev.filter((t) => t.id !== id));
    if (templateKey === id) handleTemplateChange('farmer');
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

  const duplicateRecord = useMemo(() => {
    const cleanedId = (formData.govId || '').replace(/\s+/g, '');
    if (cleanedId.length !== 12) return null;
    return submissions.find(
      (s) =>
        s.id !== editingSubmissionId &&
        s.scheme_type === activeTemplate.name &&
        String(s.form_payload?.govId || '').replace(/\s+/g, '') === cleanedId
    );
  }, [formData.govId, submissions, editingSubmissionId, activeTemplate.name]);

  const saveFormToSupabase = async () => {
    const subId = editingSubmissionId || `FRM-${Math.floor(1000 + Math.random() * 9000)}`;
    const leftSummary =
      [
        ...unfilledFields.map((f) => `${f.label} (Unfilled)`),
        ...flaggedFields.map((f) => `${f.label} (Wrong)`),
      ].join(', ') || 'None — 100% Complete';

    const record = {
      id: subId,
      applicant_name: formData.fullName || formData[activeTemplate.fields[0]?.key] || 'Unnamed Applicant',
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
      notify(`Updated ${subId}`);
    } else {
      setSubmissions((prev) => [record, ...prev]);
      if (supabase) {
        const { error } = await supabase.from('omni_form_submissions').insert([record]);
        if (error) setOfflineQueue((prev) => [record, ...prev]);
      } else {
        setOfflineQueue((prev) => [record, ...prev]);
      }
      recordAudit(
        `Saved form ${subId} (${filledCount}/${activeTemplate.fields.length} filled; zero raw docs/photos saved)`
      );
      notify(`Saved ${subId} (${filledCount}/${activeTemplate.fields.length} filled)`);
    }

    setEditingSubmissionId(null);
    setFormData({});
    setFieldSources({});
    setScannedDocs({});
    setHasExtracted(false);
    setActiveTab('hitl');
  };

  const openForHitlFix = (sub) => {
    const savedTemplate = sub.form_payload?._templateKey;
    if (savedTemplate && allTemplates[savedTemplate]) {
      setTemplateKey(savedTemplate);
    }
    setConsentStatus('accepted');
    setEditingSubmissionId(sub.id);
    setFormData({ ...(sub.form_payload || {}) });
    setFieldSources({});
    setScannedDocs({});
    setHasExtracted(true);
    setActiveTab('intake');
  };

  const deleteSubmission = async (id) => {
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
    setOfflineQueue((prev) => prev.filter((s) => s.id !== id));
    if (supabase) await supabase.from('omni_form_submissions').delete().eq('id', id);
    recordAudit(`Deleted form record ${id}`);
    notify(`Deleted ${id}`);
  };

  const pendingHitlCount = submissions.filter((s) => s.filled_count < s.total_fields).length;

  const navItems = [
    { id: 'intake', label: '1. Voice & Scan', icon: FileCheck2 },
    { id: 'hitl', label: `2. HITL Queue (${pendingHitlCount})`, icon: UserCog },
    { id: 'privacy', label: '3. Privacy Log', icon: ShieldCheck },
  ];

  return html`
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row font-sans">
      <aside className="no-print hidden md:flex md:w-64 md:flex-col bg-slate-900/90 border-r border-slate-800 p-4 justify-between">
        <div>
          <div className="flex items-center gap-2.5 px-2 py-3 mb-5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white">
              OF
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base leading-none">OMNI FLOW</h1>
              <span className="text-[11px] text-slate-400">CV Form Intake</span>
            </div>
          </div>

          <nav className="space-y-1.5">
            ${navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return html`
                <button
                  key=${item.id}
                  type="button"
                  onClick=${() => setActiveTab(item.id)}
                  className=${`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <${Icon} className="w-4 h-4 shrink-0" />
                  ${item.label}
                </button>
              `;
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick=${() => setShowDbSettings(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border border-slate-800 bg-slate-950/80 text-slate-300 hover:text-white"
        >
          <${Database} className="w-4 h-4 text-indigo-400" /> Supabase Connection
        </button>
      </aside>

      <div className="no-print flex-1 flex flex-col pb-24 md:pb-0 min-w-0">
        <header className="sticky top-0 z-20 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-xs text-white shrink-0">
              OF
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight">OMNI FLOW</div>
              <div className="text-[10px]">
                ${dbStatus === 'live'
                  ? html`<span className="text-emerald-400 font-semibold">● Supabase Live • Zero-Doc-Storage</span>`
                  : html`<span className="text-amber-400 font-medium">● Offline Cache Mode</span>`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            ${offlineQueue.length > 0 &&
            html`
              <button
                type="button"
                onClick=${syncFromCloud}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400"
                title="Sync Offline Queue to Supabase"
              >
                <${CloudUpload} className="w-3.5 h-3.5" /> Sync (${offlineQueue.length})
              </button>
            `}
            <button
              type="button"
              onClick=${syncFromCloud}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-950/80"
              title="Refresh Sync"
            >
              <${RefreshCw} className=${`w-3.5 h-3.5 text-indigo-400 ${dbStatus === 'syncing' ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick=${() => setPiiMasked(!piiMasked)}
              className=${`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                piiMasked
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
              title="Mask Verified IDs"
            >
              ${piiMasked ? html`<${EyeOff} className="w-3.5 h-3.5" />` : html`<${Eye} className="w-3.5 h-3.5" />`}
              <span className="hidden sm:inline">${piiMasked ? 'Verified ID Masked' : 'ID Visible'}</span>
            </button>
            <button
              type="button"
              onClick=${() => setShowDbSettings(true)}
              className="md:hidden p-1.5 rounded-lg border border-slate-800 bg-slate-950/80"
              title="Supabase Connection"
            >
              <${Database} className="w-3.5 h-3.5 text-indigo-400" />
            </button>
          </div>
        </header>

        ${toastMsg &&
        html`
          <div className="fixed bottom-20 md:bottom-5 right-4 z-40 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-xl">
            ${toastMsg}
          </div>
        `}

        ${showDbSettings &&
        html`
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <${Database} className="w-4 h-4 text-indigo-400" /> Supabase Connection
                </h3>
                <button type="button" onClick=${() => setShowDbSettings(false)} className="p-1 rounded-lg text-slate-400">
                  <${X} className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <label className="block text-slate-400">Project URL</label>
                <input
                  type="text"
                  placeholder="https://xxxx.supabase.co"
                  value=${sbUrl}
                  onChange=${(e) => setSbUrl(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-800 bg-slate-950 font-mono text-[11px]"
                />
                <label className="block text-slate-400 pt-1">Publishable / Anon Key</label>
                <input
                  type="text"
                  placeholder="sb_publishable_..."
                  value=${sbKey}
                  onChange=${(e) => setSbKey(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-800 bg-slate-950 font-mono text-[11px]"
                />
              </div>
              <button
                type="button"
                onClick=${() => {
                  syncFromCloud();
                  setShowDbSettings(false);
                }}
                className="w-full py-2.5 rounded-xl font-semibold text-xs text-white bg-indigo-600 hover:bg-indigo-500"
              >
                Save & Connect
              </button>
            </div>
          </div>
        `}

        ${showCustomModal &&
        html`
          <${CustomFormModal}
            initialFields=${customModalInitFields}
            onClose=${() => {
              setShowCustomModal(false);
              setCustomModalInitFields(null);
            }}
            onSaveTemplate=${handleSaveCustomTemplate}
          />
        `}

        <main className="flex-1 p-4 md:p-6 max-w-4xl w-full mx-auto space-y-4">
          ${activeTab === 'intake' &&
          html`
            <div className="space-y-4">
              <section className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-slate-300">
                    <${FileSpreadsheet} className="w-4 h-4 text-indigo-400" /> Select Form Template
                  </label>
                  <button
                    type="button"
                    onClick=${() => {
                      setCustomModalInitFields(null);
                      setShowCustomModal(true);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 flex items-center gap-1"
                  >
                    <${Plus} className="w-3.5 h-3.5" /> New Custom Form
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  ${Object.values(allTemplates).map((tpl) => {
                    const selected = templateKey === tpl.id;
                    return html`
                      <div
                        key=${tpl.id}
                        className=${`p-3 rounded-xl border text-left text-xs transition flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300 font-semibold'
                            : 'border-slate-800 bg-slate-950/80 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick=${() => handleTemplateChange(tpl.id)}
                          className="flex-1 text-left"
                        >
                          ${tpl.name}
                        </button>
                        ${tpl.isCustom &&
                        html`
                          <button
                            type="button"
                            onClick=${() => deleteCustomTemplate(tpl.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-400"
                            title="Delete Custom Form"
                          >
                            <${Trash2} className="w-3.5 h-3.5" />
                          </button>
                        `}
                      </div>
                    `;
                  })}
                </div>
              </section>

              <section className="bg-slate-900/90 border border-slate-800 p-4 md:p-5 rounded-2xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm md:text-base font-bold flex items-center gap-2">
                    <${Volume2} className="w-5 h-5 text-indigo-400" /> 1. Voice Guidance & Consent
                  </h2>
                  <select
                    value=${voiceLang}
                    onChange=${(e) => setVoiceLang(e.target.value)}
                    className="px-2.5 py-1 rounded-lg text-xs border border-slate-800 bg-slate-950 text-slate-200"
                  >
                    ${Object.entries(PRIVACY_SCRIPTS).map(
                      ([code, obj]) => html`
                        <option key=${code} value=${code} className="text-slate-900">
                          ${obj.label}
                        </option>
                      `
                    )}
                  </select>
                </div>

                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs space-y-1.5">
                  <p className="font-semibold text-indigo-300">${activeTemplate.docs[voiceLang]}</p>
                  <p className="text-slate-400">${PRIVACY_SCRIPTS[voiceLang].privacyNotice}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  ${!isSpeaking
                    ? html`
                        <button
                          type="button"
                          onClick=${speakGuidance}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500"
                        >
                          <${Volume2} className="w-4 h-4" /> Listen Aloud
                        </button>
                      `
                    : html`
                        <button
                          type="button"
                          onClick=${stopGuidance}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 flex items-center gap-1.5"
                        >
                          <${VolumeX} className="w-4 h-4" /> Stop Audio
                        </button>
                      `}

                  <button
                    type="button"
                    onClick=${() => handleConsent(true)}
                    className=${`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                      consentStatus === 'accepted'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    }`}
                  >
                    <${CheckCircle2} className="w-4 h-4" /> Accept
                  </button>

                  <button
                    type="button"
                    onClick=${() => handleConsent(false)}
                    className=${`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                      consentStatus === 'declined'
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                    }`}
                  >
                    <${XCircle} className="w-4 h-4" /> Decline
                  </button>
                </div>
              </section>

              <${CvDocScanner}
                disabled=${consentStatus !== 'accepted'}
                activeTemplate=${activeTemplate}
                defaultOcrLang=${PRIVACY_SCRIPTS[voiceLang]?.ocrLang || 'eng'}
                scannedDocs=${scannedDocs}
                onMarkDocScanned=${(docId, count) =>
                  setScannedDocs((prev) => ({ ...prev, [docId]: count }))
                }
                onScanComplete=${handleScanComplete}
                onCreateCustomFromScan=${(detectedFields) => {
                  setCustomModalInitFields(detectedFields);
                  setShowCustomModal(true);
                }}
                onAudit=${recordAudit}
              />

              <${FormReviewPanel}
                disabled=${consentStatus !== 'accepted'}
                activeTemplate=${activeTemplate}
                fieldStatuses=${fieldStatuses}
                filledCount=${filledCount}
                unfilledFields=${unfilledFields}
                flaggedFields=${flaggedFields}
                isFormReady=${isFormReady}
                hasExtracted=${hasExtracted}
                editingSubmissionId=${editingSubmissionId}
                formData=${formData}
                fieldSources=${fieldSources}
                piiMasked=${piiMasked}
                voiceLang=${voiceLang}
                duplicateRecord=${duplicateRecord}
                onFieldChange=${(key, value, source = 'Manual') => {
                  setFormData((prev) => ({ ...prev, [key]: value }));
                  setFieldSources((prev) => ({ ...prev, [key]: source }));
                }}
                onClearForm=${() => {
                  setFormData({});
                  setFieldSources({});
                  setScannedDocs({});
                  setHasExtracted(false);
                }}
                onReadBackSummary=${readBackSummary}
                onSave=${saveFormToSupabase}
              />
            </div>
          `}

          ${activeTab === 'hitl' &&
          html`
            <${HitlQueue}
              submissions=${submissions}
              offlineQueueCount=${offlineQueue.length}
              pendingHitlCount=${pendingHitlCount}
              piiMasked=${piiMasked}
              onOpenFix=${openForHitlFix}
              onDelete=${deleteSubmission}
              onPrintRecord=${(sub) => setPrintRecord(sub)}
            />
          `}

          ${activeTab === 'privacy' && html`<${PrivacyLog} auditLogs=${auditLogs} />`}
        </main>
      </div>

      ${printRecord &&
      html`
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white text-slate-900 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl print:shadow-none print:max-w-none">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold">OMNI FLOW — Application Summary</h2>
                <p className="text-xs text-slate-500">
                  Record ID: ${printRecord.id} • ${printRecord.scheme_type}
                </p>
              </div>
              <button
                type="button"
                onClick=${() => setPrintRecord(null)}
                className="no-print p-1 rounded-lg text-slate-500 hover:text-slate-900"
              >
                <${X} className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              ${Object.entries(printRecord.form_payload || {})
                .filter(([k]) => k !== '_templateKey')
                .map(
                  ([k, v]) => html`
                    <div key=${k} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">${k}</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        ${k === 'govId' && piiMasked && String(v).length >= 4
                          ? `XXXX-XXXX-${String(v).slice(-4)}`
                          : String(v || '—')}
                      </div>
                    </div>
                  `
                )}
            </div>

            <div className="text-xs border-t border-slate-200 pt-3 flex flex-wrap justify-between gap-2 text-slate-600">
              <span>
                Completion: <strong>${printRecord.filled_count}/${printRecord.total_fields}</strong>
              </span>
              <span>Consent: ${printRecord.consent_language} • Zero Raw Docs Stored</span>
            </div>

            <div className="no-print flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick=${() => setPrintRecord(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick=${() => window.print()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white flex items-center gap-1.5"
              >
                <${Printer} className="w-4 h-4" /> Print / Save as PDF
              </button>
            </div>
          </div>
        </div>
      `}

      <nav className="no-print md:hidden fixed bottom-3 inset-x-3 z-30 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl shadow-2xl grid grid-cols-3 py-2 px-1">
        ${navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return html`
            <button
              key=${item.id}
              type="button"
              onClick=${() => setActiveTab(item.id)}
              className=${`flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium ${
                active ? 'text-indigo-400' : 'text-slate-400'
              }`}
            >
              <${Icon} className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full px-1">${item.label.replace(/^\d+\.\s/, '')}</span>
            </button>
          `;
        })}
      </nav>
    </div>
  `;
}
