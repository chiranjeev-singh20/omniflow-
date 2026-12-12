# OMNI FLOW — Zero-npm CV Document Scanner (Web + Android Studio App)

Pure browser ES-module app (**no `npm`, no `node_modules`, no build step**) packaged with a native **Android Studio** Gradle project (`android/`).

## 1. Open & Build in Android Studio (No `npm` Needed)
1. Open **Android Studio** and choose **File > Open**.
2. Select **`c:\Users\user\Music\OMNIFLOW\android`**.
3. Wait for Gradle sync to finish, then select an Emulator or USB-debugging Android phone and click **Run ▶** (or **Build > Build APK(s)** to export an `.apk`).
4. If you ever edit `index.html` or `src/`, run `.\sync-android.ps1` in PowerShell to update `android/app/src/main/assets/www/`.

## 2. Run Locally in Browser (No `npm` / No Node.js)
Double-click **`start.bat`** (or run `.\serve.ps1` in PowerShell) to open `http://127.0.0.1:5173/` (or the next free port) in your browser.

## Core Features
- **In-App CV Document Scanner** (`src/utils/cvPipeline.js`, `src/components/CvDocScanner.js`):
  - Live camera viewfinder (`getUserMedia`) with real-time Sobel edge detection, document bounding box lock, brightness & Laplacian sharpness checks, and auto-capture.
  - CV preprocessing in RAM: rotation (`0°`/`90°`/`180°`/`270°`), auto-crop, sharpening, and filter modes (`Adaptive B&W`, `High Contrast`, `Original`).
  - Supports live camera frames, mobile camera photos, uploaded images, PDFs (`pdfjs-dist` text layer + scanned-page CV/OCR fallback), and `.txt`/`.csv`/`.json` files via `tesseract.js` (`eng`, `eng+hin`, `eng+kan`).
- **Smart Form Auto-Fill, Custom Forms & HITL Review** (`src/utils/ocrExtractor.js`, `src/components/FormReviewPanel.js`, `src/components/CustomFormModal.js`):
  - Multi-document checklist & field merge across sequential scans.
  - Create custom form templates manually or auto-detect `Label: Value` fields from any scanned form.
  - Field provenance badges (`CV+OCR`, `Voice`, `Manual`), Speech-to-Text dictation, audio readback summary, PII masking, and duplicate 12-digit ID detection.
- **HITL Queue, Export & Print** (`src/components/HitlQueue.js`):
  - Search and filter (`All` / `Needs Review` / `Completed`), export masked/unmasked CSV or JSON, and print/save official PDF application summaries.
- **Voice Guidance & Zero-Storage Privacy Log** (`src/components/PrivacyLog.js`):
  - Multi-language voice guidance (`en-IN`, `hi-IN`, `kn-IN`) via Web Speech API and consent-gated scanning.
  - Raw images/documents stay strictly in temporary RAM and are purged immediately.
