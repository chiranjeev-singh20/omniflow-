import React, { useMemo, useState } from 'react';
import htm from 'htm';
import {
  UserCog,
  WifiOff,
  Trash2,
  Search,
  Download,
  Printer,
  FileJson,
} from 'lucide-react';

const html = htm.bind(React.createElement);

function sanitizePayload(payload = {}, piiMasked) {
  const copy = { ...payload };
  delete copy._templateKey;
  if (piiMasked && copy.govId && String(copy.govId).length >= 4) {
    copy.govId = `XXXX-XXXX-${String(copy.govId).slice(-4)}`;
  }
  return copy;
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function HitlQueue({
  submissions,
  offlineQueueCount,
  pendingHitlCount,
  piiMasked,
  onOpenFix,
  onDelete,
  onPrintRecord,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((sub) => {
      const complete = sub.filled_count >= sub.total_fields;
      if (statusFilter === 'pending' && complete) return false;
      if (statusFilter === 'complete' && !complete) return false;
      if (!q) return true;
      return (
        String(sub.id || '').toLowerCase().includes(q) ||
        String(sub.applicant_name || '').toLowerCase().includes(q) ||
        String(sub.scheme_type || '').toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, statusFilter]);

  const handleExportCsv = () => {
    const headers = ['ID', 'Applicant', 'Form Type', 'Filled', 'Total', 'Status / Missing', 'Consent Language', 'Fields JSON'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredSubmissions.map((s) =>
      [
        s.id,
        s.applicant_name,
        s.scheme_type,
        s.filled_count,
        s.total_fields,
        s.missing_or_flagged,
        s.consent_language,
        JSON.stringify(sanitizePayload(s.form_payload, piiMasked)),
      ]
        .map(escapeCsv)
        .join(',')
    );
    downloadBlob([headers.join(','), ...rows].join('\n'), `omni-flow-forms-${Date.now()}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const cleaned = filteredSubmissions.map((s) => ({
      ...s,
      form_payload: sanitizePayload(s.form_payload, piiMasked),
    }));
    downloadBlob(JSON.stringify(cleaned, null, 2), `omni-flow-forms-${Date.now()}.json`, 'application/json');
  };

  const filterTabs = [
    { id: 'all', label: `All (${submissions.length})` },
    { id: 'pending', label: `Needs Review (${pendingHitlCount})` },
    { id: 'complete', label: `Completed (${submissions.length - pendingHitlCount})` },
  ];

  return html`
    <section className="bg-slate-900/90 border border-slate-800 p-4 md:p-5 rounded-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2 text-slate-100">
            <${UserCog} className="w-5 h-5 text-indigo-400" /> Human-in-the-Loop Form Queue
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Stores only extracted form answers & what is left unfilled/wrong — never source documents or photos.
          </p>
        </div>
        <div className="flex items-center gap-2">
          ${offlineQueueCount > 0 &&
          html`
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 flex items-center gap-1">
              <${WifiOff} className="w-3 h-3" /> ${offlineQueueCount} Queued Offline
            </span>
          `}
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400">
            ${pendingHitlCount} Need Review
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <${Search} className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value=${searchQuery}
            onChange=${(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, applicant name, or scheme..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          ${filterTabs.map(
            (f) => html`
              <button
                key=${f.id}
                type="button"
                onClick=${() => setStatusFilter(f.id)}
                className=${`px-2.5 py-1.5 rounded-lg border font-medium transition ${
                  statusFilter === f.id
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                ${f.label}
              </button>
            `
          )}
        </div>

        ${filteredSubmissions.length > 0 &&
        html`
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick=${handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1"
            >
              <${Download} className="w-3.5 h-3.5 text-emerald-400" /> CSV
            </button>
            <button
              type="button"
              onClick=${handleExportJson}
              className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1"
            >
              <${FileJson} className="w-3.5 h-3.5 text-indigo-400" /> JSON
            </button>
          </div>
        `}
      </div>

      ${filteredSubmissions.length === 0
        ? html`
            <div className="p-6 text-center rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-400">
              ${submissions.length === 0
                ? 'No forms saved yet. Go to 1. Voice & Scan to scan a document and fill a form.'
                : 'No saved forms match your search or filter.'}
            </div>
          `
        : html`
            <div className="space-y-2.5">
              ${filteredSubmissions.map((sub) => {
                const complete = sub.filled_count >= sub.total_fields;
                return html`
                  <div key=${sub.id} className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs mr-2 text-indigo-400">${sub.id}</span>
                        <span className="text-sm font-bold text-slate-100">${sub.applicant_name}</span>
                        <span className="text-xs ml-2 text-slate-400">(${sub.scheme_type})</span>
                      </div>
                      <span
                        className=${`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          complete ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        ${sub.filled_count}/${sub.total_fields} Filled
                      </span>
                    </div>

                    <div className="text-xs">
                      <span className="text-slate-400">Status / What Is Left: </span>
                      <span className=${complete ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
                        ${sub.missing_or_flagged}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick=${() => onOpenFix(sub)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500"
                      >
                        ${complete ? 'Inspect / Edit Form' : 'Fix Missing & Wrong Fields'}
                      </button>
                      <button
                        type="button"
                        onClick=${() => onPrintRecord(sub)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1"
                        title="Print / Save PDF Summary"
                      >
                        <${Printer} className="w-3.5 h-3.5" /> Print / PDF
                      </button>
                      <button
                        type="button"
                        onClick=${() => onDelete(sub.id)}
                        className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400"
                        title="Delete Record"
                      >
                        <${Trash2} className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                `;
              })}
            </div>
          `}
    </section>
  `;
}
