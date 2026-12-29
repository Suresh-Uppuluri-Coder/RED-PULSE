import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import {
  cancelPendingConfirmation,
  executeConfirmedAction,
  executeHealthcareTool,
  HEALTHCARE_TOOL_DECLARATIONS,
  INTERACTIONS_ORCHESTRATOR_TOOLS,
  buildOrchestratorSystemInstruction,
} from "./server/healthcareTools.ts";
import {
  computeProactiveAlerts,
  createPendingConfirmation,
  getDemoDb,
  recordAgentEvent,
  resetDemoDb,
} from "./server/demoStore.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const TEXT_MODEL = "gemini-3.5-flash-lite";
const LIVE_MODEL = "gemini-4-live";
const TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
const TTS_MODEL = "gemini-3.8-flash-lite-tts";
const ALLOWED_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon"]);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function sanitizeErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || "Unknown server error");
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid")) {
    return { status: 400, message: "GEMINI_API_KEY appears invalid. Please verify it in Settings > Secrets." };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return { status: 403, message: "Access denied by Gemini API. Check your key permissions in Settings > Secrets." };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429") || raw.includes("Rate limit exceeded")) {
    const retryMatch = raw.match(/retry in ([\w\s]+?)(?:\s+or\s+|\.)/i);
    const retryHint = retryMatch ? ` Retry in ${retryMatch[1].trim()}` : " Please wait briefly";
    return {
      status: 429,
      message: `Gemini API rate limit reached for ${TEXT_MODEL}.${retryHint} or select a billing-enabled API key in Settings > Secrets.`,
    };
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE") || raw.includes("high demand")) {
    return { status: 503, message: "The AI service is temporarily experiencing high demand. Please retry in a few seconds." };
  }
  if (raw.includes("abort") || raw.includes("timeout") || raw.includes("ETIMEDOUT")) {
    return { status: 504, message: "Request timed out. Please retry." };
  }
  return { status: 500, message: raw.slice(0, 180) || "Unable to complete request right now." };
}

function isMissingApiKey(): boolean {
  return !process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.trim() === "";
}

function writeSse(res: express.Response, event: string, data: Record<string, unknown>) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function normalizeLang(val: unknown): "auto" | "en" | "te" | "tenglish" {
  return val === "en" || val === "te" || val === "tenglish" ? val : "auto";
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Load public Firebase identifiers (projectId/databaseId only — no secrets)
  let firebaseMeta = { configured: false, projectId: "", firestoreDatabaseId: "" };
  try {
    const cfgPath = path.resolve(__dirname, "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      firebaseMeta = {
        configured: Boolean(cfg.projectId && cfg.firestoreDatabaseId),
        projectId: cfg.projectId || "",
        firestoreDatabaseId: cfg.firestoreDatabaseId || "",
      };
    }
  } catch {
    firebaseMeta = { configured: false, projectId: "", firestoreDatabaseId: "" };
  }

  // ── Health & Diagnostics Status (Integrated Node.js Runtime) ────────────────
  app.get("/api/health", (_req, res) => {
    const db = getDemoDb();
    res.json({
      ok: true,
      service: "RED PULSE AI",
      runtime: "nodejs",
      nodeVersion: process.version,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      store: {
        status: "online",
        type: "nodejs_demo_store",
        facilitiesCount: db.facilities.length,
        bloodBanksCount: db.bloodBanks.length,
        maternalCount: db.maternalRecords.length,
        vaccinationsCount: db.vaccinations.length,
        ashaTasksCount: db.ashaTasks.length,
        medicinesCount: db.medicines.length,
        bloodRequestsCount: db.bloodRequests.length,
        agentEventsCount: db.agentEvents.length,
      },
      ai: {
        configured: !isMissingApiKey(),
        textModel: TEXT_MODEL,
        liveModel: LIVE_MODEL,
      },
      database: {
        firestoreProvisioned: firebaseMeta.configured,
        projectId: firebaseMeta.projectId,
        firestoreDatabaseId: firebaseMeta.firestoreDatabaseId,
      },
    });
  });

  // On-demand live Gemini API connectivity verification (avoids burning quota on polling)
  app.get("/api/health/ai", async (_req, res) => {
    if (isMissingApiKey()) {
      res.status(503).json({
        ok: false,
        model: TEXT_MODEL,
        latencyMs: 0,
        error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const interaction = await ai.interactions.create({
        model: TEXT_MODEL,
        input: "Respond with only the word READY.",
        generation_config: { thinking_level: "minimal" },
        store: false,
      });
      res.json({
        ok: true,
        model: TEXT_MODEL,
        latencyMs: Date.now() - startedAt,
        reply: (interaction.output_text || "").trim().slice(0, 40),
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({
        ok: false,
        model: TEXT_MODEL,
        latencyMs: Date.now() - startedAt,
        error: message,
        checkedAt: new Date().toISOString(),
      });
    }
  });

  app.get("/api/live/status", (_req, res) => {
    res.json({
      geminiConfigured: !isMissingApiKey(),
      textModel: TEXT_MODEL,
      liveModel: LIVE_MODEL,
      transcribeModel: TRANSCRIBE_MODEL,
      ttsModel: TTS_MODEL,
      websocketPath: "/api/live/ws",
      firestoreConfigured: firebaseMeta.configured,
      backendMode: "nodejs_integrated",
      protocolVersion: "2.0",
      supportedLanguages: ["en", "te", "tenglish"],
      audioSpec: {
        inputSampleRate: 16000,
        outputSampleRate: 24000,
        encoding: "pcm_s16le",
      },
      authMode: "backend_mediated_ws",
    });
  });

  // ── Unified Demo Store State + Proactive Intelligence Alerts ────────────────
  app.get("/api/state", (_req, res) => {
    const db = getDemoDb();
    res.json({
      isDemo: true,
      backendMode: "nodejs_integrated",
      firestoreConfigured: firebaseMeta.configured,
      ...db,
      proactiveAlerts: computeProactiveAlerts(),
    });
  });

  app.post("/api/demo/reset", (_req, res) => {
    const db = resetDemoDb();
    res.json({
      ok: true,
      isDemo: true,
      ...db,
      proactiveAlerts: computeProactiveAlerts(),
    });
  });

  app.post("/api/confirmations/:id/confirm", (req, res) => {
    const result = executeConfirmedAction(String(req.params.id || ""));
    if (!result.ok) {
      res.status(404).json({ error: result.message });
      return;
    }
    res.json({
      ...result,
      proactiveAlerts: computeProactiveAlerts(),
      state: getDemoDb(),
    });
  });

  app.post("/api/confirmations/:id/cancel", (req, res) => {
    const ok = cancelPendingConfirmation(String(req.params.id || ""));
    if (!ok) {
      res.status(404).json({ error: "Confirmation not found or already closed." });
      return;
    }
    res.json({ ok: true });
  });

  // Integrated Node.js REST tool route for healthcare modules
  app.post("/api/v1/tools/:toolName", async (req, res) => {
    const toolName = String(req.params.toolName || "").trim();
    const args =
      req.body && typeof req.body.arguments === "object" && req.body.arguments !== null
        ? (req.body.arguments as Record<string, unknown>)
        : {};
    try {
      const result = await executeHealthcareTool(toolName, args, {
        channel: "workflow",
        userRequest: `API call: ${toolName}`,
      });
      res.json(result);
    } catch (err) {
      console.error(`[/api/v1/tools/${toolName}] error:`, err);
      res.status(500).json({ error: "Unable to execute healthcare module request." });
    }
  });

  // ── Phase 1 & 3: Streaming Master Agent Orchestrator (SSE) ─────────────────
  app.post("/api/chat/stream", async (req, res) => {
    if (isMissingApiKey()) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      message?: string;
      language?: "auto" | "en" | "te" | "tenglish";
      history?: Array<{ role: "user" | "assistant"; text: string }>;
      context?: { district?: string; userRole?: string };
    };

    const userMessage = typeof body.message === "string" ? body.message.trim() : "";
    if (!userMessage) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const startedAt = Date.now();
    let firstTokenAt: number | null = null;
    let totalToolDurationMs = 0;

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const languagePref = normalizeLang(body.language);
    const district = String(body.context?.district || "Guntur").slice(0, 64);
    const userRole = String(body.context?.userRole || "Citizen").slice(0, 48);
    const systemInstruction = buildOrchestratorSystemInstruction(languagePref, district, userRole);

    // Compact sliding history (last 6 turns only — avoids bloating context latency!)
    const compactHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter((h) => h && typeof h.text === "string" && h.text.trim())
          .map((h) => ({
            type: h.role === "user" ? ("user_input" as const) : ("model_output" as const),
            content: [{ type: "text" as const, text: h.text.trim().slice(0, 500) }],
          }))
      : [];

    let clientAborted = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientAborted = true;
      }
    });

    writeSse(res, "meta", {
      model: TEXT_MODEL,
      startedAt,
      language: languagePref,
    });

    try {
      const turnInput: Array<Record<string, unknown>> = [
        ...compactHistory,
        { type: "user_input", content: [{ type: "text", text: userMessage }] },
      ];

      let roundInput = turnInput;
      let completedText = "";

      for (let round = 0; round < 3; round++) {
        if (clientAborted) break;

        const stepBuilders = new Map<
          number,
          {
            type: string;
            id?: string;
            name?: string;
            rawArgs: string;
            argsObj: Record<string, unknown>;
            signature?: string;
            textParts: string[];
          }
        >();

        let stream: AsyncIterable<unknown>;
        try {
          stream = await ai.interactions.create({
            model: TEXT_MODEL,
            input: roundInput as never,
            system_instruction: systemInstruction,
            tools: INTERACTIONS_ORCHESTRATOR_TOOLS as never,
            generation_config: {
              thinking_level: "minimal",
            },
            stream: true,
            store: false,
          });
        } catch (firstErr) {
          const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
          const isTransient = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand");
          if (!isTransient || clientAborted) throw firstErr;
          await new Promise((r) => setTimeout(r, 1200));
          if (clientAborted) break;
          stream = await ai.interactions.create({
            model: TEXT_MODEL,
            input: roundInput as never,
            system_instruction: systemInstruction,
            tools: INTERACTIONS_ORCHESTRATOR_TOOLS as never,
            generation_config: {
              thinking_level: "minimal",
            },
            stream: true,
            store: false,
          });
        }

        for await (const rawEvent of stream) {
          if (clientAborted) break;
          const event = rawEvent as unknown as Record<string, unknown>;
          const eventType = String(event.event_type || "");
          const idx = typeof event.index === "number" ? event.index : -1;

          if (eventType === "step.start" && event.step && typeof event.step === "object") {
            const s = event.step as Record<string, unknown>;
            stepBuilders.set(idx, {
              type: String(s.type || ""),
              id: typeof s.id === "string" ? s.id : undefined,
              name: typeof s.name === "string" ? s.name : undefined,
              rawArgs: "",
              argsObj:
                s.arguments && typeof s.arguments === "object"
                  ? (s.arguments as Record<string, unknown>)
                  : {},
              textParts: [],
            });
          } else if (eventType === "step.delta" && event.delta && typeof event.delta === "object") {
            const delta = event.delta as Record<string, unknown>;
            const builder = stepBuilders.get(idx);

            if (delta.type === "text" && typeof delta.text === "string" && delta.text) {
              if (firstTokenAt === null) firstTokenAt = Date.now();
              completedText += delta.text;
              if (builder) builder.textParts.push(delta.text);
              writeSse(res, "delta", { text: delta.text });
            } else if (
              delta.type === "arguments_delta" &&
              typeof delta.arguments === "string" &&
              builder
            ) {
              builder.rawArgs += delta.arguments;
            } else if (typeof delta.signature === "string" && builder) {
              builder.signature = (builder.signature || "") + delta.signature;
            }
          }
        }

        // Convert accumulated steps into replay-safe Interaction steps & extract tool calls
        const finalizedSteps: Array<Record<string, unknown>> = [];
        const collectedToolCalls: Array<{
          id: string;
          name: string;
          arguments: Record<string, unknown>;
        }> = [];

        const ordered = Array.from(stepBuilders.entries()).sort((a, b) => a[0] - b[0]);
        for (const [, b] of ordered) {
          if (b.type === "thought") {
            const thoughtStep: Record<string, unknown> = { type: "thought" };
            if (b.signature) thoughtStep.signature = b.signature;
            finalizedSteps.push(thoughtStep);
          } else if (b.type === "function_call" && b.name) {
            let parsedArgs = b.argsObj;
            if (b.rawArgs.trim()) {
              try {
                parsedArgs = JSON.parse(b.rawArgs) as Record<string, unknown>;
              } catch {
                parsedArgs = b.argsObj;
              }
            }
            const callId = b.id || `call-${Date.now()}`;
            finalizedSteps.push({
              type: "function_call",
              id: callId,
              name: b.name,
              arguments: parsedArgs,
            });
            collectedToolCalls.push({ id: callId, name: b.name, arguments: parsedArgs });
          } else if (b.type === "model_output" && b.textParts.length > 0) {
            finalizedSteps.push({
              type: "model_output",
              content: [{ type: "text", text: b.textParts.join("") }],
            });
          }
        }

        if (clientAborted || collectedToolCalls.length === 0) {
          break;
        }

        // Execute independent healthcare agent tools in parallel
        const toolResults = await Promise.all(
          collectedToolCalls.map(async (call) => {
            const executed = await executeHealthcareTool(call.name, call.arguments, {
              channel: "text",
              userRequest: userMessage,
            });
            totalToolDurationMs += executed.durationMs;

            writeSse(res, "tool_event", {
              agentName: executed.agentName,
              toolName: call.name,
              title: executed.title,
              summary: executed.summary,
              routeToSection: executed.routeToSection,
              source: executed.source,
              durationMs: executed.durationMs,
              confirmation: executed.confirmation,
              event: executed.event,
            });

            return {
              type: "function_result" as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(executed.response),
            };
          })
        );

        roundInput = [...roundInput, ...finalizedSteps, ...toolResults];
      }

      if (!clientAborted) {
        const totalMs = Date.now() - startedAt;
        const ttftMs = firstTokenAt !== null ? firstTokenAt - startedAt : totalMs;
        writeSse(res, "done", {
          ttftMs,
          toolDurationMs: totalToolDurationMs,
          totalMs,
          textLength: completedText.length,
        });
        res.end();
      }
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      if (status === 429) {
        console.warn("[/api/chat/stream] rate limited:", message);
      } else {
        console.error("[/api/chat/stream] error:", err);
      }
      if (!clientAborted) {
        writeSse(res, "error", { message });
        res.end();
      }
    }
  });

  // Backward-compatible non-streaming chat endpoint using the same fast model
  app.post("/api/chat", async (req, res) => {
    if (isMissingApiKey()) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      message?: string;
      language?: "auto" | "en" | "te" | "tenglish";
      context?: { district?: string; userRole?: string };
    };
    const userMessage = typeof body.message === "string" ? body.message.trim() : "";
    if (!userMessage) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const startedAt = Date.now();
    try {
      const interaction = await ai.interactions.create({
        model: TEXT_MODEL,
        input: userMessage,
        system_instruction: buildOrchestratorSystemInstruction(
          normalizeLang(body.language),
          String(body.context?.district || "Guntur"),
          String(body.context?.userRole || "Citizen")
        ),
        generation_config: { thinking_level: "minimal" },
        store: false,
      });

      res.json({
        reply: (interaction.output_text || "").trim(),
        detectedLanguage: normalizeLang(body.language) === "auto" ? "en" : normalizeLang(body.language),
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // ── Medical Document Agent: Real Gemini Multimodal OCR + Uncertainty Flags ─
  app.post("/api/documents/analyze", async (req, res) => {
    if (isMissingApiKey()) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      imageBase64?: string;
      mimeType?: string;
      language?: "en" | "te";
    };

    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    if (!imageBase64) {
      res.status(400).json({ error: "Prescription image data is required." });
      return;
    }

    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.startsWith("image/")
        ? body.mimeType
        : "image/png";

    const startedAt = Date.now();
    try {
      const interaction = await ai.interactions.create({
        model: TEXT_MODEL,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: "text",
            text:
              "You are the RED PULSE AI Medical Document Agent. Carefully read this prescription or medical report. Extract each medicine name, dosage, timing/schedule, and instructions. Mark uncertain=true if handwriting or dose is unclear or blurry. Never invent medicines or dosages not visible in the image. Provide clear explanations in simple English and simple Telugu.",
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              doctorOrClinic: { type: "string" },
              summaryEn: { type: "string" },
              summaryTe: { type: "string" },
              medicines: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    dosage: { type: "string" },
                    schedule: { type: "string" },
                    timeLabel: { type: "string" },
                    instructionsEn: { type: "string" },
                    instructionsTe: { type: "string" },
                    uncertain: { type: "boolean" },
                    uncertaintyNote: { type: "string" },
                  },
                  required: ["name", "dosage", "schedule", "uncertain"],
                },
              },
              medicalTerms: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    term: { type: "string" },
                    meaningEn: { type: "string" },
                    meaningTe: { type: "string" },
                  },
                  required: ["term", "meaningEn", "meaningTe"],
                },
              },
            },
            required: ["summaryEn", "summaryTe", "medicines"],
          },
        },
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}") as {
        doctorOrClinic?: string;
        summaryEn?: string;
        summaryTe?: string;
        medicines?: Array<{
          name: string;
          dosage: string;
          schedule: string;
          timeLabel?: string;
          instructionsEn?: string;
          instructionsTe?: string;
          uncertain: boolean;
          uncertaintyNote?: string;
        }>;
        medicalTerms?: Array<{ term: string; meaningEn: string; meaningTe: string }>;
      };

      const extractedMeds = Array.isArray(parsed.medicines) ? parsed.medicines : [];
      const durationMs = Date.now() - startedAt;

      const confirmation =
        extractedMeds.length > 0
          ? createPendingConfirmation({
              actionType: "create_medicine_reminders",
              agentName: "Medical Document Agent → Medicine Agent",
              title: `Verify & Add ${extractedMeds.length} Medicine Reminder(s)`,
              summary: parsed.doctorOrClinic || "Extracted from uploaded prescription (requires human verification)",
              details: {
                medicines: extractedMeds.map((m) => ({
                  name: m.name,
                  dosage: m.dosage,
                  schedule: m.schedule,
                  timeLabel: m.timeLabel || "08:00 AM",
                })),
              },
            })
          : undefined;

      const event = recordAgentEvent({
        userRequest: "Uploaded prescription image for OCR extraction",
        channel: "document",
        agentName: "Medical Document Agent",
        toolName: "analyze_prescription_ocr",
        dataSource: "demo_store",
        status: confirmation ? "awaiting_confirmation" : "completed",
        durationMs,
        confirmationRequired: Boolean(confirmation),
        resultSummary: `Extracted ${extractedMeds.length} medicine(s) (${extractedMeds.filter((m) => m.uncertain).length} flagged uncertain)`,
        followUpStatus: confirmation ? "Awaiting human verification" : "No medicines detected",
        isDemo: true,
        timeline: [
          { step: "Request received", state: "done" },
          { step: "Intent identified", state: "done" },
          { step: "Tool selected", state: "done" },
          { step: "Records retrieved", state: "done" },
          { step: "Confirmation requested", state: confirmation ? "pending" : "done" },
          { step: "Action executed", state: "pending" },
          { step: "Result verified", state: "pending" },
        ],
      });

      res.json({
        ...parsed,
        medicines: extractedMeds,
        durationMs,
        confirmation,
        event,
      });
    } catch (err) {
      console.error("[/api/documents/analyze] error:", err);
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // ── Voice Transcription & TTS Fallback Routes ───────────────────────────────
  app.post("/api/transcribe", async (req, res) => {
    if (isMissingApiKey()) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      audioBase64?: string;
      mimeType?: string;
      language?: "auto" | "en" | "te" | "tenglish";
    };

    const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
    if (!audioBase64) {
      res.status(400).json({ error: "Audio data is required." });
      return;
    }

    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.startsWith("audio/")
        ? body.mimeType.split(";")[0]
        : "audio/webm";

    try {
      const interaction = await audioAi.interactions.create({
        model: TRANSCRIBE_MODEL,
        input: [
          { type: "audio", data: audioBase64, mime_type: mimeType },
          {
            type: "text",
            text: "Transcribe this short healthcare voice message verbatim in the script spoken (Telugu, English, or Tenglish). Return only the spoken words.",
          },
        ],
        store: false,
      });
      res.json({ transcript: (interaction.output_text || "").trim() });
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/tts", async (req, res) => {
    if (isMissingApiKey()) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as { text?: string; language?: "en" | "te" | "tenglish" };
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 1000) : "";
    if (!text) {
      res.status(400).json({ error: "Text is required." });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: TTS_MODEL,
        input: [
          {
            type: "text",
            text,
            annotations: [
              { type: "speech_metadata", style: "Warm, calm, clear healthcare assistant" },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [{ language: body.language === "te" ? "te-IN" : "en-IN", voice: "Kore" }],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "No audio returned by voice synthesizer." });
        return;
      }
      res.json({ audioBase64: audio.data, mimeType: audio.mime_type || "audio/wav" });
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // ── Vite Dev / Production Static Serving ────────────────────────────────────
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  // ── Phase 2: Gemini Live Native Audio WebSocket Bridge ─────────────────────
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (reqUrl.pathname === "/api/live/ws") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
  });

  wss.on("connection", async (clientWs: WebSocket, req: http.IncomingMessage) => {
    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    if (isMissingApiKey()) {
      safeSend({
        type: "error",
        code: "MISSING_API_KEY",
        message: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable Gemini Live voice.",
      });
      clientWs.close(1011, "Missing GEMINI_API_KEY");
      return;
    }

    const reqUrl = new URL(req.url || "/api/live/ws", `http://${req.headers.host || "localhost"}`);
    const languagePref = normalizeLang(reqUrl.searchParams.get("language"));
    const rawVoice = reqUrl.searchParams.get("voice") || "Kore";
    const voiceName = ALLOWED_VOICES.has(rawVoice) ? rawVoice : "Kore";
    const district = (reqUrl.searchParams.get("district") || "Guntur").slice(0, 64);
    const userRole = (reqUrl.searchParams.get("role") || "Citizen").slice(0, 48);

    let closed = false;
    let lastTranscriptText = "";
    let sessionRef: {
      sendRealtimeInput: (params: Record<string, unknown>) => void;
      sendToolResponse: (params: Record<string, unknown>) => void;
      sendContextUpdate: (params: Record<string, unknown>) => void;
      close: () => void;
    } | null = null;

    const closeSession = () => {
      if (closed) return;
      closed = true;
      try {
        sessionRef?.close();
      } catch {
        // Ignore
      }
      sessionRef = null;
    };

    try {
      const session = await liveAi.live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: HEALTHCARE_TOOL_DECLARATIONS }],
          systemInstruction: buildOrchestratorSystemInstruction(languagePref, district, userRole),
        },
        callbacks: {
          onopen: () => {
            safeSend({
              type: "ready",
              model: LIVE_MODEL,
              backendMode: "gemini_live_bridge",
            });
          },
          onmessage: (message: LiveServerMessage) => {
            const sc = message.serverContent;
            if (sc?.inputTranscription?.text) {
              lastTranscriptText += sc.inputTranscription.text;
              safeSend({ type: "input_transcript", text: sc.inputTranscription.text });
            }
            if (sc?.outputTranscription?.text) {
              safeSend({ type: "output_transcript", text: sc.outputTranscription.text });
            }

            const parts = sc?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                safeSend({ type: "audio", data: part.inlineData.data, sampleRate: 24000 });
              }
            }

            if (sc?.interrupted) {
              safeSend({ type: "interrupted" });
            }

            if (sc?.turnComplete) {
              lastTranscriptText = "";
              safeSend({ type: "turn_complete" });
            }

            const calls = message.toolCall?.functionCalls ?? [];
            if (calls.length > 0) {
              void (async () => {
                const responses = await Promise.all(
                  calls.map(async (call) => {
                    const callName = call.name || "";
                    const callArgs = (call.args || {}) as Record<string, unknown>;
                    const executed = await executeHealthcareTool(callName, callArgs, {
                      channel: "voice",
                      userRequest: lastTranscriptText.trim() || callName,
                    });
                    safeSend({
                      type: "tool_event",
                      agentName: executed.agentName,
                      toolName: callName,
                      title: executed.title,
                      summary: executed.summary,
                      routeToSection: executed.routeToSection,
                      source: executed.source,
                      durationMs: executed.durationMs,
                      confirmation: executed.confirmation,
                      payload: executed.response,
                      event: executed.event,
                    });
                    return { id: call.id, name: call.name, response: executed.response };
                  })
                );

                if (!closed && sessionRef) {
                  sessionRef.sendToolResponse({ functionResponses: responses });
                }
              })();
            }
          },
          onerror: (event: ErrorEvent) => {
            console.error("[/api/live/ws] error:", event.message);
            safeSend({
              type: "error",
              code: "LIVE_SESSION_ERROR",
              message: event.message || "Gemini Live connection error.",
            });
            closeSession();
          },
          onclose: (event: CloseEvent) => {
            if (!closed) {
              closed = true;
              if (event.code && event.code !== 1000 && event.code !== 1005) {
                safeSend({
                  type: "error",
                  code: `WS_${event.code}`,
                  message: event.reason || `Live voice session closed (code ${event.code}).`,
                });
              } else {
                safeSend({ type: "session_closed" });
              }
            }
          },
        },
      });

      sessionRef = session as unknown as typeof sessionRef;
    } catch (err) {
      console.error("[/api/live/ws] connect failed:", err);
      const { message } = sanitizeErrorMessage(err);
      safeSend({ type: "error", code: "LIVE_CONNECT_FAILED", message });
      clientWs.close(1011, "Live connect failed");
      return;
    }

    clientWs.on("message", (raw) => {
      if (closed || !sessionRef) return;
      let msg: {
        type?: string;
        data?: string;
        text?: string;
        language?: "auto" | "en" | "te" | "tenglish";
      };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      try {
        if (msg.type === "audio" && typeof msg.data === "string" && msg.data.length > 0) {
          sessionRef.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
          sessionRef.sendRealtimeInput({ text: msg.text.trim() });
        } else if (msg.type === "language" && msg.language) {
          sessionRef.sendContextUpdate({
            systemInstruction: buildOrchestratorSystemInstruction(
              normalizeLang(msg.language),
              district,
              userRole
            ),
          });
        } else if (msg.type === "end") {
          closeSession();
          safeSend({ type: "session_closed" });
          clientWs.close(1000, "Ended by user");
        }
      } catch (err) {
        console.error("[/api/live/ws] relay error:", err);
      }
    });

    clientWs.on("close", closeSession);
    clientWs.on("error", closeSession);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`RED PULSE AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start RED PULSE AI server:", err);
  process.exit(1);
});
