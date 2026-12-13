<div align="center">

# 🪐 ASTRO — Premium SaaS Admin Dashboard

**An intelligent, lightweight, and modern SaaS Admin Dashboard built with Next.js, React, TypeScript, Tailwind CSS, and Google Antigravity aesthetic principles.**

[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18-blue?style=for-the-badge&logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](LICENSE)

[Live Demo](#-getting-started) • [Features](#-key-features) • [Architecture](#-project-structure) • [Installation](#-getting-started)

</div>

---

## 📖 Overview

**ASTRO** is a modern SaaS project management and telemetry dashboard crafted with visual excellence, fluid micro-interactions, clean floating surfaces, and deep emerald accents. It is designed to feel calm, intelligent, and productive.

---

## ✨ Key Features

### 1. 📊 Executive Workspace Overview
- **4 KPI Metric Cards**: Total Projects, Ended Projects, Running Projects, and Pending Projects with trend pills and dynamic counters.
- **Stylized Project Analytics**: Custom segmented pillar chart with solid luxury emerald, mint, and diagonal striped textures across days (`S M T W T F S`) with timeframe switcher (`7D`, `30D`, `90D`) and alternative Recharts view.
- **Project Progress Semi-Circular Gauge**: Custom SVG radial arc gauge with proportional segments for *Completed*, *In Progress*, and *Pending* deliverables.
- **Meeting Reminders & Quick Join**: Upcoming sprint meetings with instant Google Meet / ASTRO video room launcher.
- **Project Directory**: Categorized project items with status badges (*In Progress*, *In Review*, *Completed*, *Planning*), due dates, and team member avatars.
- **Team Collaboration Roster**: Live team presence, current focus items, and status chips.
- **Organic Time Tracker**: Wavy 3D contour lines background with a **live ticking digital stopwatch** (`01:24:08`), today's tracked hours, and weekly progress indicator.

### 2. 📅 Real-Time Dynamic Calendar View
- Dynamic real-time monthly and weekly calendar calculated from `new Date()`.
- Month navigation (`<`, `>`, `Today`) with live current day highlight.
- Daily agenda view with event scheduler modal.

### 3. 👤 User Profile & Live Profile Editor
- Complete user profile overview displaying managed projects, task delivery rate, and live focus time.
- **In-place Profile Editor**: Real-time editing for Full Name, Work Email, Job Title, Department, Phone, Location, Timezone, Bio, and **Avatar Gradient Themes**.
- Tabbed security and notification settings.

### 4. 🔐 Authentication & Session Switcher
- Dedicated **Auth Modal** supporting **Sign In** and **Create Account**.
- **1-Click Demo Profiles**: Quick switch between *Totok Michael (Admin)* and *Alexandra Deff (Lead)*.
- Google SSO and GitHub OAuth triggers.

### 5. ⚡ Power-User Command Palette (`⌘K` / `⌘F`)
- Instant fuzzy search across workspace projects, tasks, team members, and actions.
- Full keyboard navigation with arrow keys and Enter selection.

### 6. 🌓 Responsive Design & Dark Mode
- Tuned dark theme using deep neutral-green tones (`#0B110E`, `#121D17`, `#18241F`).
- Full responsiveness across Mobile (375px+), Tablet (768px+), and Desktop (1280px+).

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 14](https://nextjs.org/) (App Router) |
| **Language** | [TypeScript 5](https://www.typescriptlang.org/) (Strict Mode) |
| **Styling** | [Tailwind CSS](https://tailwindcss.com/) + Custom CSS Variables |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Charts** | [Recharts](https://recharts.org/) + Custom SVG Arc Gauges |
| **State Management** | React Context API (`DashboardProvider`, `ThemeProvider`, `ToastProvider`) |

---

## 📂 Project Structure

```
astro-dashboard/
├── public/
├── src/
│   ├── app/
│   │   ├── globals.css              # Custom design tokens, striped patterns, wave backgrounds
│   │   ├── layout.tsx               # Root layout with providers and metadata
│   │   └── page.tsx                 # Main dashboard view orchestrator
│   ├── components/
│   │   ├── dashboard/               # Core KPI cards, analytics, timer, progress gauge
│   │   │   ├── activity-feed.tsx
│   │   │   ├── dashboard-header.tsx
│   │   │   ├── kpi-stat-cards.tsx
│   │   │   ├── project-analytics.tsx
│   │   │   ├── project-list.tsx
│   │   │   ├── project-progress.tsx
│   │   │   ├── quick-actions.tsx
│   │   │   ├── reminders-card.tsx
│   │   │   ├── team-collaboration.tsx
│   │   │   └── time-tracker.tsx
│   │   ├── layout/                  # Sidebar, top navigation, mobile drawer
│   │   │   ├── mobile-nav.tsx
│   │   │   ├── sidebar.tsx
│   │   │   └── top-header.tsx
│   │   ├── modals/                  # Modals for projects, tasks, import, auth, download
│   │   │   ├── add-member-modal.tsx
│   │   │   ├── auth-modal.tsx
│   │   │   ├── download-app-modal.tsx
│   │   │   ├── import-data-modal.tsx
│   │   │   ├── new-project-modal.tsx
│   │   │   └── new-task-modal.tsx
│   │   ├── ui/                      # Reusable UI primitives
│   │   │   ├── avatar.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── button.tsx
│   │   │   ├── command-palette.tsx
│   │   │   ├── modal-wrapper.tsx
│   │   │   ├── notifications-popover.tsx
│   │   │   ├── profile-dropdown.tsx
│   │   │   └── toast.tsx
│   │   └── views/                   # Full-page tab views
│   │       ├── analytics-view.tsx
│   │       ├── calendar-view.tsx
│   │       ├── profile-view.tsx
│   │       ├── projects-view.tsx
│   │       ├── tasks-view.tsx
│   │       └── team-view.tsx
│   ├── context/
│   │   ├── dashboard-context.tsx    # Reactive workspace store
│   │   ├── theme-context.tsx        # Light/Dark/Auto theme manager
│   │   └── toast-context.tsx        # Global toast alerts
│   ├── data/
│   │   └── mock-data.ts             # Workspace data with dynamic real dates
│   ├── lib/
│   │   └── utils.ts                 # Formatting & date calculations
│   └── types/
│       └── dashboard.ts             # TypeScript interfaces
├── .gitignore
├── package.json
├── requirements.txt
├── tailwind.config.ts
└── tsconfig.json
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: `v18.18.0` or higher
- **npm**: `v9.0.0` or higher (or `pnpm` / `yarn`)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/astro-dashboard.git
   cd astro-dashboard
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the local development server**:
   ```bash
   npm run dev
   ```

4. **Open in browser**:
   Navigate to [http://localhost:3000](http://localhost:3000).

### Supabase setup

1. Copy `.env.example` to `.env.local` (or use the provided `.env.local`).
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to your Supabase project URL and publishable/anon key.
3. Restart the development server after changing environment variables.

Use `getSupabaseBrowserClient` from `src/lib/supabase/client.ts` in Client Components and `createSupabaseServerClient` from `src/lib/supabase/server.ts` for server-side reads. Root `middleware.ts` refreshes Supabase cookies; it does not protect routes or replace the current demo authentication. Never put a `service_role` key in a `NEXT_PUBLIC_` variable or expose it in client-side code.

---

## ⌨️ Useful Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts local Next.js dev server at `localhost:3000` |
| `npm run build` | Builds optimized production bundle |
| `npm start` | Runs production build locally |
| `npm run lint` | Runs Next.js ESLint checks |

---

## ⌨️ Keyboard Shortcuts

- `⌘ K` or `Ctrl + K`: Open Command Palette
- `⌘ F` or `Ctrl + F`: Quick Search Filter
- `Esc`: Close open modal / command palette

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

<div align="center">
Built with ❤️ using Next.js & Google Antigravity design philosophy.
</div>
