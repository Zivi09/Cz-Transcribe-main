"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type Status = "idle" | "uploading" | "transcribing" | "success";

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const isVideo = file?.type.startsWith("video/");
  const isLong = file && file.size > 5 * 1024 * 1024; // rough proxy for >1 min

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 100 * 1024 * 1024) {
      setError("File exceeds 100MB limit.");
      setFile(null);
      return;
    }
    setError(null);
    setFile(f);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || cooldown > 0) return;

    setLoading(true);
    setError(null);
    setStatus("uploading");

    try {
      const formData = new FormData();
      formData.append("audio", file);

      setStatus("transcribing");
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      const result = await response.json();

      if (!response.ok) {
        const msg = result.error || "Upload failed";
        if (msg.toLowerCase().includes("limit") || msg.includes("429") || msg.toLowerCase().includes("quota")) {
          setCooldown(60);
        }
        throw new Error(msg);
      }

      setTranscript(result.transcript.transcript);
      setStatus("success");
    } catch (err: any) {
      setError(err.message);
      setStatus("idle");
    } finally {
      setLoading(false);
    }
  };

  const statusLabel = () => {
    if (status === "uploading") return "Uploading file...";
    if (status === "transcribing") {
      if (isVideo || isLong) return "Splitting & transcribing in parallel across API keys...";
      return "Transcribing with Google Gemini...";
    }
    return "";
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Upload & Transcribe</h1>
            <p className="text-sm text-gray-500 mt-1">Audio or Video · Max 100MB · Short files go direct, longer files auto-chunk</p>
          </div>
          <Link href="/dashboard" className="text-indigo-600 hover:text-indigo-500 font-medium text-sm">
            ← Back to Dashboard
          </Link>
        </div>

        <div className="bg-white shadow rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* File Picker */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Audio or Video File
              </label>
              <input
                type="file"
                accept="audio/*,video/*"
                onChange={handleFileChange}
                disabled={loading || cooldown > 0}
                className="block w-full text-sm text-gray-500
                  file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0
                  file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700
                  hover:file:bg-indigo-100 disabled:opacity-50"
              />
              {file && (
                <p className="mt-2 text-xs text-gray-500">
                  {file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB
                  {isLong ? " · Long file — will be chunked & distributed" : " · Short file — direct transcription"}
                </p>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
                {error}
              </div>
            )}

            {/* Cooldown Banner */}
            {cooldown > 0 && (
              <div className="bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 rounded text-sm flex justify-between items-center">
                <span>⏳ Rate limit cooldown — please wait before retrying.</span>
                <span className="text-xl font-bold tabular-nums">{cooldown}s</span>
              </div>
            )}

            {/* Progress */}
            {(status === "uploading" || status === "transcribing") && (
              <div className="flex items-center gap-3 text-sm text-indigo-600 font-medium">
                <svg className="animate-spin h-5 w-5 flex-shrink-0" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>{statusLabel()}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={!file || loading || cooldown > 0}
              className={`w-full flex justify-center py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white transition-colors
                ${cooldown > 0 ? "bg-gray-400 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"}
                disabled:opacity-50`}
            >
              {cooldown > 0 ? `Please Wait (${cooldown}s)` : loading ? "Processing..." : "Start Transcription"}
            </button>
          </form>

          {/* Result */}
          {status === "success" && transcript && (
            <div className="mt-8">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-semibold text-gray-900">Transcription Result</h2>
                <button
                  onClick={() => navigator.clipboard.writeText(transcript)}
                  className="text-xs text-indigo-600 hover:text-indigo-500 border border-indigo-200 px-2 py-1 rounded"
                >
                  Copy
                </button>
              </div>
              <div className="bg-green-50 border border-green-200 p-4 rounded-md text-gray-800 text-sm whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
                {transcript}
              </div>
              <button
                onClick={() => { setStatus("idle"); setFile(null); setTranscript(null); setError(null); }}
                className="mt-4 text-sm text-indigo-600 hover:text-indigo-500"
              >
                ← Upload another file
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
