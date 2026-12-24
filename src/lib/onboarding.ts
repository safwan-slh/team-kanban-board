import "server-only";
import { prisma } from "@/lib/prisma";

export async function ensureStarterWorkspace(
  userId: string,
  userName: string
): Promise<string> {
  const existingMembership = await prisma.workspaceMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    select: { workspaceId: true },
  });

  if (existingMembership) {
    return existingMembership.workspaceId;
  }

  const firstName = userName.trim().split(/\s+/)[0] || "My";
  const workspaceName = `${firstName}'s Workspace`;

  return prisma.$transaction(async (tx) => {
    // Serialize starter-workspace creation per user across concurrent requests
    // (transaction-scoped advisory lock is safe with Neon PgBouncer pooling)
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`starter-workspace:${userId}`}))`;

    const doubleCheck = await tx.workspaceMember.findFirst({
      where: { userId },
      orderBy: { joinedAt: "asc" },
      select: { workspaceId: true },
    });

    if (doubleCheck) {
      return doubleCheck.workspaceId;
    }

    const workspace = await tx.workspace.create({
      data: {
        name: workspaceName,
        members: {
          create: {
            userId,
            role: "OWNER",
          },
        },
      },
    });

    const board = await tx.board.create({
      data: {
        workspaceId: workspace.id,
        title: "Getting Started",
        description:
          "Your starter Kanban board. Drag cards across columns, assign teammates, and collaborate in real time.",
      },
    });

    const [todoCol, progressCol, reviewCol, doneCol] = await Promise.all([
      tx.column.create({
        data: { boardId: board.id, title: "To Do", position: 0 },
      }),
      tx.column.create({
        data: { boardId: board.id, title: "In Progress", position: 1 },
      }),
      tx.column.create({
        data: { boardId: board.id, title: "Review", position: 2 },
      }),
      tx.column.create({
        data: { boardId: board.id, title: "Done", position: 3 },
      }),
    ]);

    const t1 = await tx.task.create({
      data: {
        columnId: todoCol.id,
        title: "Invite your teammates to this workspace",
        description:
          "Open the Members page to generate an invite link or invite collaborators by email.",
        priority: "HIGH",
        position: 1024,
        assigneeId: userId,
        creatorId: userId,
      },
    });

    await tx.task.create({
      data: {
        columnId: progressCol.id,
        title: "Try dragging this card to another column",
        description:
          "Cards use optimistic updates with fractional indexing and smart polling sync.",
        priority: "MEDIUM",
        position: 1024,
        assigneeId: userId,
        creatorId: userId,
      },
    });

    await tx.task.create({
      data: {
        columnId: doneCol.id,
        title: "Create your Team Kanban account",
        description: "Welcome aboard! Click any card to edit details or add comments.",
        priority: "LOW",
        position: 1024,
        creatorId: userId,
      },
    });

    await tx.activityLog.createMany({
      data: [
        {
          boardId: board.id,
          actorId: userId,
          action: "BOARD_CREATED",
          metadata: { boardTitle: board.title },
        },
        {
          boardId: board.id,
          taskId: t1.id,
          actorId: userId,
          action: "TASK_CREATED",
          metadata: { taskTitle: t1.title, columnTitle: todoCol.title },
        },
      ],
    });

    // Keep unused reference clean
    void reviewCol;

    return workspace.id;
  });
}
