import React, { useEffect, useRef, useState } from 'react';
import htm from 'htm';
import {
  Camera,
  Upload,
  ScanLine,
  StopCircle,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Trash2,
  Zap,
  RotateCw,
  FilePlus2,
  SlidersHorizontal,
} from 'lucide-react';
import { analyzeLiveFrame } from '../utils/cvPipeline.js';
import {
  scanImageWithCv,
  scanPdfDocument,
  scanStructuredTextFile,
  detectFormFieldsFromText,
} from '../utils/ocrExtractor.js';

const html = htm.bind(React.createElement);

export default function CvDocScanner({
  disabled,
  activeTemplate,
  defaultOcrLang,
  scannedDocs,
  onMarkDocScanned,
  onScanComplete,
  onCreateCustomFromScan,
  onAudit,
}) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [autoCapture, setAutoCapture] = useState(true);
  const [filterMode, setFilterMode] = useState('adaptive');
  const [ocrLang, setOcrLang] = useState(defaultOcrLang || 'eng');
  const [rotation, setRotation] = useState(0);
  const [targetDocId, setTargetDocId] = useState(activeTemplate?.requiredDocs?.[0]?.id || 'supporting_doc');

  const [scanning, setScanning] = useState(false);
  const [progressInfo, setProgressInfo] = useState({ stage: '', progress: 0 });
  const [scanMeta, setScanMeta] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [liveHud, setLiveHud] = useState(null);

  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const scratchCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const cleanupRef = useRef(null);
  const lastImageBufferRef = useRef(null);
  const stableFramesRef = useRef(0);
  const purgeTimerRef = useRef(null);

  useEffect(() => {
    if (defaultOcrLang) setOcrLang(defaultOcrLang);
  }, [defaultOcrLang]);

  const purgeEphemeralPreview = () => {
    if (purgeTimerRef.current) {
      clearTimeout(purgeTimerRef.current);
      purgeTimerRef.current = null;
    }
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    if (lastImageBufferRef.current instanceof HTMLCanvasElement) {
      lastImageBufferRef.current.width = 0;
      lastImageBufferRef.current.height = 0;
    }
    lastImageBufferRef.current = null;
    setPreviewUrl('');
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    stableFramesRef.current = 0;
    setCameraOpen(false);
    setLiveHud(null);
  };

  useEffect(() => {
    return () => {
      stopCamera();
      purgeEphemeralPreview();
    };
  }, []);

  useEffect(() => {
    if (disabled) stopCamera();
    purgeEphemeralPreview();
    setScanMeta(null);
    setRawOcrText('');
    setShowRawText(false);
    setErrorMsg('');
    setRotation(0);
    setTargetDocId(activeTemplate?.requiredDocs?.[0]?.id || 'supporting_doc');
  }, [disabled, activeTemplate?.id]);

  const startCamera = async () => {
    if (disabled || scanning) return;
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Live camera API unavailable in this browser. Use "Camera Photo" or "Upload Document" instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      setErrorMsg(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or use "Upload Document".'
          : 'Could not open live camera. Use "Camera Photo" or "Upload Document".'
      );
    }
  };

  const processScanResult = (result, sourceLabel, canReprocess) => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    if (purgeTimerRef.current) {
      clearTimeout(purgeTimerRef.current);
      purgeTimerRef.current = null;
    }

    cleanupRef.current = result.cleanup;
    setPreviewUrl(result.previewUrl || '');
    setRawOcrText(result.rawText || '');
    const matchedCount = Object.keys(result.extractedFields || {}).length;

    setScanMeta({
      sourceLabel,
      method: result.method,
      confidence: result.confidence,
      matchedCount,
      metrics: result.metrics,
      canReprocess,
    });

    onScanComplete(result.extractedFields, {
      method: result.method,
      confidence: result.confidence,
    });

    if (targetDocId) {
      onMarkDocScanned?.(targetDocId, matchedCount);
      const nextUnchecked = activeTemplate?.requiredDocs?.find(
        (d) => d.id !== targetDocId && !scannedDocs?.[d.id]
      );
      if (nextUnchecked) setTargetDocId(nextUnchecked.id);
    }

    onAudit(
      `${sourceLabel} scanned via ${result.method} (${matchedCount} fields extracted, raw media purged from RAM)`
    );

    if (result.previewUrl || canReprocess) {
      purgeTimerRef.current = setTimeout(() => {
        purgeEphemeralPreview();
      }, 20000);
    }
  };

  const captureFromLiveCamera = async () => {
    if (!videoRef.current || scanning) return;
    const videoEl = videoRef.current;
    if (videoEl.readyState < 2) return;

    setScanning(true);
    setErrorMsg('');
    setProgressInfo({ stage: 'Capturing frame in RAM', progress: 8 });

    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = videoEl.videoWidth;
    frameCanvas.height = videoEl.videoHeight;
    frameCanvas.getContext('2d').drawImage(videoEl, 0, 0);
    stopCamera();

    purgeEphemeralPreview();
    lastImageBufferRef.current = frameCanvas;

    try {
      const result = await scanImageWithCv(frameCanvas, {
        templateFields: activeTemplate.fields,
        ocrLang,
        rotation,
        filterMode,
        onProgress: setProgressInfo,
      });
      processScanResult(result, 'Live CV Camera', true);
    } catch (err) {
      setErrorMsg(err?.message || 'CV scan failed. Try better lighting or upload a clearer photo.');
      purgeEphemeralPreview();
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (!cameraOpen) return;

    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    const timer = setInterval(() => {
      const videoEl = videoRef.current;
      const overlay = overlayCanvasRef.current;
      if (!videoEl || !overlay || videoEl.readyState < 2) return;

      const analysis = analyzeLiveFrame(videoEl, scratchCanvasRef.current);
      if (!analysis) return;
      setLiveHud(analysis);

      if (overlay.width !== videoEl.clientWidth || overlay.height !== videoEl.clientHeight) {
        overlay.width = videoEl.clientWidth || 640;
        overlay.height = videoEl.clientHeight || 360;
      }

      const ctx = overlay.getContext('2d');
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      const { x, y, w, h } = analysis.bounds;
      const rx = x * overlay.width;
      const ry = y * overlay.height;
      const rw = w * overlay.width;
      const rh = h * overlay.height;

      const color = analysis.readyToCapture ? '#10b981' : analysis.detected ? '#f59e0b' : '#64748b';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(analysis.readyToCapture ? [] : [8, 6]);
      ctx.strokeRect(rx, ry, rw, rh);

      const cLen = Math.min(24, rw * 0.15, rh * 0.15);
      ctx.setLineDash([]);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx, ry + cLen);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx + cLen, ry);
      ctx.moveTo(rx + rw - cLen, ry);
      ctx.lineTo(rx + rw, ry);
      ctx.lineTo(rx + rw, ry + cLen);
      ctx.moveTo(rx + rw, ry + rh - cLen);
      ctx.lineTo(rx + rw, ry + rh);
      ctx.lineTo(rx + rw - cLen, ry + rh);
      ctx.moveTo(rx + cLen, ry + rh);
      ctx.lineTo(rx, ry + rh);
      ctx.lineTo(rx, ry + rh - cLen);
      ctx.stroke();

      if (autoCapture && analysis.readyToCapture) {
        stableFramesRef.current += 1;
        if (stableFramesRef.current >= 5) {
          stableFramesRef.current = 0;
          captureFromLiveCamera();
        }
      } else {
        stableFramesRef.current = 0;
      }
    }, 180);

    return () => clearInterval(timer);
  }, [cameraOpen, autoCapture, activeTemplate.id, ocrLang, rotation, filterMode, scanning]);

  const handleFileInput = async (e, modeLabel) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || disabled || scanning) return;

    stopCamera();
    purgeEphemeralPreview();
    setScanning(true);
    setErrorMsg('');
    setProgressInfo({ stage: `Loading ${file.name} in RAM`, progress: 10 });

    try {
      const lower = file.name.toLowerCase();
      let result;
      let canReprocess = false;
      if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
        result = await scanPdfDocument(file, {
          templateFields: activeTemplate.fields,
          ocrLang,
          rotation,
          filterMode,
          onProgress: setProgressInfo,
        });
      } else if (
        file.type.startsWith('text/') ||
        lower.endsWith('.txt') ||
        lower.endsWith('.csv') ||
        lower.endsWith('.json')
      ) {
        result = await scanStructuredTextFile(file, { templateFields: activeTemplate.fields });
      } else {
        lastImageBufferRef.current = file;
        canReprocess = true;
        result = await scanImageWithCv(file, {
          templateFields: activeTemplate.fields,
          ocrLang,
          rotation,
          filterMode,
          onProgress: setProgressInfo,
        });
      }
      processScanResult(result, `${modeLabel}: ${file.name}`, canReprocess);
    } catch (err) {
      setErrorMsg(err?.message || `Failed to scan "${file.name}". Please ensure it is a readable image, PDF, or text file.`);
      purgeEphemeralPreview();
    } finally {
      setScanning(false);
    }
  };

  const reprocessWithOptions = async (nextRotation, nextFilter) => {
    if (!lastImageBufferRef.current || scanning) return;
    setRotation(nextRotation);
    setFilterMode(nextFilter);
    setScanning(true);
    setErrorMsg('');
    setProgressInfo({ stage: `Re-scanning (${nextRotation}°, ${nextFilter})`, progress: 15 });

    try {
      const result = await scanImageWithCv(lastImageBufferRef.current, {
        templateFields: activeTemplate.fields,
        ocrLang,
        rotation: nextRotation,
        filterMode: nextFilter,
        onProgress: setProgressInfo,
      });
      processScanResult(result, 'Re-processed CV Scan', true);
    } catch (err) {
      setErrorMsg(err?.message || 'Re-scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const detectedCustomFields = rawOcrText ? detectFormFieldsFromText(rawOcrText) : [];
  const filterModes = [
    { id: 'adaptive', label: 'Adaptive B&W' },
    { id: 'contrast', label: 'High Contrast' },
    { id: 'raw', label: 'Original' },
  ];

  return html`
    <section
      className=${`bg-slate-900/90 border border-slate-800 p-4 md:p-5 rounded-2xl space-y-3.5 transition ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm md:text-base font-bold flex items-center gap-2 text-slate-100">
          <${Sparkles} className="w-5 h-5 text-indigo-400" /> 2. CV Document Scanner & Extraction
        </h2>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold border border-emerald-500/25">
          In-App CV + OCR • Zero Storage
        </span>
      </div>

      ${activeTemplate?.requiredDocs?.length > 0 &&
      html`
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-400">
            Select document you are scanning next (supports multi-document auto-fill):
          </div>
          <div className="flex flex-wrap gap-2">
            ${activeTemplate.requiredDocs.map((doc) => {
              const isScanned = Boolean(scannedDocs?.[doc.id]);
              const isTarget = targetDocId === doc.id;
              return html`
                <button
                  key=${doc.id}
                  type="button"
                  onClick=${() => setTargetDocId(doc.id)}
                  className=${`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition ${
                    isScanned
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : isTarget
                      ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  ${isScanned && html`<${CheckCircle2} className="w-3.5 h-3.5 text-emerald-400" />`}
                  <span>${doc.label}</span>
                  ${isScanned && html`<span className="text-[10px] opacity-80">(${scannedDocs[doc.id]} matched)</span>`}
                </button>
              `;
            })}
          </div>
        </div>
      `}

      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-800 bg-slate-950/70 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400 flex items-center gap-1 font-medium">
            <${SlidersHorizontal} className="w-3.5 h-3.5 text-indigo-400" /> CV Filter:
          </span>
          ${filterModes.map(
            (m) => html`
              <button
                key=${m.id}
                type="button"
                onClick=${() => {
                  setFilterMode(m.id);
                  if (lastImageBufferRef.current) reprocessWithOptions(rotation, m.id);
                }}
                className=${`px-2 py-1 rounded-md border transition ${
                  filterMode === m.id
                    ? 'bg-indigo-600 border-indigo-500 text-white font-semibold'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                ${m.label}
              </button>
            `
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-slate-400 font-medium">OCR Script:</label>
          <select
            value=${ocrLang}
            onChange=${(e) => setOcrLang(e.target.value)}
            className="px-2 py-1 rounded-md border border-slate-800 bg-slate-900 text-slate-200"
          >
            <option value="eng">English (Fast)</option>
            <option value="eng+hin">English + Hindi</option>
            <option value="eng+kan">English + Kannada</option>
          </select>
        </div>
      </div>

      ${!cameraOpen
        ? html`
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick=${startCamera}
                disabled=${scanning}
                className="p-4 rounded-xl border-2 border-dashed border-indigo-500/50 hover:border-indigo-400 bg-slate-950/80 flex flex-col items-center justify-center text-center gap-1.5 transition"
              >
                <div className="h-10 w-10 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                  <${ScanLine} className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-slate-100">Live CV Camera</div>
                <div className="text-[11px] text-slate-400">Real-time edge lock & auto-scan</div>
              </button>

              <label className="cursor-pointer p-4 rounded-xl border-2 border-dashed border-slate-700 hover:border-indigo-400 bg-slate-950/80 flex flex-col items-center justify-center text-center gap-1.5 transition">
                <div className="h-10 w-10 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center">
                  <${Camera} className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-slate-100">Camera Photo</div>
                <div className="text-[11px] text-slate-400">Native device camera capture</div>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange=${(e) => handleFileInput(e, 'Camera Photo')}
                />
              </label>

              <label className="cursor-pointer p-4 rounded-xl border-2 border-dashed border-slate-700 hover:border-indigo-400 bg-slate-950/80 flex flex-col items-center justify-center text-center gap-1.5 transition">
                <div className="h-10 w-10 rounded-full bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center">
                  <${Upload} className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-slate-100">Upload Document</div>
                <div className="text-[11px] text-slate-400">Image, PDF, CSV, JSON, or TXT</div>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json,image/*"
                  className="hidden"
                  onChange=${(e) => handleFileInput(e, 'Uploaded File')}
                />
              </label>
            </div>
          `
        : html`
            <div className="rounded-xl border border-indigo-500/40 bg-slate-950 overflow-hidden space-y-2.5 p-3">
              <div className="relative w-full aspect-[4/3] sm:aspect-video bg-black rounded-lg overflow-hidden">
                <video
                  ref=${videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full h-full object-cover"
                />
                <canvas
                  ref=${overlayCanvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className=${`px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border ${
                      liveHud?.readyToCapture
                        ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                        : 'bg-slate-950/80 border-slate-700 text-amber-300'
                    }`}
                  >
                    ${liveHud?.statusText || 'Starting CV detector...'}
                  </span>
                  ${liveHud &&
                  html`
                    <span className="px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300">
                      Sharpness: ${liveHud.sharpness} • Light: ${liveHud.brightness}
                    </span>
                  `}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked=${autoCapture}
                    onChange=${(e) => setAutoCapture(e.target.checked)}
                    className="rounded accent-indigo-500"
                  />
                  <${Zap} className="w-3.5 h-3.5 text-amber-400" /> Auto-capture when locked
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick=${stopCamera}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-200 flex items-center gap-1.5"
                  >
                    <${StopCircle} className="w-4 h-4" /> Cancel
                  </button>
                  <button
                    type="button"
                    onClick=${captureFromLiveCamera}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5"
                  >
                    <${Camera} className="w-4 h-4" /> Capture & Scan
                  </button>
                </div>
              </div>
            </div>
          `}

      ${scanning &&
      html`
        <div className="p-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-indigo-300">${progressInfo.stage || 'Scanning...'}</span>
            <span className="font-mono text-indigo-200">${progressInfo.progress}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-indigo-500 transition-all duration-200"
              style=${{ width: `${Math.max(8, progressInfo.progress)}%` }}
            />
          </div>
        </div>
      `}

      ${errorMsg &&
      html`
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 flex items-start gap-2">
          <${AlertTriangle} className="w-4 h-4 shrink-0 mt-0.5" />
          <span>${errorMsg}</span>
        </div>
      `}

      ${scanMeta &&
      !scanning &&
      html`
        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
              <${CheckCircle2} className="w-4 h-4 shrink-0" />
              <span>
                ${scanMeta.method}: Extracted ${scanMeta.matchedCount} field(s) (${scanMeta.confidence}% confidence)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              ${scanMeta.canReprocess &&
              lastImageBufferRef.current &&
              html`
                <button
                  type="button"
                  onClick=${() => reprocessWithOptions((rotation + 90) % 360, filterMode)}
                  className="px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-[11px] text-indigo-300 flex items-center gap-1"
                >
                  <${RotateCw} className="w-3 h-3" /> Rotate 90° & Re-scan
                </button>
              `}
              ${rawOcrText &&
              html`
                <button
                  type="button"
                  onClick=${() => setShowRawText((v) => !v)}
                  className="px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-[11px] text-slate-300 flex items-center gap-1"
                >
                  <${Eye} className="w-3 h-3" /> ${showRawText ? 'Hide OCR Text' : 'Inspect OCR Text'}
                </button>
              `}
              ${previewUrl &&
              html`
                <button
                  type="button"
                  onClick=${purgeEphemeralPreview}
                  className="px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-[11px] text-amber-300 flex items-center gap-1"
                >
                  <${Trash2} className="w-3 h-3" /> Purge Preview
                </button>
              `}
            </div>
          </div>

          ${previewUrl &&
          html`
            <div className="flex items-center gap-3 pt-1">
              <img
                src=${previewUrl}
                alt="CV adaptive threshold preview"
                className="h-16 w-24 object-cover rounded-lg border border-slate-700 bg-white"
              />
              <div className="text-[11px] text-slate-300 space-y-0.5">
                <div className="font-medium text-amber-300">Ephemeral CV Preview (Auto-purges in RAM)</div>
                <div className="text-slate-400">
                  ${scanMeta.metrics
                    ? `${scanMeta.metrics.width}×${scanMeta.metrics.height}px • ${scanMeta.metrics.cropped ? 'Auto-cropped' : 'Full frame'} • ${scanMeta.metrics.rotation}° • ${scanMeta.metrics.processingMs}ms`
                    : 'Auto-purging from memory'}
                </div>
              </div>
            </div>
          `}

          ${detectedCustomFields.length >= 2 &&
          onCreateCustomFromScan &&
          html`
            <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/70 border border-indigo-500/30 text-[11px]">
              <span className="text-indigo-200">
                Detected ${detectedCustomFields.length} <code>Label: Value</code> form fields in this scan.
              </span>
              <button
                type="button"
                onClick=${() => onCreateCustomFromScan(detectedCustomFields)}
                className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1"
              >
                <${FilePlus2} className="w-3.5 h-3.5" /> Create Custom Form from Scan
              </button>
            </div>
          `}

          ${showRawText &&
          rawOcrText &&
          html`
            <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto">
              ${rawOcrText}
            </pre>
          `}
        </div>
      `}
    </section>
  `;
}
