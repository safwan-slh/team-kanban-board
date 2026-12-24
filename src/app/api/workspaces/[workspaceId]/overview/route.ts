import { NextResponse } from "next/server";
import type { TaskPriority } from "@/generated/prisma/enums";
import { handleApiError, requireWorkspaceMember } from "@/lib/auth-guard";
import { resolveDoneColumnIds } from "@/lib/board-analytics";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ workspaceId: string }> };

const PRIORITY_RANK: Record<TaskPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

export async function GET(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { session } = await requireWorkspaceMember(workspaceId);

    const [memberCount, boards, recentActivities] = await Promise.all([
      prisma.workspaceMember.count({
        where: { workspaceId },
      }),
      prisma.board.findMany({
        where: { workspaceId },
        select: {
          id: true,
          title: true,
          columns: {
            select: {
              id: true,
              title: true,
              position: true,
              color: true,
              tasks: {
                select: {
                  id: true,
                  title: true,
                  priority: true,
                  dueDate: true,
                  assigneeId: true,
                  updatedAt: true,
                  subtasks: {
                    select: {
                      completed: true,
                    },
                  },
                  labels: {
                    include: {
                      label: {
                        select: {
                          id: true,
                          boardId: true,
                          name: true,
                          color: true,
                        },
                      },
                    },
                  },
                },
              },
            },
            orderBy: { position: "asc" },
          },
        },
      }),
      prisma.activityLog.findMany({
        where: {
          board: {
            workspaceId,
          },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          actor: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          board: {
            select: {
              id: true,
              title: true,
            },
          },
          task: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      }),
    ]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStartMs = todayStart.getTime();

    let totalTasks = 0;
    let completedTasks = 0;
    let myAssignedTasks = 0;
    let overdueTasks = 0;

    const myTasks: Array<{
      id: string;
      title: string;
      priority: TaskPriority;
      dueDate: Date | null;
      updatedAt: Date;
      board: { id: string; title: string };
      column: { id: string; title: string; color: string | null };
      subtaskSummary: { total: number; completed: number };
      labels: Array<{
        id: string;
        boardId: string;
        name: string;
        color: string;
      }>;
    }> = [];

    for (const board of boards) {
      const doneColumnIds = resolveDoneColumnIds(board.columns);

      for (const col of board.columns) {
        const isDone = doneColumnIds.has(col.id);

        for (const task of col.tasks) {
          totalTasks += 1;
          if (isDone) {
            completedTasks += 1;
          } else if (task.dueDate && task.dueDate.getTime() < todayStartMs) {
            overdueTasks += 1;
          }

          if (task.assigneeId === session.user.id && !isDone) {
            myAssignedTasks += 1;
            myTasks.push({
              id: task.id,
              title: task.title,
              priority: task.priority,
              dueDate: task.dueDate,
              updatedAt: task.updatedAt,
              board: {
                id: board.id,
                title: board.title,
              },
              column: {
                id: col.id,
                title: col.title,
                color: col.color,
              },
              subtaskSummary: {
                total: task.subtasks.length,
                completed: task.subtasks.filter((s) => s.completed).length,
              },
              labels: task.labels.map((tl) => tl.label),
            });
          }
        }
      }
    }

    // Sort My Tasks: earliest due date first (overdue at top), then priority HIGH->LOW, then recently updated
    myTasks.sort((a, b) => {
      if (a.dueDate && b.dueDate) {
        const diff = a.dueDate.getTime() - b.dueDate.getTime();
        if (diff !== 0) return diff;
      } else if (a.dueDate) {
        return -1;
      } else if (b.dueDate) {
        return 1;
      }

      const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rankDiff !== 0) return rankDiff;

      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });

    return NextResponse.json({
      stats: {
        boardCount: boards.length,
        totalTasks,
        completedTasks,
        myAssignedTasks,
        overdueTasks,
        memberCount,
      },
      myTasks: myTasks.slice(0, 10),
      recentActivities: recentActivities.map((act) => ({
        id: act.id,
        boardId: act.boardId,
        taskId: act.taskId,
        actorId: act.actorId,
        action: act.action,
        metadata: (act.metadata as Record<string, unknown> | null) ?? null,
        createdAt: act.createdAt,
        actor: act.actor,
        board: act.board,
        task: act.task,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
