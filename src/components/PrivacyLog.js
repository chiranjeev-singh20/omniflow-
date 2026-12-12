import React from 'react';
import htm from 'htm';
import { ShieldCheck } from 'lucide-react';

const html = htm.bind(React.createElement);

export default function PrivacyLog({ auditLogs }) {
  return html`
    <section className="bg-slate-900/90 border border-slate-800 p-4 md:p-5 rounded-2xl space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold flex items-center gap-2 text-slate-100">
          <${ShieldCheck} className="w-5 h-5 text-indigo-400" /> Zero-Storage & Consent Audit Log
        </h2>
        <span className="text-[11px] text-emerald-400 font-semibold">0 Files/Photos Stored</span>
      </div>

      <div className="space-y-2">
        ${auditLogs.map(
          (log, i) => html`
            <div
              key=${i}
              className="flex justify-between gap-2 p-2.5 rounded-xl border border-slate-800 bg-slate-950/80 text-xs"
            >
              <div>
                <span className="font-mono mr-2 text-slate-400">${log.logged_at}</span>
                <strong className="text-slate-200">${log.actor}:</strong>${' '}
                <span className="text-slate-300">${log.event}</span>
              </div>
              <span
                className=${log.status === 'Denied'
                  ? 'text-rose-400 font-semibold shrink-0'
                  : 'text-emerald-400 font-semibold shrink-0'}
              >
                ${log.status}
              </span>
            </div>
          `
        )}
      </div>
    </section>
  `;
}
