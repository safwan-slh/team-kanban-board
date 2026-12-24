import { NextResponse } from "next/server";
import { handleApiError, requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const limitParam = Number.parseInt(searchParams.get("limit") ?? "30", 10);
    const take = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 50)
      : 30;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          recipientId: session.user.id,
          ...(unreadOnly ? { readAt: null } : {}),
        },
        orderBy: { createdAt: "desc" },
        take,
        include: {
          actor: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          workspace: {
            select: {
              id: true,
              name: true,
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
          invitation: {
            select: {
              id: true,
              token: true,
              status: true,
              role: true,
              expiresAt: true,
            },
          },
        },
      }),
      prisma.notification.count({
        where: {
          recipientId: session.user.id,
          readAt: null,
        },
      }),
    ]);

    const nowMs = Date.now();
    const normalized = notifications.map((n) => {
      if (
        n.invitation &&
        n.invitation.status === "PENDING" &&
        n.invitation.expiresAt.getTime() <= nowMs
      ) {
        return {
          ...n,
          invitation: {
            ...n.invitation,
            status: "EXPIRED" as const,
          },
        };
      }
      return n;
    });

    return NextResponse.json({ notifications: normalized, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH() {
  try {
    const session = await requireSession();

    const result = await prisma.notification.updateMany({
      where: {
        recipientId: session.user.id,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return NextResponse.json({ updatedCount: result.count });
  } catch (error) {
    return handleApiError(error);
  }
}
