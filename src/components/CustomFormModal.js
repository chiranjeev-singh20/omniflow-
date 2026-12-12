import React, { useState } from 'react';
import htm from 'htm';
import { X, Plus, Trash2, FilePlus2 } from 'lucide-react';

const html = htm.bind(React.createElement);

export default function CustomFormModal({ initialFields, onClose, onSaveTemplate }) {
  const [formName, setFormName] = useState(initialFields ? 'Scanned Custom Form' : '');
  const [fields, setFields] = useState(
    initialFields?.length
      ? initialFields
      : [
          { key: 'fullName', label: 'Applicant Full Name', type: 'text', isSensitiveId: false },
          { key: 'govId', label: '12-Digit Government ID', type: 'text', isSensitiveId: true },
          { key: 'mobile', label: 'Mobile Number', type: 'mobile', isSensitiveId: false },
        ]
  );

  const addField = () => {
    setFields((prev) => [
      ...prev,
      { key: `field_${Date.now()}`, label: '', type: 'text', isSensitiveId: false },
    ]);
  };

  const updateField = (idx, patch) => {
    setFields((prev) =>
      prev.map((f, i) => {
        if (i !== idx) return f;
        const next = { ...f, ...patch };
        if (patch.label !== undefined && f.key.startsWith('field_')) {
          const slug = patch.label
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
          if (slug) next.key = slug;
        }
        return next;
      })
    );
  };

  const removeField = (idx) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanedFields = fields
      .filter((f) => f.label.trim().length > 0)
      .map((f) => ({
        key: f.key,
        label: f.label.trim(),
        type: f.type,
        isSensitiveId: Boolean(f.isSensitiveId),
        initialValue: f.initialValue || '',
      }));

    if (!formName.trim() || cleanedFields.length === 0) return;

    onSaveTemplate({
      id: `custom_${Date.now()}`,
      name: formName.trim(),
      fields: cleanedFields,
    });
  };

  return html`
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit=${handleSubmit}
        className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2 text-slate-100">
            <${FilePlus2} className="w-4 h-4 text-indigo-400" /> Create Custom Form Template
          </h3>
          <button type="button" onClick=${onClose} className="p-1 rounded-lg text-slate-400 hover:text-white">
            <${X} className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1 text-xs">
          <label className="text-slate-300 font-semibold">Form / Scheme Name</label>
          <input
            type="text"
            required
            value=${formName}
            onChange=${(e) => setFormName(e.target.value)}
            placeholder="e.g., Ration Card / Housing Subsidy Form"
            className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-slate-950 text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">Form Fields (${fields.length})</span>
            <button
              type="button"
              onClick=${addField}
              className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-semibold flex items-center gap-1"
            >
              <${Plus} className="w-3.5 h-3.5" /> Add Field
            </button>
          </div>

          <div className="space-y-2">
            ${fields.map(
              (field, idx) => html`
                <div key=${idx} className="p-2.5 rounded-xl border border-slate-800 bg-slate-950/80 flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    required
                    value=${field.label}
                    onChange=${(e) => updateField(idx, { label: e.target.value })}
                    placeholder="Field label (e.g., Ration Card No.)"
                    className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-100"
                  />
                  <select
                    value=${field.type}
                    onChange=${(e) => updateField(idx, { type: e.target.value })}
                    className="px-2 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-200"
                  >
                    <option value="text">Text</option>
                    <option value="number">Numeric</option>
                    <option value="mobile">10-Digit Mobile</option>
                  </select>
                  <label className="flex items-center gap-1 text-[11px] text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked=${Boolean(field.isSensitiveId)}
                      onChange=${(e) => updateField(idx, { isSensitiveId: e.target.checked })}
                      className="accent-indigo-500"
                    />
                    12-Digit ID
                  </label>
                  ${fields.length > 1 &&
                  html`
                    <button
                      type="button"
                      onClick=${() => removeField(idx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400"
                      title="Remove Field"
                    >
                      <${Trash2} className="w-3.5 h-3.5" />
                    </button>
                  `}
                </div>
              `
            )}
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl font-semibold text-xs text-white bg-indigo-600 hover:bg-indigo-500"
        >
          Save & Use Custom Form
        </button>
      </form>
    </div>
  `;
}
