import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { localDateKey, addDays, periodKeyFor } from "@/lib/period";
import { DEMO_USER_EMAIL, DEMO_USER_NAME, DEMO_PASSWORD } from "./demo.constants";

export async function ensureDemoUser(): Promise<{ id: string; email: string; name: string }> {
  let user = await db.user.findUnique({
    where: { email: DEMO_USER_EMAIL },
  });

  if (!user) {
    // Create user via Better Auth so password hashing and account relations are configured
    await auth.api.signUpEmail({
      body: {
        name: DEMO_USER_NAME,
        email: DEMO_USER_EMAIL,
        password: DEMO_PASSWORD,
      },
      asResponse: true,
    });

    user = await db.user.findUnique({
      where: { email: DEMO_USER_EMAIL },
    });
  }

  if (!user) {
    throw new Error("Failed to initialize demo user");
  }

  if (user.name !== DEMO_USER_NAME) {
    user = await db.user.update({
      where: { id: user.id },
      data: { name: DEMO_USER_NAME },
    });
  }

  // Check if demo user already has sample tasks. If not, seed them now.
  const taskCount = await db.task.count({ where: { userId: user.id } });
  if (taskCount === 0) {
    await seedDemoData(user.id);
  }

  return { id: user.id, email: user.email, name: user.name };
}

export async function seedDemoData(userId: string): Promise<void> {
  const today = localDateKey();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const weekKey = periodKeyFor("WEEK", today);
  const monthKey = periodKeyFor("MONTH", today);
  const quarterKey = periodKeyFor("QUARTER", today);
  const yearKey = periodKeyFor("YEAR", today);

  // 1. Clean existing demo data (strictly scoped to demo user ID)
  await db.subtask.deleteMany({ where: { task: { userId } } });
  await db.taskReminder.deleteMany({ where: { task: { userId } } });
  await db.task.deleteMany({ where: { userId } });
  await db.repayment.deleteMany({ where: { expense: { userId } } });
  await db.expenseEntry.deleteMany({ where: { expense: { userId } } });
  await db.expense.deleteMany({ where: { userId } });
  await db.category.deleteMany({ where: { userId } });
  await db.label.deleteMany({ where: { userId } });
  await db.tag.deleteMany({ where: { userId } });

  // 2. Seed Categories
  await Promise.all([
    db.category.create({ data: { userId, name: "Engineering", color: "#3b82f6" } }),
    db.category.create({ data: { userId, name: "Product & Strategy", color: "#8b5cf6" } }),
    db.category.create({ data: { userId, name: "Finance", color: "#10b981" } }),
  ]);

  // 3. Seed Labels
  await Promise.all([
    db.label.create({ data: { userId, name: "High Priority", color: "#ef4444" } }),
    db.label.create({ data: { userId, name: "Q4 Roadmap", color: "#f59e0b" } }),
    db.label.create({ data: { userId, name: "Core Feature", color: "#06b6d4" } }),
  ]);

  // 4. Seed Tags
  await Promise.all([
    db.tag.create({ data: { userId, name: "infra" } }),
    db.tag.create({ data: { userId, name: "backend" } }),
    db.tag.create({ data: { userId, name: "ui" } }),
  ]);

  // 5. Seed Tasks - Today's Agenda
  await db.task.create({
    data: {
      userId,
      title: "Deploy Vercel production build & verify database sync",
      completed: true,
      completedAt: new Date(),
      level: "DAY",
      periodKey: today,
      scheduledDate: today,
      scheduledTime: "09:30",
      estimatedMinutes: 45,
      order: 0,
      subtasks: {
        create: [
          { title: "Run prisma db push", completed: true, order: 0 },
          { title: "Verify edge middleware authentication", completed: true, order: 1 },
          { title: "Run lighthouse speed audit", completed: true, order: 2 },
        ],
      },
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Architecture Review: Intelligent Carry-Forward & Backlog Holding Area",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: today,
      scheduledTime: "11:00",
      estimatedMinutes: 60,
      order: 1,
      reminder: {
        create: {
          enabled: true,
          offsetMinutes: 15,
        },
      },
      subtasks: {
        create: [
          { title: "Audit temporal continuity across days", completed: true, order: 0 },
          { title: "Verify zero-duplicate database invariants", completed: true, order: 1 },
          { title: "Review UI badge and action buttons", completed: false, order: 2 },
        ],
      },
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Review candidate take-home project & conduct technical interview",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: today,
      scheduledTime: "14:00",
      estimatedMinutes: 75,
      order: 2,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Reconcile November peer lending records with Rahul & Priya",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: today,
      scheduledTime: "16:30",
      estimatedMinutes: 30,
      order: 3,
    },
  });

  // 6. Seed Tasks - Carry-Forward (Crucial feature showcase!)
  // Scheduled on previous days, incomplete => will appear as carried forward on Today's Day Planner!
  await db.task.create({
    data: {
      userId,
      title: "Audit Redis connection pooling & latency under load",
      completed: false,
      level: "DAY",
      periodKey: twoDaysAgo,
      scheduledDate: twoDaysAgo,
      scheduledTime: "10:00",
      estimatedMinutes: 90,
      order: 4,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Design onboarding flow for hiring managers & recruiters",
      completed: false,
      level: "DAY",
      periodKey: yesterday,
      scheduledDate: yesterday,
      scheduledTime: "15:00",
      estimatedMinutes: 60,
      order: 5,
    },
  });

  // 7. Seed Tasks - Unscheduled Tasks in Holding Area (Crucial feature showcase!)
  // scheduledDate: null => Populates the collapsible right sidebar in Calendar and Day Planner
  await db.task.create({
    data: {
      userId,
      title: "Evaluate ClickHouse vs BigQuery for long-term audit analytics",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: null,
      order: 0,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Refactor TipTap editor markdown shortcut plugins",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: null,
      order: 1,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Schedule quarterly team retrospectives & career growth 1-on-1s",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: null,
      order: 2,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Rotate API signing keys and review security audit logs",
      completed: false,
      level: "DAY",
      periodKey: today,
      scheduledDate: null,
      order: 3,
    },
  });

  // 8. Seed Multi-Horizon Tasks
  await db.task.create({
    data: {
      userId,
      title: "Finalize candidate evaluation rubrics and system design interview questions",
      completed: false,
      level: "WEEK",
      periodKey: weekKey,
      order: 0,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Scale multi-horizon planner architecture to 100k active users",
      completed: false,
      level: "MONTH",
      periodKey: monthKey,
      order: 0,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Establish Log-Book as the leading personal productivity operating system",
      completed: false,
      level: "QUARTER",
      periodKey: quarterKey,
      order: 0,
    },
  });

  await db.task.create({
    data: {
      userId,
      title: "Achieve SOC2 Type II compliance & launch mobile companion apps",
      completed: false,
      level: "YEAR",
      periodKey: yearKey,
      order: 0,
    },
  });

  // 9. Seed Expense Tracker & Lending Records (Crucial feature showcase!)
  // Person 1: Rahul Sharma - 2 lendings, 1 partial repayment
  await db.expense.create({
    data: {
      userId,
      personName: "Rahul Sharma",
      type: "LENT",
      amount: 1500, // Total lent: 1000 + 500
      date: addDays(today, -20),
      status: "PARTIALLY_REPAID",
      note: "Conference ticket & travel share",
      entries: {
        create: [
          { amount: 1000, date: addDays(today, -20), note: "Concert tickets advance" },
          { amount: 500, date: addDays(today, -16), note: "Airport cab fare split" },
        ],
      },
      repayments: {
        create: [
          { amount: 500, date: addDays(today, -10), note: "Partial repayment via UPI" },
        ],
      },
    },
  });

  // Person 2: Priya Patel - 1 lending, fully repaid
  await db.expense.create({
    data: {
      userId,
      personName: "Priya Patel",
      type: "LENT",
      amount: 5000,
      date: addDays(today, -14),
      status: "FULLY_REPAID",
      note: "Weekend team retreat Airbnb reservation",
      entries: {
        create: [
          { amount: 5000, date: addDays(today, -14), note: "Airbnb booking share" },
        ],
      },
      repayments: {
        create: [
          { amount: 5000, date: addDays(today, -7), note: "Full settlement via IMPS" },
        ],
      },
    },
  });

  // Person 3: Ankit Verma - 2 lendings, 1 partial repayment (high balance)
  await db.expense.create({
    data: {
      userId,
      personName: "Ankit Verma",
      type: "LENT",
      amount: 12000,
      date: addDays(today, -12),
      status: "PARTIALLY_REPAID",
      note: "Home office equipment purchase split",
      entries: {
        create: [
          { amount: 8000, date: addDays(today, -12), note: "Ultra-wide monitor order" },
          { amount: 4000, date: addDays(today, -8), note: "Ergonomic chair order split" },
        ],
      },
      repayments: {
        create: [
          { amount: 2000, date: addDays(today, -3), note: "First installment via UPI" },
        ],
      },
    },
  });

  // Person 4: Sameer Joshi - 1 lending, pending
  await db.expense.create({
    data: {
      userId,
      personName: "Sameer Joshi",
      type: "LENT",
      amount: 3500,
      date: addDays(today, -4),
      status: "PENDING",
      note: "Team dinner celebration hosting share",
      entries: {
        create: [
          { amount: 3500, date: addDays(today, -4), note: "Dinner bill split" },
        ],
      },
    },
  });
}
