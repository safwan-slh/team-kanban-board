import "dotenv/config";
import crypto from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!connectionString) {
  console.error(
    "Missing DATABASE_URL or DATABASE_URL_UNPOOLED in environment. Please configure .env first."
  );
  process.exit(1);
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function ensureDemoUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    return existing;
  }

  const userId = crypto.randomUUID();
  return prisma.user.create({
    data: {
      id: userId,
      name: input.name,
      email: input.email,
      emailVerified: true,
      accounts: {
        create: {
          id: crypto.randomUUID(),
          accountId: userId,
          providerId: "credential",
          password: input.passwordHash,
        },
      },
    },
  });
}

async function main() {
  console.log("Seeding Team Kanban Board database...");

  const passwordHash = await hashPassword("Password123!");

  const owner = await ensureDemoUser({
    name: "Alex Rivera",
    email: "owner@demo.com",
    passwordHash,
  });

  const admin = await ensureDemoUser({
    name: "Maya Chen",
    email: "admin@demo.com",
    passwordHash,
  });

  const member = await ensureDemoUser({
    name: "Jordan Lee",
    email: "member@demo.com",
    passwordHash,
  });

  const existingWorkspace = await prisma.workspace.findFirst({
    where: {
      name: "Acme Product",
      members: {
        some: {
          userId: owner.id,
          role: "OWNER",
        },
      },
    },
  });

  if (existingWorkspace) {
    console.log("Seed data already exists. Skipping duplicate creation.");
    return;
  }

  const now = new Date();
  const daysFromNow = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const workspace = await prisma.workspace.create({
    data: {
      name: "Acme Product",
      members: {
        create: [
          { userId: owner.id, role: "OWNER" },
          { userId: admin.id, role: "ADMIN" },
          { userId: member.id, role: "MEMBER" },
        ],
      },
    },
  });

  // Board 1: Q4 Product Roadmap
  const roadmapBoard = await prisma.board.create({
    data: {
      workspaceId: workspace.id,
      title: "Q4 Product Roadmap",
      description:
        "Core feature delivery, authentication rollout, and real-time board sync milestones.",
    },
  });

  const [todoCol, progressCol, reviewCol, doneCol] = await Promise.all([
    prisma.column.create({
      data: { boardId: roadmapBoard.id, title: "To Do", position: 0 },
    }),
    prisma.column.create({
      data: { boardId: roadmapBoard.id, title: "In Progress", position: 1 },
    }),
    prisma.column.create({
      data: { boardId: roadmapBoard.id, title: "Review", position: 2 },
    }),
    prisma.column.create({
      data: { boardId: roadmapBoard.id, title: "Done", position: 3 },
    }),
  ]);

  const t1 = await prisma.task.create({
    data: {
      columnId: todoCol.id,
      title: "Implement keyboard shortcuts for card navigation",
      description:
        "Support J/K navigation across tasks and Enter to open the detail sheet.",
      priority: "LOW",
      position: 1024,
      dueDate: daysFromNow(10),
      assigneeId: member.id,
      creatorId: owner.id,
    },
  });

  const t2 = await prisma.task.create({
    data: {
      columnId: todoCol.id,
      title: "Add workspace export to CSV",
      description:
        "Allow OWNER and ADMIN users to export board tasks and assignees for sprint retros.",
      priority: "MEDIUM",
      position: 2048,
      dueDate: daysFromNow(6),
      assigneeId: null,
      creatorId: admin.id,
    },
  });

  const t3 = await prisma.task.create({
    data: {
      columnId: progressCol.id,
      title: "Real-time optimistic drag-and-drop sync",
      description:
        "Use fractional indexing with automatic column rebalancing and TanStack Query polling.",
      priority: "HIGH",
      position: 1024,
      dueDate: daysFromNow(2),
      assigneeId: member.id,
      creatorId: owner.id,
    },
  });

  const t4 = await prisma.task.create({
    data: {
      columnId: progressCol.id,
      title: "Fix overdue task badge timezone offset",
      description:
        "Ensure due dates compare cleanly in UTC/local midnight without false overdue flags.",
      priority: "HIGH",
      position: 2048,
      dueDate: daysFromNow(-2), // Intentionally overdue for testing filter
      assigneeId: admin.id,
      creatorId: member.id,
    },
  });

  const t5 = await prisma.task.create({
    data: {
      columnId: reviewCol.id,
      title: "Workspace RBAC permission matrix audit",
      description:
        "Verify every API route enforces OWNER, ADMIN, and MEMBER permissions and blocks IDOR.",
      priority: "HIGH",
      position: 1024,
      dueDate: daysFromNow(1),
      assigneeId: owner.id,
      creatorId: admin.id,
    },
  });

  const t6 = await prisma.task.create({
    data: {
      columnId: doneCol.id,
      title: "Configure Better Auth with Prisma & Neon",
      description:
        "Set up credential auth and conditional Google/GitHub OAuth providers.",
      priority: "MEDIUM",
      position: 1024,
      dueDate: daysFromNow(-5),
      assigneeId: owner.id,
      creatorId: owner.id,
    },
  });

  await prisma.comment.createMany({
    data: [
      {
        taskId: t3.id,
        authorId: owner.id,
        content:
          "Make sure polling pauses while a card is being dragged so optimistic moves don't flicker.",
      },
      {
        taskId: t3.id,
        authorId: member.id,
        content:
          "Good catch! I wired `refetchInterval` to pause whenever `activeDragId` is set.",
      },
      {
        taskId: t5.id,
        authorId: admin.id,
        content:
          "Double-checked that ADMIN cannot invite another ADMIN or remove the workspace OWNER.",
      },
    ],
  });

  await prisma.activityLog.createMany({
    data: [
      {
        boardId: roadmapBoard.id,
        actorId: owner.id,
        action: "BOARD_CREATED",
        metadata: { boardTitle: roadmapBoard.title },
      },
      {
        boardId: roadmapBoard.id,
        taskId: t3.id,
        actorId: owner.id,
        action: "TASK_CREATED",
        metadata: { taskTitle: t3.title, columnTitle: "In Progress" },
      },
      {
        boardId: roadmapBoard.id,
        taskId: t5.id,
        actorId: admin.id,
        action: "TASK_MOVED",
        metadata: {
          taskTitle: t5.title,
          fromColumn: "In Progress",
          toColumn: "Review",
        },
      },
      {
        boardId: roadmapBoard.id,
        taskId: t3.id,
        actorId: member.id,
        action: "COMMENT_ADDED",
        metadata: { taskTitle: t3.title },
      },
      {
        boardId: roadmapBoard.id,
        taskId: t6.id,
        actorId: owner.id,
        action: "TASK_MOVED",
        metadata: {
          taskTitle: t6.title,
          fromColumn: "Review",
          toColumn: "Done",
        },
      },
    ],
  });

  // Board 2: Bug Triage
  const bugBoard = await prisma.board.create({
    data: {
      workspaceId: workspace.id,
      title: "Bug Triage",
      description: "Incoming customer issues, regressions, and hotfix tracking.",
    },
  });

  const [bTodo, bProg, bReview, bDone] = await Promise.all([
    prisma.column.create({
      data: { boardId: bugBoard.id, title: "To Do", position: 0 },
    }),
    prisma.column.create({
      data: { boardId: bugBoard.id, title: "In Progress", position: 1 },
    }),
    prisma.column.create({
      data: { boardId: bugBoard.id, title: "Review", position: 2 },
    }),
    prisma.column.create({
      data: { boardId: bugBoard.id, title: "Done", position: 3 },
    }),
  ]);

  const bt1 = await prisma.task.create({
    data: {
      columnId: bTodo.id,
      title: "Invite link shows stale workspace name after rename",
      description: "Invalidate invitation preview query when workspace is renamed.",
      priority: "LOW",
      position: 1024,
      assigneeId: member.id,
      creatorId: member.id,
    },
  });

  const bt2 = await prisma.task.create({
    data: {
      columnId: bProg.id,
      title: "Mobile horizontal scroll snap on narrow viewports",
      description: "Improve touch scrolling across Kanban columns on iOS Safari.",
      priority: "MEDIUM",
      position: 1024,
      dueDate: daysFromNow(3),
      assigneeId: admin.id,
      creatorId: owner.id,
    },
  });

  const bt3 = await prisma.task.create({
    data: {
      columnId: bReview.id,
      title: "Prevent deleting last workspace without confirmation",
      description: "Require typing workspace name or confirming in AlertDialog.",
      priority: "MEDIUM",
      position: 1024,
      assigneeId: owner.id,
      creatorId: admin.id,
    },
  });

  const bt4 = await prisma.task.create({
    data: {
      columnId: bDone.id,
      title: "Normalize invitation email comparison to lowercase",
      description: "Fixes mismatch when user signs up with mixed-case email.",
      priority: "HIGH",
      position: 1024,
      assigneeId: admin.id,
      creatorId: owner.id,
    },
  });

  await prisma.activityLog.createMany({
    data: [
      {
        boardId: bugBoard.id,
        actorId: owner.id,
        action: "BOARD_CREATED",
        metadata: { boardTitle: bugBoard.title },
      },
      {
        boardId: bugBoard.id,
        taskId: bt1.id,
        actorId: member.id,
        action: "TASK_CREATED",
        metadata: { taskTitle: bt1.title, columnTitle: "To Do" },
      },
      {
        boardId: bugBoard.id,
        taskId: bt2.id,
        actorId: owner.id,
        action: "TASK_CREATED",
        metadata: { taskTitle: bt2.title, columnTitle: "In Progress" },
      },
      {
        boardId: bugBoard.id,
        taskId: bt3.id,
        actorId: admin.id,
        action: "TASK_MOVED",
        metadata: {
          taskTitle: bt3.title,
          fromColumn: "In Progress",
          toColumn: "Review",
        },
      },
      {
        boardId: bugBoard.id,
        taskId: bt4.id,
        actorId: admin.id,
        action: "TASK_MOVED",
        metadata: {
          taskTitle: bt4.title,
          fromColumn: "Review",
          toColumn: "Done",
        },
      },
    ],
  });

  console.log("Seed completed successfully!");
  console.log("Demo accounts (password: Password123!):");
  console.log("  OWNER : owner@demo.com");
  console.log("  ADMIN : admin@demo.com");
  console.log("  MEMBER: member@demo.com");
  console.log(`Created tasks: ${[t1.id, t2.id, t4.id].length + 7} across 2 boards.`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
