import { NextResponse } from "next/server";
import { ApiError, handleApiError, requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { updateNotificationSchema } from "@/lib/validations/notification";

type Params = { params: Promise<{ notificationId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { notificationId } = await params;
    const session = await requireSession();

    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: { id: true, recipientId: true },
    });

    if (!existing || existing.recipientId !== session.user.id) {
      throw new ApiError(404, "Notification not found");
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateNotificationSchema.parse(body);

    const notification = await prisma.notification.update({
      where: { id: notificationId },
      data: {
        readAt: parsed.read ? new Date() : null,
      },
    });

    return NextResponse.json({ notification });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { notificationId } = await params;
    const session = await requireSession();

    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: { id: true, recipientId: true },
    });

    if (!existing || existing.recipientId !== session.user.id) {
      throw new ApiError(404, "Notification not found");
    }

    await prisma.notification.delete({
      where: { id: notificationId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
