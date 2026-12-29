import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import { AppLanguage } from "../types/healthcare";
import { PendingConfirmationView } from "../types/liveVoice";

interface ExtractedMedicine {
  name: string;
  dosage: string;
  schedule: string;
  timeLabel?: string;
  instructionsEn?: string;
  instructionsTe?: string;
  uncertain: boolean;
  uncertaintyNote?: string;
}

interface AnalysisResult {
  doctorOrClinic?: string;
  summaryEn: string;
  summaryTe: string;
  medicines: ExtractedMedicine[];
  medicalTerms?: Array<{ term: string; meaningEn: string; meaningTe: string }>;
  durationMs: number;
  confirmation?: PendingConfirmationView;
}

interface MedicalDocumentViewProps {
  language: AppLanguage;
  onConfirmAction: (id: string) => Promise<void>;
  onCancelAction: (id: string) => Promise<void>;
  onStateChanged: () => void;
}

// Generate a clean fictional prescription image via HTML canvas for instant Hackathon Demo Scenario 3 testing
function generateDemoPrescriptionDataUrl(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 520;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#102744";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 724, 484);

  ctx.fillStyle = "#102744";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("Mangalagiri Primary Health Centre (DEMO)", 46, 68);
  ctx.font = "15px sans-serif";
  ctx.fillStyle = "#475569";
  ctx.fillText("Dr. Srinivasa Rao, MBBS · Guntur District · Sample Fictional Prescription", 46, 94);
  ctx.fillText("Patient: Suresh Reddy (Demo) · Date: 29 Dec 2026", 46, 126);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(46, 146);
  ctx.lineTo(714, 146);
  ctx.stroke();

  ctx.fillStyle = "#c6283a";
  ctx.font = "bold 22px serif";
  ctx.fillText("Rx", 46, 188);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("1. Tab. Paracetamol 500 mg", 68, 228);
  ctx.font = "16px sans-serif";
  ctx.fillText("1-0-1 after food for 3 days (Fever / Body pain)", 92, 256);

  ctx.font = "bold 19px sans-serif";
  ctx.fillText("2. Cap. Amoxycillin 250 mg", 68, 308);
  ctx.font = "16px sans-serif";
  ctx.fillText("1-1-1 after food for 5 days", 92, 336);

  // Deliberately faint/uncertain line so the OCR agent highlights uncertainty for human verification!
  ctx.fillStyle = "#64748b";
  ctx.font = "italic 18px sans-serif";
  ctx.fillText("3. Tab. Cetirizine ? mg (faint handwriting) — 0-0-1 night x 5 days", 68, 388);

  ctx.fillStyle = "#102744";
  ctx.font = "14px sans-serif";
  ctx.fillText("Follow-up: Revisit PHC if fever continues beyond 3 days. Keep hydrated (ORS).", 46, 448);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "12px sans-serif";
  ctx.fillText("DEMO SAMPLE FOR HACKATHON TESTING — NOT A REAL PRESCRIPTION", 46, 480);

  return canvas.toDataURL("image/png");
}

export const MedicalDocumentView: React.FC<MedicalDocumentViewProps> = ({
  language,
  onConfirmAction,
  onCancelAction,
  onStateChanged,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("image/png");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<"idle" | "busy" | "confirmed" | "cancelled">("idle");

  const runAnalysis = async (dataUrl: string, mime: string) => {
    setError(null);
    setResult(null);
    setConfirmState("idle");
    setPreviewUrl(dataUrl);
    setMimeType(mime);
    setAnalyzing(true);

    try {
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      const res = await fetch("/api/documents/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: mime, language }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Document analysis failed.");
      setResult(data as AnalysisResult);
      onStateChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze prescription image.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please upload a PNG, JPG, or WebP prescription photo.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        void runAnalysis(reader.result, file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunDemoScenario = () => {
    const url = generateDemoPrescriptionDataUrl();
    if (url) void runAnalysis(url, "image/png");
  };

  const handleConfirm = async () => {
    if (!result?.confirmation) return;
    setConfirmState("busy");
    try {
      await onConfirmAction(result.confirmation.id);
      setConfirmState("confirmed");
      onStateChanged();
    } catch {
      setConfirmState("idle");
      setError("Could not confirm medicine reminders.");
    }
  };

  const handleCancel = async () => {
    if (!result?.confirmation) return;
    setConfirmState("busy");
    await onCancelAction(result.confirmation.id);
    setConfirmState("cancelled");
    onStateChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-crimson-600">
            Medical Document Agent → Medicine Management Agent
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1 tracking-tight">
            {language === "te" ? "ప్రిస్క్రిప్షన్ OCR & వివరణ" : "Prescription Intelligence"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {language === "te"
              ? "ప్రిస్క్రిప్షన్ ఫోటో అప్‌లోడ్ చేయండి. స్పష్టంగా లేని సమాచారాన్ని హైలైట్ చేసి మీ నిర్ధారణ తర్వాతే రిమైండర్లు సృష్టిస్తాం."
              : "Upload a prescription image for Gemini OCR extraction, uncertainty flagging, bilingual explanation, and verified medicine reminders."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRunDemoScenario}
            disabled={analyzing}
            className="min-h-[42px] px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            Demo 3 · Sample Prescription
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={analyzing}
            className="min-h-[42px] px-4 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{language === "te" ? "ఫోటో అప్‌లోడ్" : "Upload Image"}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-crimson-50 border border-crimson-200 px-4 py-3 text-sm text-crimson-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Image Preview */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="font-display font-semibold text-sm text-navy-900 mb-3">
            Uploaded Document ({mimeType})
          </h2>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Prescription document preview"
              className="w-full rounded-xl border border-slate-200 object-contain max-h-[420px] bg-slate-50"
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-16 px-6 text-center">
              <FileText className="w-9 h-9 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-navy-900">
                No document uploaded yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Upload a photo or tap <strong>Demo 3 · Sample Prescription</strong> above to test live OCR extraction.
              </p>
            </div>
          )}
        </div>

        {/* Extracted Result */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="font-display font-semibold text-[16px] text-navy-900">
              OCR Extraction & Human Verification
            </h2>
            {result && (
              <span className="text-xs text-slate-500 tabular-nums">
                {result.durationMs}ms · Gemini Vision
              </span>
            )}
          </div>

          {analyzing && (
            <div className="py-12 text-center text-sm text-slate-600 inline-flex flex-col items-center w-full gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-crimson-600" />
              <span>Extracting medicines, dosages, and uncertain handwriting...</span>
            </div>
          )}

          {!analyzing && !result && (
            <p className="text-sm text-slate-500 py-10 text-center">
              Extracted medicines, bilingual explanations, and uncertainty warnings will appear here.
            </p>
          )}

          {result && (
            <>
              <div className="space-y-1.5 text-sm">
                <p className="text-navy-900 font-medium">{result.summaryEn}</p>
                <p className="text-slate-600">{result.summaryTe}</p>
              </div>

              <ul className="divide-y divide-slate-100">
                {result.medicines.map((med, i) => (
                  <li key={i} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[15px] text-navy-900">
                          {med.name} · <span className="font-normal text-slate-600">{med.dosage}</span>
                        </p>
                        <p className="text-xs text-slate-600 mt-1 tabular-nums">
                          {med.schedule} {med.timeLabel ? `(${med.timeLabel})` : ""}
                        </p>
                        {med.instructionsEn && (
                          <p className="text-xs text-slate-600 mt-1">{med.instructionsEn}</p>
                        )}
                        {med.instructionsTe && (
                          <p className="text-xs text-slate-500 mt-0.5">{med.instructionsTe}</p>
                        )}
                      </div>
                      {med.uncertain && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 shrink-0">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Verify
                        </span>
                      )}
                    </div>
                    {med.uncertain && med.uncertaintyNote && (
                      <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        Uncertainty highlighted: {med.uncertaintyNote}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              {result.medicalTerms && result.medicalTerms.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-navy-900 mb-2">
                    Simple Bilingual Explanations
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {result.medicalTerms.map((term, i) => (
                      <li key={i}>
                        <strong className="text-navy-900">{term.term}:</strong> {term.meaningEn} /{" "}
                        {term.meaningTe}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.confirmation && (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 max-w-sm">
                    {confirmState === "confirmed"
                      ? "Verified reminders have been created in your demo medicine schedule."
                      : confirmState === "cancelled"
                        ? "Reminder creation cancelled."
                        : "Confirm only after verifying uncertain items with your doctor or pharmacist."}
                  </p>

                  {confirmState !== "confirmed" && confirmState !== "cancelled" ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCancel()}
                        disabled={confirmState === "busy"}
                        className="min-h-[40px] px-4 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirm()}
                        disabled={confirmState === "busy"}
                        className="min-h-[40px] px-4 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {confirmState === "busy" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        Confirm & Create Reminders (Demo)
                      </button>
                    </div>
                  ) : confirmState === "confirmed" ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <Check className="w-4 h-4" />
                      Created in Medicine Module
                    </span>
                  ) : null}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
