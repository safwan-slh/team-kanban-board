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
        boards: {
          create: {
            title: "Getting Started",
            description:
              "Your starter Kanban board. Drag cards across columns, assign teammates, and collaborate in real time.",
            columns: {
              create: [
                {
                  title: "To Do",
                  position: 0,
                  tasks: {
                    create: {
                      title: "Invite your teammates to this workspace",
                      description:
                        "Open the Members page to generate an invite link or invite collaborators by email.",
                      priority: "HIGH",
                      position: 1024,
                      assigneeId: userId,
                      creatorId: userId,
                    },
                  },
                },
                {
                  title: "In Progress",
                  position: 1,
                  tasks: {
                    create: {
                      title: "Try dragging this card to another column",
                      description:
                        "Cards use optimistic updates with fractional indexing and smart polling sync.",
                      priority: "MEDIUM",
                      position: 1024,
                      assigneeId: userId,
                      creatorId: userId,
                    },
                  },
                },
                {
                  title: "Review",
                  position: 2,
                },
                {
                  title: "Done",
                  position: 3,
                  tasks: {
                    create: {
                      title: "Create your Team Kanban account",
                      description:
                        "Welcome aboard! Click any card to edit details or add comments.",
                      priority: "LOW",
                      position: 1024,
                      creatorId: userId,
                    },
                  },
                },
              ],
            },
          },
        },
      },
      select: {
        id: true,
        boards: {
          take: 1,
          select: {
            id: true,
            title: true,
            columns: {
              where: { position: 0 },
              take: 1,
              select: {
                title: true,
                tasks: {
                  take: 1,
                  select: {
                    id: true,
                    title: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const board = workspace.boards[0];
    const todoCol = board?.columns[0];
    const firstTask = todoCol?.tasks[0];

    if (board) {
      await tx.activityLog.createMany({
        data: [
          {
            boardId: board.id,
            actorId: userId,
            action: "BOARD_CREATED",
            metadata: { boardTitle: board.title },
          },
          ...(firstTask && todoCol
            ? [
                {
                  boardId: board.id,
                  taskId: firstTask.id,
                  actorId: userId,
                  action: "TASK_CREATED" as const,
                  metadata: {
                    taskTitle: firstTask.title,
                    columnTitle: todoCol.title,
                  },
                },
              ]
            : []),
        ],
      });
    }

    return workspace.id;
  });
}
