import { Loader2 } from "lucide-react";

export default function WorkspacesLoading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex size-11 items-center justify-center rounded-xl border border-border/80 bg-muted/40 shadow-xs">
        <Loader2 className="size-5 animate-spin text-foreground" />
      </div>
      <h2 className="text-base font-medium tracking-tight text-foreground">
        Preparing your workspace...
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Loading your boards and team settings.
      </p>
    </div>
  );
}
