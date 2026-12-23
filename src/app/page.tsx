import {
  ArrowRight,
  CheckCircle2,
  Columns3,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOptionalSession } from "@/lib/auth-guard";

export default async function HomePage() {
  const session = await getOptionalSession();
  if (session) {
    redirect("/workspaces");
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-7 items-center justify-center rounded-md bg-foreground text-background">
              <Columns3 className="size-4" />
            </span>
            <span>LinearBoard</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Sign In
            </Button>
            <Button
              size="sm"
              nativeButton={false}
              render={<Link href="/register" />}
            >
              Get Started
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 pt-20 pb-16 text-center sm:px-6 sm:pt-28">
          <Badge variant="secondary" className="mb-5 gap-1.5 px-3 py-1 font-normal">
            <Sparkles className="size-3.5" />
            Real-time Collaborative Kanban
          </Badge>
          <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Ship work faster with calm, structured team Kanban boards.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Organize multi-workspace projects, enforce clear role-based permissions,
            drag cards seamlessly across stages, and stay aligned with live board sync
            and activity timelines.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              size="lg"
              nativeButton={false}
              render={<Link href="/register" />}
            >
              Create Workspace
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Sign In to Demo
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-border bg-muted/50">
                <Layers className="size-4" />
              </div>
              <h2 className="font-medium">Fluid Drag &amp; Drop</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Instant optimistic card movement backed by fractional indexing and
                automatic column rebalancing.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-border bg-muted/50">
                <ShieldCheck className="size-4" />
              </div>
              <h2 className="font-medium">Multi-Workspace RBAC</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Fine-grained Owner, Admin, and Member roles enforced across every
                workspace, board, task, and comment.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-border bg-muted/50">
                <Users className="size-4" />
              </div>
              <h2 className="font-medium">Live Sync &amp; Activity</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Smart background polling keeps teammates synced while comments and
                audit timelines track every change.
              </p>
            </div>
          </div>

          <div className="mt-10 rounded-xl border border-border bg-muted/30 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
                <div>
                  <p className="text-sm font-medium">
                    Ready-to-test Demo Accounts (after running seed)
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Try <code className="font-mono">owner@demo.com</code>,{" "}
                    <code className="font-mono">admin@demo.com</code>, or{" "}
                    <code className="font-mono">member@demo.com</code> with password{" "}
                    <code className="font-mono">Password123!</code>
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href="/login" />}
              >
                Open Sign In
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
