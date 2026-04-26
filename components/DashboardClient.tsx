"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { authClient } from "@/lib/auth-client";

type Transcript = { id: string; filename: string; transcript: string; createdAt: string };
type UploadStatus = "idle" | "uploading" | "transcribing" | "success" | "error";
type Theme = "dark" | "light";

// ── Minimal icon set ──────────────────────────────────────────────────────────
const Icon = {
  Mic: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>,
  File: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>,
  Copy: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  Upload: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
  Trash: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>,
  Logout: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  Settings: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  Sun: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>,
  Moon: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>,
  Menu: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  X: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  Check: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><polyline points="20 6 9 17 4 12"/></svg>,
};

// ── Theme tokens ──────────────────────────────────────────────────────────────
const T = {
  dark: {
    bg: "bg-[#0f0f10]", sidebar: "bg-[#111113]", border: "border-white/[0.06]",
    text: "text-white", muted: "text-white/50", faint: "text-white/25",
    input: "bg-white/[0.04] border-white/[0.08] hover:border-white/[0.14]",
    hover: "hover:bg-white/[0.04]", active: "bg-white/[0.08]",
    card: "bg-white/[0.03] border-white/[0.06]", accent: "bg-violet-600",
    accentHover: "hover:bg-violet-500", accentText: "text-violet-400",
    btnIcon: "bg-white/[0.06] hover:bg-white/[0.1] text-white/50 hover:text-white/80",
    prose: "text-white/80", tag: "bg-white/[0.06] text-white/50",
  },
  light: {
    bg: "bg-gray-50", sidebar: "bg-white", border: "border-gray-200",
    text: "text-gray-900", muted: "text-gray-500", faint: "text-gray-400",
    input: "bg-white border-gray-200 hover:border-gray-300",
    hover: "hover:bg-gray-50", active: "bg-violet-50",
    card: "bg-gray-50 border-gray-200", accent: "bg-violet-600",
    accentHover: "hover:bg-violet-500", accentText: "text-violet-600",
    btnIcon: "bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-700",
    prose: "text-gray-800", tag: "bg-gray-100 text-gray-500",
  },
};

export default function DashboardClient({ initialTranscripts }: { initialTranscripts: Transcript[] }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [transcripts, setTranscripts] = useState<Transcript[]>(initialTranscripts);
  const [selected, setSelected] = useState<Transcript | null>(initialTranscripts[0] ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  type SettingsTab = "general" | "usage" | "ai";
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const c = T[theme];

  // Persist theme
  useEffect(() => {
    const saved = localStorage.getItem("ag-theme") as Theme | null;
    if (saved) setTheme(saved);
  }, []);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("ag-theme", next);
  };

  // Countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleFile = useCallback((f: File) => {
    if (f.size > 100 * 1024 * 1024) { setError("File exceeds 100MB limit."); return; }
    setError(null);
    setFile(f);
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files?.[0]; if (f) handleFile(f);
  };

  const handleSubmit = async () => {
    if (!file || cooldown > 0) return;
    setUploadStatus("uploading"); setError(null);
    try {
      const fd = new FormData(); fd.append("audio", file);
      setUploadStatus("transcribing");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Upload failed";
        // Daily user limit (429) — no need for 60s cooldown
        if (data.rateLimited) {
          throw new Error(msg);
        }
        // Gemini/Groq quota — show 60s cooldown
        if (msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("unavailable")) {
          setCooldown(60);
        }
        throw new Error(msg);
      }
      if (data.usage) setUsage(data.usage);
      const t: Transcript = data.transcript;
      setTranscripts((prev) => [t, ...prev]);
      setSelected(t); setFile(null); setUploadStatus("success");
      setSidebarOpen(false);
      setTimeout(() => setUploadStatus("idle"), 2000);
    } catch (err: any) {
      setError(err.message); setUploadStatus("error");
      setTimeout(() => setUploadStatus("idle"), 100);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/transcripts/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setTranscripts((prev) => prev.filter((t) => t.id !== id));
    if (selected?.id === id) setSelected(transcripts.find((t) => t.id !== id) ?? null);
    setDeleteConfirm(null);
  };

  const handleCopy = () => {
    if (!selected) return;
    navigator.clipboard.writeText(selected.transcript);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const handleLogout = async () => {
    await authClient.signOut();
    window.location.href = "/";
  };

  const isProcessing = uploadStatus === "uploading" || uploadStatus === "transcribing";
  const statusLabel = uploadStatus === "uploading" ? "Uploading..." : "Transcribing audio...";

  // ── Sidebar content (reused on mobile sheet + desktop) ────────────────────
  const SidebarContent = () => (
    <div className={`flex flex-col h-full ${c.sidebar}`}>
      {/* Brand */}
      <div className={`px-4 py-4 border-b ${c.border} flex items-center justify-between`}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center text-white">
            <Icon.Mic />
          </div>
          <span className={`font-semibold text-sm ${c.text}`}>CZ Transcribe</span>
        </div>
        <button onClick={() => setSidebarOpen(false)} className={`md:hidden ${c.muted} ${c.hover} rounded-md p-1`}>
          <Icon.X />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto py-3 px-2">
        <p className={`text-[10px] font-semibold uppercase tracking-widest ${c.faint} px-2 mb-2`}>History</p>
        {transcripts.length === 0 && (
          <p className={`text-xs ${c.faint} px-2 py-3`}>No transcripts yet.</p>
        )}
        {transcripts.map((t) => (
          <div key={t.id} className="group relative">
            <button
              onClick={() => { setSelected(t); setSidebarOpen(false); }}
              className={`w-full text-left px-3 py-2.5 rounded-lg mb-0.5 transition-all pr-8 ${
                selected?.id === t.id ? c.active + " " + c.text : c.muted + " " + c.hover
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={c.faint}><Icon.File /></span>
                <div className="min-w-0">
                  <p className={`text-xs font-medium truncate ${selected?.id === t.id ? c.text : ""}`}>{t.filename}</p>
                  <p className={`text-[10px] ${c.faint} mt-0.5`}>
                    {new Date(t.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                </div>
              </div>
            </button>
            {/* Delete button */}
            {deleteConfirm === t.id ? (
              <div className="absolute right-1 top-1/2 -translate-y-1/2 flex gap-1">
                <button onClick={() => handleDelete(t.id)} className="text-xs bg-red-500 text-white px-1.5 py-0.5 rounded">Yes</button>
                <button onClick={() => setDeleteConfirm(null)} className={`text-xs ${c.tag} px-1.5 py-0.5 rounded`}>No</button>
              </div>
            ) : (
              <button
                onClick={() => setDeleteConfirm(t.id)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity ${c.muted} hover:text-red-400 p-1 rounded`}
                title="Delete transcript"
              >
                <Icon.Trash />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className={`p-3 border-t ${c.border} space-y-1`}>
        <button onClick={() => setShowSettings(true)} className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg ${c.faint} ${c.hover} transition-all text-xs`}>
          <Icon.Settings /><span className={c.muted}>Settings</span>
        </button>
        <button onClick={() => setShowLogoutConfirm(true)} className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg ${c.faint} ${c.hover} transition-all text-xs`}>
          <Icon.Logout /><span className={c.muted}>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className={`flex h-screen ${c.bg} overflow-hidden`} style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ── Mobile overlay ───────────────────────────────────────────────── */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
        </div>
      )}

      {/* ── Sidebar — desktop always visible, mobile slide-in ────────────── */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 border-r ${c.border} transition-transform duration-300 md:relative md:translate-x-0 md:flex md:flex-col
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        <SidebarContent />
      </aside>

      {/* ── Main ─────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top bar */}
        <header className={`h-14 border-b ${c.border} flex items-center justify-between px-4 flex-shrink-0 ${c.sidebar}`}>
          <div className="flex items-center gap-3">
            {/* Mobile menu */}
            <button onClick={() => setSidebarOpen(true)} className={`md:hidden ${c.muted} p-1.5 rounded-md ${c.hover}`}>
              <Icon.Menu />
            </button>
            <span className={`text-sm ${c.muted} truncate max-w-[180px] sm:max-w-xs`}>
              {selected ? <span className={`${c.text} font-medium`}>{selected.filename}</span> : "Select or upload a file"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selected && (
              <button onClick={handleCopy} className={`flex items-center gap-1.5 text-xs ${c.muted} hover:${c.text} px-2.5 py-1.5 rounded-md ${c.hover} transition-colors`}>
                {copied ? <><Icon.Check /><span className="hidden sm:inline">Copied!</span></> : <><Icon.Copy /><span className="hidden sm:inline">Copy</span></>}
              </button>
            )}
            {selected && (
              <button onClick={() => setDeleteConfirm(deleteConfirm === selected.id ? null : selected.id)} className={`flex items-center gap-1.5 text-xs ${c.muted} hover:text-red-400 px-2.5 py-1.5 rounded-md ${c.hover} transition-colors`}>
                <Icon.Trash /><span className="hidden sm:inline">Delete</span>
              </button>
            )}
          </div>
        </header>

        {/* Delete confirmation bar */}
        {deleteConfirm === selected?.id && (
          <div className="flex items-center justify-between px-4 py-2 bg-red-500/10 border-b border-red-500/20 text-sm">
            <span className="text-red-400 text-xs">Delete this transcript permanently?</span>
            <div className="flex gap-2">
              <button onClick={() => handleDelete(deleteConfirm)} className="text-xs bg-red-500 text-white px-3 py-1 rounded-md hover:bg-red-600">Delete</button>
              <button onClick={() => setDeleteConfirm(null)} className={`text-xs ${c.tag} px-3 py-1 rounded-md`}>Cancel</button>
            </div>
          </div>
        )}

        {/* Settings Modal — ChatGPT-style centered dialog */}
        {showSettings && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowSettings(false)}
          >
            <div
              className={`relative w-full max-w-[660px] rounded-2xl shadow-2xl border ${c.border} ${c.sidebar} flex overflow-hidden`}
              style={{ maxHeight: "85vh", minHeight: 360 }}
              onClick={(e) => e.stopPropagation()}
            >

              {/* ── Left nav panel ─────────────────────────────── */}
              <div className={`w-44 flex-shrink-0 border-r ${c.border} flex flex-col py-3 px-2 gap-0.5`}>
                <button
                  onClick={() => setShowSettings(false)}
                  className={`self-start mb-3 p-1.5 rounded-lg ${c.muted} ${c.hover} transition-colors`}
                >
                  <Icon.X />
                </button>

                {([
                  { id: "general", label: "General",    icon: <Icon.Settings /> },
                  { id: "usage",   label: "Usage",      icon: <Icon.File /> },
                  { id: "ai",      label: "AI Engine",  icon: <Icon.Mic /> },
                ] as { id: SettingsTab; label: string; icon: React.ReactNode }[]).map(({ id, label, icon }) => (
                  <button
                    key={id}
                    onClick={() => setSettingsTab(id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${
                      settingsTab === id
                        ? `${c.active} ${c.text} font-medium`
                        : `${c.muted} ${c.hover}`
                    }`}
                  >
                    <span className={settingsTab === id ? "text-violet-400" : c.faint}>{icon}</span>
                    {label}
                  </button>
                ))}
              </div>

              {/* ── Right content panel ─────────────────────────── */}
              <div className="flex-1 overflow-y-auto px-6 py-6 min-w-0">

                {settingsTab === "general" && (
                  <div>
                    <h2 className={`text-base font-semibold ${c.text} mb-5`}>General</h2>

                    <div className={`flex items-center justify-between py-3.5 border-b ${c.border}`}>
                      <div>
                        <p className={`text-sm font-medium ${c.text}`}>Appearance</p>
                        <p className={`text-xs ${c.faint} mt-0.5`}>Choose your preferred color theme</p>
                      </div>
                      <button
                        onClick={toggleTheme}
                        className={`flex items-center gap-2 text-sm ${c.muted} border ${c.border} px-3 py-1.5 rounded-lg ${c.hover} transition-all`}
                      >
                        {theme === "dark" ? <><Icon.Moon /><span>Dark</span></> : <><Icon.Sun /><span>Light</span></>}
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3 h-3 opacity-50"><polyline points="6 9 12 15 18 9"/></svg>
                      </button>
                    </div>

                    <div className={`flex items-center justify-between py-3.5 border-b ${c.border}`}>
                      <div>
                        <p className={`text-sm font-medium ${c.text}`}>Dark mode</p>
                        <p className={`text-xs ${c.faint} mt-0.5`}>Toggle between light and dark interface</p>
                      </div>
                      <button
                        onClick={toggleTheme}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${
                          theme === "dark" ? "bg-violet-600" : "bg-gray-300"
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                          theme === "dark" ? "translate-x-6" : "translate-x-1"
                        }`} />
                      </button>
                    </div>
                  </div>
                )}

                {settingsTab === "usage" && (
                  <div>
                    <h2 className={`text-base font-semibold ${c.text} mb-5`}>Daily Usage</h2>

                    <div className={`rounded-xl border ${c.card} p-4 space-y-4`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`text-sm font-medium ${c.text}`}>Transcriptions today</span>
                          <span className={`text-sm font-bold tabular-nums ${
                            usage
                              ? usage.used >= usage.limit ? "text-red-400"
                                : usage.used >= usage.limit * 0.8 ? "text-amber-400"
                                : "text-violet-400"
                              : "text-violet-400"
                          }`}>
                            {usage ? usage.used : 0} / {usage ? usage.limit : 10}
                          </span>
                        </div>
                        <div className={`w-full h-2 rounded-full overflow-hidden ${theme === "dark" ? "bg-white/[0.08]" : "bg-gray-200"}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              usage
                                ? usage.used >= usage.limit ? "bg-red-400"
                                  : usage.used >= usage.limit * 0.8 ? "bg-amber-400"
                                  : "bg-violet-500"
                                : "bg-violet-500"
                            }`}
                            style={{ width: usage ? `${Math.min((usage.used / usage.limit) * 100, 100)}%` : "0%" }}
                          />
                        </div>
                        <p className={`text-[11px] ${c.faint} mt-2`}>Resets at midnight · Max 10 transcriptions per day</p>
                      </div>

                      <div className={`pt-3 border-t ${c.border} grid grid-cols-3 gap-3`}>
                        {[
                          { label: "Used",      val: usage?.used ?? 0,                           color: "text-violet-400" },
                          { label: "Remaining", val: (usage?.limit ?? 10) - (usage?.used ?? 0),  color: "text-emerald-400" },
                          { label: "Limit",     val: usage?.limit ?? 10,                         color: c.muted },
                        ].map(({ label, val, color }) => (
                          <div key={label} className={`rounded-lg p-3 text-center ${theme === "dark" ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                            <p className={`text-xl font-bold tabular-nums ${color}`}>{val}</p>
                            <p className={`text-[10px] ${c.faint} mt-0.5`}>{label}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === "ai" && (
                  <div>
                    <h2 className={`text-base font-semibold ${c.text} mb-5`}>AI Engine</h2>

                    {[
                      { label: "Primary",  name: "Google Gemini",  desc: "gemini-2.0-flash · Key rotation across 3 API keys",              dot: "bg-violet-400" },
                      { label: "Fallback", name: "Groq Whisper",    desc: "whisper-large-v3-turbo · Activates when Gemini quota exhausted", dot: "bg-emerald-400" },
                    ].map(({ label, name, desc, dot }) => (
                      <div key={label} className={`flex items-start gap-3 py-3.5 border-b ${c.border}`}>
                        <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 animate-pulse ${dot}`} />
                        <div>
                          <p className={`text-[10px] ${c.faint} uppercase tracking-widest mb-0.5`}>{label}</p>
                          <p className={`text-sm font-medium ${c.text}`}>{name}</p>
                          <p className={`text-xs ${c.faint} mt-0.5`}>{desc}</p>
                        </div>
                      </div>
                    ))}

                    <div className={`rounded-xl border ${c.card} p-3 mt-4`}>
                      <p className={`text-xs ${c.faint} leading-relaxed`}>
                        Short (&lt;60s) → Key #1 → Key #2/3 → Groq<br/>
                        Long (&gt;60s) → chunked across all keys in parallel → Groq
                      </p>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        )}

        {/* Transcript display */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {selected ? (
            <div className="max-w-3xl mx-auto">
              <div className="mb-5">
                <h2 className={`text-base sm:text-lg font-semibold ${c.text}`}>{selected.filename}</h2>
                <p className={`text-xs ${c.faint} mt-1`}>
                  {new Date(selected.createdAt).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                </p>
              </div>
              <div className={`border ${c.card} rounded-xl p-4 sm:p-6 text-sm ${c.prose} leading-relaxed whitespace-pre-wrap`}>
                {selected.transcript}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center mb-4 text-violet-400">
                <Icon.Mic />
              </div>
              <p className={`${c.faint} text-sm max-w-xs`}>
                Upload an audio or video file below. Your history will appear in the sidebar.
              </p>
            </div>
          )}
        </div>

        {/* ── Upload bar ──────────────────────────────────────────────────── */}
        <div className={`border-t ${c.border} ${c.sidebar} px-3 sm:px-4 py-3 flex-shrink-0`}>
          <div className="max-w-3xl mx-auto">
            {cooldown > 0 && (
              <div className="mb-2 flex items-center justify-between bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs px-3 py-2 rounded-lg">
                <span>Rate limit — wait before retrying</span>
                <span className="font-bold tabular-nums">{cooldown}s</span>
              </div>
            )}
            {error && (
              <div className="mb-2 bg-red-500/10 border border-red-500/20 text-red-400 text-xs px-3 py-2 rounded-lg">{error}</div>
            )}

            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`flex items-center gap-2 sm:gap-3 border rounded-xl px-3 py-2.5 transition-all ${
                dragOver ? "border-violet-500/50 bg-violet-500/[0.05]" : c.input
              }`}
            >
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isProcessing || cooldown > 0}
                className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all disabled:opacity-40 ${c.btnIcon}`} title="Browse files">
                <Icon.File />
              </button>
              <input ref={fileInputRef} type="file" accept="audio/*,video/*" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />

              <div className="flex-1 text-sm min-w-0">
                {isProcessing ? (
                  <div className="flex items-center gap-2 text-violet-400">
                    <div className="flex gap-1">
                      {[0, 150, 300].map((d) => (
                        <span key={d} className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
                      ))}
                    </div>
                    <span className="text-xs truncate">{statusLabel}</span>
                  </div>
                ) : file ? (
                  <div className="group/filebar flex items-center justify-between gap-2">
                    <span className={`text-xs truncate ${c.text}`}>{file.name}</span>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs ${c.faint} group-hover/filebar:hidden`}>{(file.size / (1024 * 1024)).toFixed(1)} MB</span>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                        className={`hidden group-hover/filebar:flex items-center justify-center w-5 h-5 rounded-full ${c.btnIcon} transition-all`}
                        title="Remove file"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="w-3 h-3">
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className={`text-xs ${c.faint}`}>Drop audio/video or click icon to browse…</span>
                )}
              </div>

              <button type="button" onClick={handleSubmit} disabled={!file || isProcessing || cooldown > 0}
                className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                  file && !isProcessing && cooldown === 0
                    ? `${c.accent} ${c.accentHover} text-white shadow-lg shadow-violet-600/25`
                    : `${c.tag} cursor-not-allowed`
                }`} title="Transcribe">
                <Icon.Upload />
              </button>
            </div>

            <div className={`flex items-center justify-between mt-1.5 text-[10px] ${c.faint}`}>
              <span>&lt;1 min → Key #1 · longer → all keys · fallback → Groq · max 100MB</span>
              {usage && (
                <span className={`tabular-nums ${usage.used >= usage.limit ? "text-red-400" : c.faint}`}>
                  {usage.used}/{usage.limit} today
                </span>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ── Sign out confirmation modal ─────────────────────────────────── */}
      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-60 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            className={`w-full max-w-sm rounded-2xl shadow-2xl border ${c.border} ${c.sidebar} overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Icon + message */}
            <div className="px-6 pt-6 pb-5 text-center">
              <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-4">
                <Icon.Logout />
              </div>
              <h3 className={`text-base font-semibold ${c.text} mb-1`}>Sign out?</h3>
              <p className={`text-sm ${c.faint}`}>You'll be returned to the login page.</p>
            </div>

            {/* Actions */}
            <div className={`flex border-t ${c.border}`}>
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className={`flex-1 py-3 text-sm font-medium ${c.muted} ${c.hover} transition-colors border-r ${c.border}`}
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                className="flex-1 py-3 text-sm font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
