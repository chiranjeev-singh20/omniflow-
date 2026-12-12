import React, { useState } from 'react';
import htm from 'htm';
import {
  UserCog,
  ShieldAlert,
  CheckSquare,
  RotateCcw,
  Mic,
  MicOff,
  Volume2,
  AlertTriangle,
} from 'lucide-react';

const html = htm.bind(React.createElement);

export default function FormReviewPanel({
  disabled,
  activeTemplate,
  fieldStatuses,
  filledCount,
  unfilledFields,
  flaggedFields,
  isFormReady,
  hasExtracted,
  editingSubmissionId,
  formData,
  fieldSources,
  piiMasked,
  voiceLang,
  duplicateRecord,
  onFieldChange,
  onClearForm,
  onReadBackSummary,
  onSave,
}) {
  const [listeningField, setListeningField] = useState(null);
  const [speechError, setSpeechError] = useState('');

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const startVoiceDictation = (field) => {
    if (!speechSupported) return;
    setSpeechError('');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRec();
    recognition.lang = voiceLang || 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListeningField(field.key);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        onFieldChange(field.key, transcript.trim(), 'Voice');
      }
      setListeningField(null);
    };
    recognition.onerror = () => {
      setSpeechError(`Could not capture voice for "${field.label}". Please try again or type.`);
      setListeningField(null);
    };
    recognition.onend = () => {
      setListeningField(null);
    };

    try {
      recognition.start();
    } catch {
      setListeningField(null);
    }
  };

  return html`
    <section
      className=${`bg-slate-900/90 border border-slate-800 p-4 md:p-5 rounded-2xl space-y-4 transition ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm md:text-base font-bold flex items-center gap-2 text-slate-100">
          <${UserCog} className="w-5 h-5 text-indigo-400" />
          ${editingSubmissionId ? `3. Fixing ${editingSubmissionId} (HITL)` : '3. Form Auto-Fill & HITL Check'}
        </h2>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
            ${filledCount}/${activeTemplate.fields.length} Filled
          </span>
          ${unfilledFields.length > 0 &&
          html`
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400">
              ${unfilledFields.length} Unfilled
            </span>
          `}
          ${flaggedFields.length > 0 &&
          html`
            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400">
              ${flaggedFields.length} Wrong
            </span>
          `}
        </div>
      </div>

      ${duplicateRecord &&
      html`
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300 flex items-start gap-2">
          <${AlertTriangle} className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Possible Duplicate Application:</strong> ID matches existing record{' '}
            <span className="font-mono font-semibold">${duplicateRecord.id}</span> (${duplicateRecord.applicant_name}) for{' '}
            ${duplicateRecord.scheme_type}.
          </div>
        </div>
      `}

      ${hasExtracted &&
      !isFormReady &&
      html`
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-start gap-2">
          <${ShieldAlert} className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Human Attention Required:</strong>{' '}
            ${[
              ...unfilledFields.map((f) => `${f.label} (unfilled)`),
              ...flaggedFields.map((f) => `${f.label} (wrong format)`),
            ].join(', ')}. Scan another document, tap the mic to dictate, or type below.
          </div>
        </div>
      `}

      ${speechError &&
      html`
        <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-lg">
          ${speechError}
        </div>
      `}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${fieldStatuses.map((field) => {
          const borderColor =
            field.state === 'filled'
              ? 'border-emerald-500/40'
              : field.state === 'flagged'
              ? 'border-rose-500'
              : 'border-amber-500/70';

          const shouldMask = Boolean(field.isSensitiveId && piiMasked && field.state === 'filled');
          const rawVal = formData[field.key] || '';
          const displayVal = shouldMask ? `XXXX-XXXX-${rawVal.slice(-4)}` : rawVal;
          const sourceBadge = fieldSources?.[field.key];
          const isListening = listeningField === field.key;

          return html`
            <div key=${field.key} className=${`p-3 rounded-xl border ${borderColor} bg-slate-950/80 space-y-1.5`}>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-semibold text-slate-200 truncate">${field.label}</span>
                  ${sourceBadge &&
                  rawVal &&
                  html`
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[9px] font-semibold shrink-0">
                      ${sourceBadge}
                    </span>
                  `}
                </div>
                <span
                  className=${`font-semibold shrink-0 ${
                    field.state === 'filled'
                      ? 'text-emerald-400'
                      : field.state === 'flagged'
                      ? 'text-rose-400'
                      : 'text-amber-400'
                  }`}
                >
                  ${field.reason}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value=${displayVal}
                  readOnly=${shouldMask}
                  placeholder=${field.placeholder}
                  onChange=${(e) => onFieldChange(field.key, e.target.value, 'Manual')}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
                />
                ${speechSupported &&
                !shouldMask &&
                html`
                  <button
                    type="button"
                    onClick=${() => startVoiceDictation(field)}
                    title=${`Dictate ${field.label}`}
                    className=${`p-1.5 rounded-lg border transition ${
                      isListening
                        ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-indigo-300'
                    }`}
                  >
                    ${isListening ? html`<${MicOff} className="w-3.5 h-3.5" />` : html`<${Mic} className="w-3.5 h-3.5" />`}
                  </button>
                `}
              </div>
            </div>
          `;
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick=${onSave}
          className=${`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 ${
            isFormReady ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-500'
          }`}
        >
          <${CheckSquare} className="w-4 h-4" />
          ${isFormReady ? 'Save Completed Form (Zero Files Stored)' : 'Save Form & Flag What Is Left for HITL'}
        </button>

        ${filledCount > 0 &&
        html`
          <button
            type="button"
            onClick=${onReadBackSummary}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-indigo-500/35 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 flex items-center gap-1.5"
          >
            <${Volume2} className="w-3.5 h-3.5" /> Read Summary Aloud
          </button>
        `}

        ${Object.keys(formData).length > 0 &&
        html`
          <button
            type="button"
            onClick=${onClearForm}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-700 bg-slate-950 text-slate-300 hover:text-white flex items-center gap-1.5"
          >
            <${RotateCcw} className="w-3.5 h-3.5" /> Clear Form
          </button>
        `}
      </div>
    </section>
  `;
}
