import "server-only";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleAIFileManager, FileState } from "@google/generative-ai/server";
import Groq from "groq-sdk";
import ffmpeg from "fluent-ffmpeg";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

// ── Config ────────────────────────────────────────────────────────────────────

const GEMINI_KEYS = [
  process.env.GEMINI_API_KEY,
  process.env.GEMINI_API_KEY2,
  process.env.GEMINI_API_KEY3,
].filter(Boolean) as string[];

// Model list — each has its own independent daily quota on the free tier
const GEMINI_MODELS = [
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite-preview-02-05",
  "gemini-1.5-flash",
  "gemini-1.5-flash-8b",
];

/** Files under this duration use a single key (direct). Above → chunk+distribute. */
const SHORT_THRESHOLD_SECS = 60;

/** How many seconds each chunk should be for long files (one per available key) */
const CHUNK_SECS = 55; // slightly under 60s to stay within per-minute token limits

// ── Helpers ───────────────────────────────────────────────────────────────────

function mimeToExt(mimeType: string): string {
  const map: Record<string, string> = {
    "audio/mpeg": ".mp3", "audio/mp3": ".mp3",
    "audio/wav": ".wav",  "audio/wave": ".wav",
    "audio/ogg": ".ogg",  "audio/webm": ".webm",
    "audio/mp4": ".mp4",  "audio/m4a": ".m4a",
    "audio/x-m4a": ".m4a","audio/flac": ".flac",
    "video/mp4": ".mp4",  "video/webm": ".webm",
    "video/quicktime": ".mov",
  };
  return map[mimeType] ?? ".mp3";
}

function writeTempFile(buffer: Buffer, mimeType: string): string {
  const ext = mimeToExt(mimeType);
  const p = path.join(os.tmpdir(), `cz_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  fs.writeFileSync(p, buffer);
  return p;
}

function cleanupFile(p: string) {
  try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch { }
}

// ── Duration Detection ────────────────────────────────────────────────────────

function detectDuration(filePath: string): Promise<number> {
  return new Promise((resolve) => {
    ffmpeg.ffprobe(filePath, (err, meta) => {
      if (err || !meta?.format?.duration) {
        resolve(0); // If can't detect, treat as short
      } else {
        resolve(meta.format.duration);
      }
    });
  });
}

// ── Chunk Splitter ────────────────────────────────────────────────────────────

function splitAudio(
  inputPath: string,
  chunkSecs: number,
  totalSecs: number,
): Promise<string[]> {
  const numChunks = Math.ceil(totalSecs / chunkSecs);
  const outPaths: string[] = [];
  const tasks: Promise<void>[] = [];

  for (let i = 0; i < numChunks; i++) {
    const start = i * chunkSecs;
    const outPath = path.join(os.tmpdir(), `cz_chunk_${Date.now()}_${i}.mp3`);
    outPaths.push(outPath);
    tasks.push(
      new Promise((resolve, reject) => {
        ffmpeg(inputPath)
          .setStartTime(start)
          .setDuration(chunkSecs)
          .output(outPath)
          .audioCodec("libmp3lame")
          .on("end", () => resolve())
          .on("error", (err) => reject(err))
          .run();
      })
    );
  }

  return Promise.all(tasks).then(() => outPaths);
}

// ── Core: Transcribe one buffer with a specific Gemini key ───────────────────

async function geminiTranscribeBuffer(
  buffer: Buffer,
  mimeType: string,
  apiKey: string,
  keyLabel: string
): Promise<string | null> {
  const fileManager = new GoogleAIFileManager(apiKey);
  const tempPath = writeTempFile(buffer, mimeType);

  try {
    console.log(`[${keyLabel}] Uploading to Gemini File API...`);
    const upload = await fileManager.uploadFile(tempPath, {
      mimeType: mimeType.startsWith("video/") ? "audio/mp4" : mimeType,
      displayName: `cz_${Date.now()}`,
    });

    // Wait for ACTIVE state
    let file = await fileManager.getFile(upload.file.name);
    let attempts = 0;
    while (file.state === FileState.PROCESSING && attempts < 15) {
      await new Promise((r) => setTimeout(r, 2000));
      file = await fileManager.getFile(upload.file.name);
      attempts++;
    }
    cleanupFile(tempPath);

    if (file.state !== FileState.ACTIVE) {
      try { await fileManager.deleteFile(file.name); } catch { }
      return null;
    }

    // Try each model with this key
    for (const modelName of GEMINI_MODELS) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        // @ts-ignore
        const model = genAI.getGenerativeModel({ model: modelName }, { apiVersion: "v1beta" });
        const result = await model.generateContent([
          { fileData: { mimeType: file.mimeType, fileUri: file.uri } },
          { text: "Transcribe this audio accurately. Return only the transcription text, nothing else." },
        ]);
        const text = result.response.text()?.trim();
        if (text) {
          console.log(`✅ [${keyLabel}] Success with ${modelName}`);
          try { await fileManager.deleteFile(file.name); } catch { }
          return text;
        }
      } catch (err: any) {
        const msg: string = err.message ?? "";
        if (err.status === 429 || msg.includes("429") || msg.includes("quota")) {
          console.warn(`[${keyLabel}] ${modelName}: quota hit, trying next model...`);
          continue;
        }
        if (err.status === 404 || msg.includes("404")) {
          console.warn(`[${keyLabel}] ${modelName}: not available, skipping...`);
          continue;
        }
        console.error(`[${keyLabel}] ${modelName}: ${msg}`);
      }
    }

    try { await fileManager.deleteFile(file.name); } catch { }
    return null;
  } catch (err: any) {
    cleanupFile(tempPath);
    console.error(`[${keyLabel}] File upload failed: ${err.message}`);
    return null;
  }
}

// ── Strategy 1: SHORT FILE → Key #1 only ─────────────────────────────────────

async function transcribeShort(buffer: Buffer, mimeType: string): Promise<string | null> {
  if (GEMINI_KEYS.length === 0) return null;
  console.log("[Transcription] Short file → trying Key #1...");
  const result = await geminiTranscribeBuffer(buffer, mimeType, GEMINI_KEYS[0], "Key #1");
  if (result) return result;

  // Key #1 failed — try remaining keys before giving up on Gemini
  for (let i = 1; i < GEMINI_KEYS.length; i++) {
    console.log(`[Transcription] Key #1 failed → trying Key #${i + 1}...`);
    const r = await geminiTranscribeBuffer(buffer, mimeType, GEMINI_KEYS[i], `Key #${i + 1}`);
    if (r) return r;
  }
  return null;
}

// ── Strategy 2: LONG FILE → chunk + distribute across all keys ───────────────

async function transcribeLong(buffer: Buffer, mimeType: string, totalSecs: number): Promise<string | null> {
  const inputPath = writeTempFile(buffer, mimeType);

  try {
    const numChunks = Math.ceil(totalSecs / CHUNK_SECS);
    console.log(`[Transcription] Long file (${Math.round(totalSecs)}s) → ${numChunks} chunks, parallel across ${GEMINI_KEYS.length} keys...`);

    const chunkPaths = await splitAudio(inputPath, CHUNK_SECS, totalSecs);
    cleanupFile(inputPath);

    // Process chunks in parallel — round-robin across available keys
    const results = await Promise.all(
      chunkPaths.map(async (chunkPath, i) => {
        const keyIdx = i % GEMINI_KEYS.length;
        const chunkBuffer = fs.readFileSync(chunkPath);
        cleanupFile(chunkPath);
        const text = await geminiTranscribeBuffer(chunkBuffer, "audio/mpeg", GEMINI_KEYS[keyIdx], `Key #${keyIdx + 1} chunk ${i + 1}`);
        return text;
      })
    );

    const merged = results.filter(Boolean).join(" ").trim();
    return merged || null;
  } catch (err: any) {
    cleanupFile(inputPath);
    console.error("[Transcription] Chunking failed:", err.message);
    return null;
  }
}

// ── Strategy 3: GROQ FALLBACK ─────────────────────────────────────────────────

async function transcribeGroq(buffer: Buffer, mimeType: string): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    console.warn("[Groq] GROQ_API_KEY not set — skipping fallback.");
    return null;
  }
  const tempPath = writeTempFile(buffer, mimeType);
  try {
    console.log("[Groq] Transcribing via Whisper (fallback)...");
    const groq = new Groq({ apiKey: groqKey });
    const transcription = await groq.audio.transcriptions.create({
      file: fs.createReadStream(tempPath),
      model: "whisper-large-v3-turbo",
      response_format: "text",
    });
    cleanupFile(tempPath);
    const text = (transcription as unknown as string).trim();
    if (text) { console.log("✅ [Groq] Fallback success."); return text; }
    return null;
  } catch (err: any) {
    cleanupFile(tempPath);
    console.error("[Groq] Failed:", err.message);
    return null;
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function transcribeAudio(buffer: Buffer, mimeType: string): Promise<string> {
  // 1. Detect duration (needs proper file extension to work)
  const tempPath = writeTempFile(buffer, mimeType);
  const duration = await detectDuration(tempPath);
  cleanupFile(tempPath);
  console.log(`[Transcription] Duration: ${duration > 0 ? `${Math.round(duration)}s` : "unknown (treating as short)"}`);

  let result: string | null = null;

  // 2. Pick strategy
  if (duration > 0 && duration > SHORT_THRESHOLD_SECS) {
    result = await transcribeLong(buffer, mimeType, duration);
  } else {
    result = await transcribeShort(buffer, mimeType);
  }

  // 3. Groq fallback if Gemini fully exhausted
  if (!result) {
    console.warn("[Transcription] All Gemini attempts failed — using Groq fallback...");
    result = await transcribeGroq(buffer, mimeType);
  }

  if (result) return result;

  throw new Error(
    "All transcription services unavailable. " +
    "Gemini daily quota may be exhausted (resets ~12:30 PM IST). " +
    "Ensure GROQ_API_KEY is set in .env.local for the fallback to activate."
  );
}
