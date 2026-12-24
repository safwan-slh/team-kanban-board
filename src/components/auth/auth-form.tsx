"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authClient, signIn, signUp } from "@/lib/auth-client";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

interface AuthFormProps {
  mode: "login" | "register";
  oauthProviders: {
    google: boolean;
    github: boolean;
  };
}

export function AuthForm({ mode, oauthProviders }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirect");
  const redirectTo =
    rawRedirect && rawRedirect.startsWith("/") ? rawRedirect : "/workspaces";

  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const hasOAuth = oauthProviders.google || oauthProviders.github;

  async function handleLogin(values: LoginValues) {
    const res = await signIn.email({
      email: values.email,
      password: values.password,
      callbackURL: redirectTo,
    });

    if (res.error) {
      toast.error(res.error.message || "Invalid email or password");
      return;
    }

    setIsRedirecting(true);
    toast.success("Signed in! Opening your workspace...");
    router.replace(redirectTo);
  }

  async function handleRegister(values: RegisterValues) {
    const res = await signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
      callbackURL: redirectTo,
    });

    if (res.error) {
      toast.error(res.error.message || "Could not create account");
      return;
    }

    setIsRedirecting(true);
    toast.success("Account created! Setting up your workspace...");
    router.replace(redirectTo);
  }

  async function handleOAuth(provider: "google" | "github") {
    setOauthLoading(provider);
    try {
      const res = await authClient.signIn.social({
        provider,
        callbackURL: redirectTo,
      });
      if (res?.error) {
        toast.error(res.error.message || `Could not sign in with ${provider}`);
        setOauthLoading(null);
      }
    } catch {
      toast.error(`Failed to start ${provider} sign in`);
      setOauthLoading(null);
    }
  }

  const isSubmitting =
    mode === "login"
      ? loginForm.formState.isSubmitting
      : registerForm.formState.isSubmitting;
  const isBusy = isSubmitting || isRedirecting || Boolean(oauthLoading);

  const altHref =
    mode === "login"
      ? `/register${rawRedirect ? `?redirect=${encodeURIComponent(rawRedirect)}` : ""}`
      : `/login${rawRedirect ? `?redirect=${encodeURIComponent(rawRedirect)}` : ""}`;

  return (
    <Card className="border-border/80 shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl font-semibold tracking-tight">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </CardTitle>
        <CardDescription>
          {mode === "login"
            ? "Sign in to access your team Kanban workspaces"
            : "Start organizing projects with your team in seconds"}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {hasOAuth && (
          <>
            <div className="grid gap-2">
              {oauthProviders.google && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() => handleOAuth("google")}
                >
                  {oauthLoading === "google" ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : null}
                  Continue with Google
                </Button>
              )}
              {oauthProviders.github && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() => handleOAuth("github")}
                >
                  {oauthLoading === "github" ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : null}
                  Continue with GitHub
                </Button>
              )}
            </div>
            <div className="relative flex items-center gap-2">
              <Separator className="flex-1" />
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                or with email
              </span>
              <Separator className="flex-1" />
            </div>
          </>
        )}

        {mode === "login" ? (
          <form
            onSubmit={loginForm.handleSubmit(handleLogin)}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                placeholder="you@company.com"
                autoComplete="email"
                {...loginForm.register("email")}
              />
              {loginForm.formState.errors.email && (
                <p className="text-xs text-destructive">
                  {loginForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                {...loginForm.register("password")}
              />
              {loginForm.formState.errors.password && (
                <p className="text-xs text-destructive">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isBusy}
            >
              {isSubmitting || isRedirecting ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              {isRedirecting
                ? "Opening your workspace..."
                : isSubmitting
                  ? "Signing in..."
                  : "Sign In"}
            </Button>
          </form>
        ) : (
          <form
            onSubmit={registerForm.handleSubmit(handleRegister)}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="register-name">Full Name</Label>
              <Input
                id="register-name"
                placeholder="Alex Rivera"
                autoComplete="name"
                {...registerForm.register("name")}
              />
              {registerForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {registerForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="register-email">Email</Label>
              <Input
                id="register-email"
                type="email"
                placeholder="you@company.com"
                autoComplete="email"
                {...registerForm.register("email")}
              />
              {registerForm.formState.errors.email && (
                <p className="text-xs text-destructive">
                  {registerForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="register-password">Password</Label>
              <Input
                id="register-password"
                type="password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                {...registerForm.register("password")}
              />
              {registerForm.formState.errors.password && (
                <p className="text-xs text-destructive">
                  {registerForm.formState.errors.password.message}
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isBusy}
            >
              {isSubmitting || isRedirecting ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              {isRedirecting
                ? "Setting up your workspace..."
                : isSubmitting
                  ? "Creating account..."
                  : "Create Account"}
            </Button>
          </form>
        )}

        {mode === "login" && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Demo RBAC Accounts</p>
            <p className="mt-1">
              <code className="font-mono">owner@demo.com</code> ·{" "}
              <code className="font-mono">admin@demo.com</code> ·{" "}
              <code className="font-mono">member@demo.com</code>
            </p>
            <p className="mt-0.5">
              Password: <code className="font-mono">Password123!</code>
            </p>
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-center border-t border-border/60 py-3 text-xs text-muted-foreground">
        {mode === "login" ? (
          <span>
            Don&apos;t have an account?{" "}
            <Link
              href={altHref}
              className="font-medium text-foreground hover:underline"
            >
              Sign up
            </Link>
          </span>
        ) : (
          <span>
            Already have an account?{" "}
            <Link
              href={altHref}
              className="font-medium text-foreground hover:underline"
            >
              Sign in
            </Link>
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
