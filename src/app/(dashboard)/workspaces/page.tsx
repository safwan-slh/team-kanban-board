import { redirect } from "next/navigation";
import { WorkspacesClient } from "@/components/workspaces/workspaces-client";
import { getOptionalSession } from "@/lib/auth-guard";
import { ensureStarterWorkspace } from "@/lib/onboarding";
import { prisma } from "@/lib/prisma";

export default async function WorkspacesPage() {
  const session = await getOptionalSession();
  if (!session) {
    redirect("/login");
  }

  const [memberCount, pendingInviteCount] = await Promise.all([
    prisma.workspaceMember.count({
      where: { userId: session.user.id },
    }),
    prisma.workspaceInvitation.count({
      where: {
        email: session.user.email.toLowerCase(),
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
    }),
  ]);

  if (memberCount === 0 && pendingInviteCount === 0) {
    const starterWorkspaceId = await ensureStarterWorkspace(
      session.user.id,
      session.user.name
    );
    redirect(`/workspaces/${starterWorkspaceId}`);
  }

  return <WorkspacesClient />;
}
