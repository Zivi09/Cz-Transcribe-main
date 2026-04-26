# CZ Transcribe 🎙️

CZ Transcribe is a premium, high-performance transcription portal designed to handle massive audio and video files with speed and reliability. Built for the modern web, it features a glassmorphic "LLM-style" UI and a custom parallel processing engine that leverages multiple AI keys to bypass standard rate limits.

![Login Portal](./public/screenshots/login.png)
![Dashboard Overview](./public/screenshots/dashboard.png)

---

## 🚀 Core Features

- **Intelligence Parallel Engine**: Long files are automatically chunked and distributed across multiple Gemini API keys in parallel, increasing speed by up to 3x.
- **Failover Hierarchy**: Triple-layer transcription strategy (Direct → Parallel → Groq Fallback) ensures you never lose a transcript to a quota error.
- **Premium UX**: A ChatGPT-inspired interface with dark mode, centered settings modals, and live usage tracking.
- **Privacy First**: Files are processed in memory and never stored. Only the resulting text transcript is saved to your private database.
- **Rate Limiting**: Built-in daily transcription quotas (default 10/day) to manage API costs.

---

## 🛠️ Architecture & Flow

### Transcription Flowchart

```mermaid
graph TD
    A[User Uploads File] --> B{Duration < 60s?}
    B -- Yes --> C[Single Key Direct Transcription]
    B -- No --> D[Parallel Chunking Engine]
    
    C --> E{Success?}
    D --> E
    
    E -- No --> F[Key Rotation / Model Switch]
    F --> G{Still Failing?}
    G -- Yes --> H[Groq Whisper Fallback]
    G -- No --> I[Success]
    
    E -- Yes --> I
    H --> I
    I --> J[Save Transcript to DB]
    J --> K[Display to User]
```

---

## 📂 Project Structure

```text
├── app/
│   ├── api/             # Secure backend routes (upload, auth, history)
│   ├── (dashboard)/     # Main app interface
│   └── page.tsx         # Premium Login portal
├── components/
│   └── DashboardClient  # The heart of the UI (Dashboard & Settings)
├── lib/
│   ├── gemini.ts        # Parallel transcription orchestration logic
│   ├── db.ts            # Drizzle/PostgreSQL connection pool
│   └── auth.ts          # Better Auth configuration
├── proxy.ts             # Route protection & Auth middleware
└── drizzle/             # Database migrations
```

---

## ⚡ Setup & Deployment

### 1. Environment Variables
Create a `.env.local` file with the following:

```env
DATABASE_URL=postgresql://...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=http://localhost:3000

# Gemini Keys (Multiple for parallel processing)
GEMINI_API_KEY=...
GEMINI_API_KEY2=...
GEMINI_API_KEY3=...

# Fallback Key
GROQ_API_KEY=...
```

### 2. Install & Run
```bash
npm install
npm run dev
```

### 3. Database Migration
```bash
npx drizzle-kit push
```

---

## 🔐 Security Audit

- **Auth**: Powered by Better Auth with secure session management.
- **DDoS/Rate Limit**: Per-user daily limits enforced at the API level.
- **Cleanup**: Temporary audio chunks are purged immediately after processing.
- **Middleware**: All `/dashboard` and `/api` routes are protected by a server-side proxy.

---

## 🎨 Design System

CZ Transcribe uses a custom design system based on:
- **Tailwind CSS** for layout and responsiveness.
- **Inter** for clean, professional typography.
- **Glassmorphism** for a premium, futuristic feel.
- **Lucide-inspired Icons** for intuitive navigation.

---

*Built with precision.*
