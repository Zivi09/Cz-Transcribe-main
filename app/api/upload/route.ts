import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { transcripts } from "@/lib/schema";
import { transcribeAudio } from "@/lib/gemini";
import { headers } from "next/headers";
import { eq, and, gte } from "drizzle-orm";

const ALLOWED_MIME_TYPES = [
  "audio/mpeg", "audio/mp3", "audio/wav", "audio/wave",
  "audio/m4a", "audio/x-m4a", "audio/ogg", "audio/webm", "audio/flac",
  "video/mp4", "video/webm", "video/quicktime",
];

const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100MB
const MAX_UPLOADS_PER_DAY = 10; // Rate limit: 10 transcriptions per user per day

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── Rate Limit Check ─────────────────────────────────────────────────────
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayCount = await db
    .select()
    .from(transcripts)
    .where(
      and(
        eq(transcripts.userId, session.user.id),
        gte(transcripts.createdAt, todayStart.toISOString())
      )
    );

  if (todayCount.length >= MAX_UPLOADS_PER_DAY) {
    return NextResponse.json(
      {
        error: `Daily limit reached. You can upload up to ${MAX_UPLOADS_PER_DAY} files per day. Resets at midnight.`,
        rateLimited: true,
        used: todayCount.length,
        limit: MAX_UPLOADS_PER_DAY,
      },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("audio") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}. Allowed: mp3, wav, m4a, ogg, webm, mp4, mov` },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({ error: "File exceeds 100MB limit." }, { status: 400 });
    }

    // Read into memory — audio is NEVER stored, only the transcript
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Transcribe (auto-selects short/long strategy + Groq fallback)
    const transcriptText = await transcribeAudio(buffer, file.type);

    // Save ONLY the transcript text to the database
    const [saved] = await db
      .insert(transcripts)
      .values({
        userId: session.user.id,
        filename: file.name,
        transcript: transcriptText,
      })
      .returning();

    return NextResponse.json(
      {
        success: true,
        transcript: saved,
        usage: { used: todayCount.length + 1, limit: MAX_UPLOADS_PER_DAY },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Upload error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
