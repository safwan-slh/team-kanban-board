import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { getEnabledOAuthProviders } from "@/lib/auth";
import { getOptionalSession } from "@/lib/auth-guard";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const session = await getOptionalSession();
  const { redirect: redirectParam } = await searchParams;

  if (session) {
    const target =
      redirectParam && redirectParam.startsWith("/")
        ? redirectParam
        : "/workspaces";
    redirect(target);
  }

  const oauthProviders = getEnabledOAuthProviders();

  return (
    <Suspense fallback={null}>
      <AuthForm mode="register" oauthProviders={oauthProviders} />
    </Suspense>
  );
}
