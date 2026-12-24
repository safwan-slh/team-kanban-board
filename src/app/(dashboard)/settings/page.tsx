"use client";

import {
  Check,
  Keyboard,
  LogOut,
  Monitor,
  Moon,
  Palette,
  PanelLeft,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ProfileSettingsSection } from "@/components/settings/profile-settings-section";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signOut } from "@/lib/auth-client";
import {
  getSidebarCollapsedServerSnapshot,
  getSidebarCollapsedSnapshot,
  setSidebarCollapsedPreference,
  subscribeSidebarCollapsed,
} from "@/lib/sidebar-store";
import { cn } from "@/lib/utils";

const THEME_OPTIONS = [
  {
    id: "light",
    label: "Light",
    description: "Clean bright surface for daytime focus.",
    icon: Sun,
    previewBg: "bg-zinc-50 border-zinc-200",
    previewSidebar: "bg-zinc-200/80",
    previewCard: "bg-white border-zinc-200",
  },
  {
    id: "dark",
    label: "Dark",
    description: "Low-glare dark interface for night work.",
    icon: Moon,
    previewBg: "bg-zinc-950 border-zinc-800",
    previewSidebar: "bg-zinc-900",
    previewCard: "bg-zinc-900/90 border-zinc-800",
  },
  {
    id: "system",
    label: "System",
    description: "Automatically follows your OS appearance.",
    icon: Monitor,
    previewBg:
      "bg-gradient-to-r from-zinc-50 via-zinc-50 to-zinc-950 border-zinc-400/50",
    previewSidebar: "bg-zinc-300/80",
    previewCard: "bg-zinc-500/20 border-zinc-400/40",
  },
] as const;

const KEYBOARD_SHORTCUTS = [
  { keys: ["⌘", "B"], description: "Toggle sidebar collapse" },
  { keys: ["⌘", "K"], description: "Open quick switcher / command palette" },
  { keys: ["C"], description: "Create new task (on board)" },
  { keys: ["/"], description: "Focus board search filter" },
  { keys: ["1", "2", "3"], description: "Switch Board / List / Calendar view" },
  { keys: ["?"], description: "Show board keyboard shortcuts" },
];

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account profile, appearance, and workspace preferences.
        </p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <div className="border-b border-border/70 pb-2">
          <TabsList variant="line" className="gap-2 p-0">
            <TabsTrigger value="profile" className="px-2 py-1.5 text-sm">
              <UserIcon className="size-3.5" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="appearance" className="px-2 py-1.5 text-sm">
              <Palette className="size-3.5" />
              Appearance
            </TabsTrigger>
            <TabsTrigger value="preferences" className="px-2 py-1.5 text-sm">
              <SlidersHorizontal className="size-3.5" />
              Preferences
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Profile Tab */}
        <TabsContent value="profile" className="mt-0">
          <ProfileSettingsSection />
        </TabsContent>

        {/* Appearance Tab */}
        <TabsContent value="appearance" className="mt-0 space-y-6">
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="size-4" />
                Theme
              </CardTitle>
              <CardDescription>
                Choose how LinearBoard looks on this device.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = mounted && theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      aria-pressed={active}
                      className={cn(
                        "flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-foreground bg-muted/50 shadow-xs"
                          : "border-border/80 hover:border-foreground/30 hover:bg-muted/30"
                      )}
                    >
                      {/* Mini UI Preview */}
                      <div
                        className={cn(
                          "flex h-16 w-full gap-1.5 overflow-hidden rounded-lg border p-1.5",
                          opt.previewBg
                        )}
                      >
                        <div
                          className={cn(
                            "h-full w-5 shrink-0 rounded-sm",
                            opt.previewSidebar
                          )}
                        />
                        <div className="flex flex-1 flex-col gap-1">
                          <div
                            className={cn(
                              "h-3 w-2/3 rounded-sm border",
                              opt.previewCard
                            )}
                          />
                          <div className="flex flex-1 gap-1">
                            <div
                              className={cn(
                                "flex-1 rounded-sm border",
                                opt.previewCard
                              )}
                            />
                            <div
                              className={cn(
                                "flex-1 rounded-sm border",
                                opt.previewCard
                              )}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-medium">
                          <Icon className="size-3.5" />
                          {opt.label}
                        </span>
                        {active && (
                          <span className="flex size-4 items-center justify-center rounded-full bg-foreground text-background">
                            <Check className="size-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PanelLeft className="size-4" />
                Sidebar Layout
              </CardTitle>
              <CardDescription>
                Control the default desktop sidebar width. You can also press{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[11px]">
                  ⌘B
                </kbd>{" "}
                anytime.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSidebarCollapsedPreference(false)}
                  aria-pressed={!sidebarCollapsed}
                  className={cn(
                    "flex items-center justify-between rounded-lg border p-3.5 text-left transition-all",
                    !sidebarCollapsed
                      ? "border-foreground bg-muted/50"
                      : "border-border/80 hover:border-foreground/30"
                  )}
                >
                  <div>
                    <p className="text-sm font-medium">Expanded</p>
                    <p className="text-xs text-muted-foreground">
                      Full navigation labels and board list
                    </p>
                  </div>
                  {!sidebarCollapsed && (
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                      <Check className="size-2.5" />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSidebarCollapsedPreference(true)}
                  aria-pressed={sidebarCollapsed}
                  className={cn(
                    "flex items-center justify-between rounded-lg border p-3.5 text-left transition-all",
                    sidebarCollapsed
                      ? "border-foreground bg-muted/50"
                      : "border-border/80 hover:border-foreground/30"
                  )}
                >
                  <div>
                    <p className="text-sm font-medium">Compact Rail</p>
                    <p className="text-xs text-muted-foreground">
                      Icon-only sidebar for maximum board space
                    </p>
                  </div>
                  {sidebarCollapsed && (
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                      <Check className="size-2.5" />
                    </span>
                  )}
                </button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="mt-0 space-y-6">
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Keyboard className="size-4" />
                Keyboard Shortcuts
              </CardTitle>
              <CardDescription>
                Speed up navigation and task workflows across LinearBoard.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border/60 rounded-lg border border-border/70">
                {KEYBOARD_SHORTCUTS.map((shortcut) => (
                  <div
                    key={shortcut.description}
                    className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {shortcut.description}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {shortcut.keys.map((key) => (
                        <kbd
                          key={key}
                          className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
                        >
                          {key}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-base">Session</CardTitle>
              <CardDescription>
                Sign out of LinearBoard on this browser.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <p className="text-xs text-muted-foreground">
                Your workspaces, boards, and preferences stay safely synced to
                your account.
              </p>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="mr-1.5 size-3.5" />
                Sign Out
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
