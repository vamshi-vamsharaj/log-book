# 📒 Log-Book 2.0

<div align="center">

**Where high-level vision meets daily execution.**  
_A modern, full-stack personal productivity operating system with multi-horizon planning, an intelligent carry-forward engine, an unscheduled task holding area, and a peer lending expense tracker._

[![Next.js](https://img.shields.io/badge/Next.js-15.5-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql)](https://neon.tech/)
[![Prisma](https://img.shields.io/badge/Prisma-6.3-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Better Auth](https://img.shields.io/badge/Better_Auth-1.6-orange?style=for-the-badge)](https://www.better-auth.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](LICENSE)

[Explore Live Demo](#-instant-live-demo-mode) • [Features](#-core-features) • [Tech Stack](#-tech-stack) • [Architecture](#-architecture--directory-structure) • [Getting Started](#-getting-started) • [Database](#-database--data-model)

</div>

---

## 💡 Overview

Traditional productivity apps suffer from two extremes: they are either high-level goal trackers disconnected from what you do at 9:00 AM, or simplistic daily to-do lists that bury unfinished tasks into the past and accumulate clutter.

**Log-Book** solves this by unifying **top-down multi-horizon planning** (Year down to Day) with a **resilient daily execution engine**:

1. **Intelligent Carry-Forward**: Tasks you don't complete today never vanish into yesterday's history—they remain visible across consecutive days through today until completed, skipped, or rescheduled, with zero duplicate database rows.
2. **Holding Area (Inbox)**: A collapsible sidebar in the Planner and Calendar where you capture ideas and unscheduled work, with full bidirectional drag-and-drop to and from your schedule.
3. **Peer Lending Expense Tracker**: A dedicated ledger to track money given to or received from people, supporting multiple lending transactions per person, partial/full repayments, and automatic balance reconciliation.
4. **Interactive Demo Mode**: One-click instant guest access with realistic seeded data and server-side safety safeguards so visitors can test the live application without registering.

---

## ✨ Core Features

### 1. 🎯 Multi-Horizon Planning Engine

- **6 Interconnected Horizons**: Plan across **Year**, **Six-Month**, **Quarter**, **Month**, **Week**, and **Day** (`/planner/[type]`).
- **Goal Breakdown Engine**: Break higher-level strategic priorities into linked, executable day or week tasks via the Breakdown Dialog.
- **Move & Derive**: Move tasks between horizons or derive new actionable milestones while maintaining parent traceability.

### 2. 🔄 Intelligent Carry-Forward Tasks

- **Temporal Continuity**: Incomplete tasks automatically remain visible on every subsequent day from their scheduled date through the current day.
- **Zero-Duplicate Invariant**: Never creates duplicate task rows. Status changes (complete, skip, unskip, reschedule) apply consistently to the canonical record.
- **Clear Visual Distinction**: Carried-over tasks feature distinct amber badges (`carried over`) and past-date indicators so you immediately spot overdue commitments.
- **In-Place Completion**: Tasks marked done stay right in place with visual checkmarks and strikethroughs rather than abruptly vanishing from view.

### 3. 📥 Unscheduled Tasks Holding Area (Inbox)

- **Collapsible Sidebar**: Accessible directly inside both the **Day Planner** and the **Calendar**.
- **Bidirectional Drag-and-Drop**:
  - Drag tasks **from the inbox** onto today's plan or any calendar date to schedule them.
  - Drag scheduled tasks **from today's plan or calendar** into the inbox to unschedule them.
- **Quick Capture**: Capture spontaneous tasks without interrupting your active focus.

### 4. 📅 Interactive Calendar Suite

- **Multiple Views**: Seamlessly switch between **Month** (default), **Week**, **Day**, and **Agenda** views.
- **Contextual Task Chips**: Visual distinctions for on-schedule tasks, carried-forward items, and skipped tasks.
- **Interactive Controls**: Complete, skip, unskip, or reschedule tasks directly from calendar cells.

### 5. 💰 Peer Lending & Expense Tracker

- **Person-Centric Ledger**: Record who you lent money to, the amount, date, and notes.
- **Multiple Lending Transactions**: Add additional money to an existing person at any time without creating redundant duplicate contacts.
- **Repayment Tracking**: Record partial and full settlements; remaining balances and statuses (`PENDING`, `PARTIALLY_REPAID`, `FULLY_REPAID`) update automatically.
- **Financial Analytics**: High-level summary cards for **Money Remaining to Collect**, **Total Recovered**, and **Total Lent**.

### 6. 📊 Real-Time Productivity Dashboard (`/dashboard`)

- **Today's Focus**: Progress bar tracking completed vs. total tasks for today.
- **Carry-Forward Alert Card**: Highlights spillover tasks needing immediate attention.
- **Holding Area Backlog**: Real-time count of unscheduled thoughts awaiting scheduling.
- **Finance Snapshot**: Outstanding lending balances and active borrower summaries.
- **Horizons Snapshot**: High-level commitments for the current week and month.

### 7. ⚡ Instant Live Demo Mode

- **1-Click Guest Login**: Jump directly into a fully signed-in dashboard without entering an email or password.
- **Realistic Seed Data**: Automatically populated with multi-horizon tasks, carry-forward tasks from 1 & 2 days ago, holding area items, subtasks, and realistic multi-loan lending transactions (Rahul, Priya, Ankit, Sameer).
- **Server-Side Safety**: Server guards prevent destructive deletions of sample data while letting guests freely create tasks, run timers, and record repayments.
- **Topbar Demo Controls**: Subtle topbar widget with a 1-click **Reset Data** button to re-seed sample data back to a pristine state at any time.

---

## 🛠️ Tech Stack

| Category           | Technology                                                                  | Description                                                         |
| :----------------- | :-------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| **Framework**      | [Next.js 15 (App Router)](https://nextjs.org/)                              | React Server Components, Server Actions, Dynamic Route Handlers     |
| **UI Library**     | [React 19](https://react.dev/)                                              | Modern concurrency and hooks                                        |
| **Language**       | [TypeScript 5.7](https://www.typescriptlang.org/)                           | End-to-end strict static type safety                                |
| **Styling**        | [Tailwind CSS v4](https://tailwindcss.com/)                                 | Modern utility-first CSS engine with dark mode                      |
| **Components**     | [shadcn/ui](https://ui.shadcn.com/) / [Radix UI](https://www.radix-ui.com/) | Accessible, customizable primitive UI components                    |
| **Database**       | [PostgreSQL (Neon Serverless)](https://neon.tech/)                          | Serverless cloud Postgres with connection pooling                   |
| **ORM**            | [Prisma ORM 6.3](https://www.prisma.io/)                                    | Type-safe schema migrations, queries, and transactions              |
| **Authentication** | [Better Auth 1.6](https://www.better-auth.com/)                             | Secure cookie sessions, credential authentication, OAuth extensible |
| **State & Cache**  | [TanStack React Query v5](https://tanstack.com/query)                       | Optimistic mutations, background refetching, and cache invalidation |
| **Validation**     | [Zod 3.24](https://zod.dev/)                                                | Strict runtime schema parsing across APIs and forms                 |
| **Rich Text**      | [Tiptap 3 / ProseMirror](https://tiptap.dev/)                               | Structured ProseMirror JSON documents for task descriptions         |
| **Icons**          | [Lucide React](https://lucide.dev/)                                         | Consistent, clean icon set                                          |

---

## 📂 Architecture & Directory Structure

Log-Book employs a modular, feature-based domain architecture:

```text
log-book/
├── prisma/
│   ├── schema.prisma           # Prisma database models and relations
│   └── seed.ts                 # Database seed script
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (app)/              # Authenticated application shell routes
│   │   │   ├── calendar/       # Interactive Calendar views
│   │   │   ├── dashboard/      # Productivity & Finance Dashboard
│   │   │   ├── expenses/       # Peer Lending Expense Tracker
│   │   │   ├── planner/        # Multi-horizon planning ([type]: day, week, month...)
│   │   │   ├── tasks/          # Universal task list & search
│   │   │   └── settings/       # User profile and account settings
│   │   ├── (auth)/             # Authentication routes (sign-in, sign-up)
│   │   ├── api/                # REST Route Handlers (tasks, expenses, demo, calendar)
│   │   ├── page.tsx            # Premium SaaS Landing Page
│   │   └── layout.tsx          # Root HTML layout and ThemeProvider
│   ├── components/             # Shared UI & Layout components
│   │   ├── layout/             # AppShell, Topbar, Sidebar, MobileNav, UserMenu
│   │   └── ui/                 # shadcn/ui primitives (Button, Card, Badge, Dialog...)
│   ├── features/               # Domain-driven feature modules
│   │   ├── auth/               # Better Auth hooks, forms, schemas
│   │   ├── calendar/           # Month/Week/Day views, chips, unscheduled sidebar
│   │   ├── demo/               # Demo login, seed service, server guards, demo button
│   │   ├── expenses/           # Ledger forms, transaction history, stats cards
│   │   ├── landing/            # Landing hero, interactive preview, feature showcases
│   │   └── tasks/              # Planner views, task rows, breakdown dialogs, taxonomy
│   ├── lib/                    # Core utilities & singleton clients
│   │   ├── auth.ts             # Better Auth server configuration
│   │   ├── auth-client.ts      # Better Auth client library
│   │   ├── db.ts               # PrismaClient singleton instance
│   │   ├── errors.ts           # AppError class and standard API route error handler
│   │   ├── period.ts           # Horizon date calculations and validation
│   │   └── session.ts          # Server-side auth session utilities
│   └── constants/              # Global application configuration & horizons
└── public/                     # Static assets, branding, and icons
```

---

## 🗄️ Database & Data Model

The PostgreSQL schema is managed via Prisma ORM:

```mermaid
erDiagram
    User ||--o{ Account : has
    User ||--o{ Session : has
    User ||--o{ Task : owns
    User ||--o{ Expense : owns
    User ||--o{ Category : creates
    User ||--o{ Label : creates
    User ||--o{ Tag : creates

    Task ||--o{ Subtask : contains
    Task ||--o| TaskReminder : has
    Task ||--o{ TaskTimeEntry : records

    Expense ||--o{ ExpenseEntry : includes
    Expense ||--o{ Repayment : receives
```

### Core Models

- **`User` / `Session` / `Account`**: Managed by Better Auth for credential hashing, active sessions, and secure cookies.
- **`Task`**: Multi-horizon items supporting `level` (`DAY`, `WEEK`, `MONTH`, `QUARTER`, `SIX_MONTH`, `YEAR`), `scheduledDate`, `periodKey`, `estimatedMinutes`, `completed`, and `skippedAt`.
- **`Subtask`**: Ordered checklist items nested inside parent tasks.
- **`Expense`**: Parent lending record representing a person, overall status (`PENDING`, `PARTIALLY_REPAID`, `FULLY_REPAID`), and calculated balances.
- **`ExpenseEntry`**: Individual loans given to that person with amounts, dates, and notes.
- **`Repayment`**: Payments made by that person towards their outstanding balance.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: `v20.0.0` or higher
- **npm** or **pnpm**
- **PostgreSQL Database**: A local instance or a free serverless database from [Neon](https://neon.tech/)

### 1. Clone the Repository

```bash
git clone https://github.com/vamshi-vamsharaj/log-book.git
cd log-book
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root based on the template below:

```env
# Database connection (Neon Postgres / standard Postgres)
DATABASE_URL="postgresql://user:password@ep-sample-12345.us-east-2.aws.neon.tech/neondb?sslmode=require&pgbouncer=true"
DIRECT_URL="postgresql://user:password@ep-sample-12345.us-east-2.aws.neon.tech/neondb?sslmode=require"

# Application URLs
NEXT_PUBLIC_APP_URL="http://localhost:3000"
BETTER_AUTH_URL="http://localhost:3000"

# Authentication Secrets (Generate with: openssl rand -base64 32)
BETTER_AUTH_SECRET="your-32-character-random-secret-key-goes-here"

# Optional: Google OAuth
# NEXT_PUBLIC_GOOGLE_CLIENT_ID=""
# GOOGLE_CLIENT_SECRET=""
```

### 4. Push Database Schema & Generate Prisma Client

```bash
npx prisma db push
npx prisma generate
```

_(Optional)_ Seed demo data into your database:

```bash
npm run prisma:seed
```

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📜 Available Scripts

| Command                   | Description                                                             |
| :------------------------ | :---------------------------------------------------------------------- |
| `npm run dev`             | Starts the Next.js development server with hot-reload                   |
| `npm run build`           | Compiles the production build with type checking and static generation  |
| `npm run start`           | Launches the compiled production server                                 |
| `npm run lint`            | Runs ESLint across all files (`--max-warnings=0`)                       |
| `npm run typecheck`       | Runs TypeScript compiler checks without emitting files (`tsc --noEmit`) |
| `npm run prisma:generate` | Generates the updated Prisma client types                               |
| `npm run prisma:push`     | Pushes the Prisma schema state directly to the PostgreSQL database      |
| `npm run prisma:migrate`  | Runs Prisma development migrations                                      |
| `npm run prisma:studio`   | Launches Prisma Studio GUI for browsing database rows                   |
| `npm run prisma:seed`     | Seeds initial categories, tasks, and demo records                       |

---

## 🔒 Security & Performance Highlights

- **Server-Side Route Protection**: API endpoints verify session cookies with `requireApiUser()` before processing requests.
- **Demo Mode Isolation & Protection**: Demo accounts have server-side protection on destructive actions (`assertNotDemoUserForDestructiveAction`), preventing data corruption while giving full freedom to explore.
- **Optimistic UI Updates**: TanStack React Query immediately updates UI state for checkboxes and status mutations while synchronizing in the background.
- **Zero Raw HTML Injection**: Task descriptions use ProseMirror / Tiptap JSON node structures, sanitized on the server before database storage.
- **Standardized Error Handling**: Unified `AppError` architecture maps standard domain exceptions (`notFound`, `conflict`, `forbidden`, `validation`) to consistent JSON error responses.

---

## 🤝 Contributing

Contributions, feedback, and issue reports are welcome!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Vamshi Vamsharaj**

- GitHub: [@vamshi-vamsharaj](https://github.com/vamshi-vamsharaj)
- Project Repository: [log-book](https://github.com/vamshi-vamsharaj/log-book)
