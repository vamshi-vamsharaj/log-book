"use client";

import { useState } from "react";
import { Loader2, RotateCcw, LogOut, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { authClient, useSession } from "@/lib/auth-client";
import { isDemoUser } from "@/features/demo/demo.guard";

export function DemoBanner() {
  const router = useRouter();
  const { data: session } = useSession();
  const [isResetting, setIsResetting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!session?.user || !isDemoUser(session.user)) {
    return null;
  }

  async function handleResetData() {
    if (isResetting) return;
    setIsResetting(true);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/demo/reset", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to reset sample data");
      }

      setStatusMessage("Demo data restored! Refreshing...");
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } catch {
      setStatusMessage("Failed to reset demo data.");
      setIsResetting(false);
    }
  }

  async function handleExitDemo() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div
      role="banner"
      className="relative z-40 border-b border-border/80 bg-muted/60 px-4 py-2 text-foreground backdrop-blur-md"
    >
      <div className="mx-auto flex flex-col items-center justify-between gap-2.5 sm:flex-row sm:gap-4 max-w-7xl text-xs sm:text-sm">
        {/* Left: Indicator & Description */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-center sm:justify-start sm:text-left">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            DEMO MODE
          </span>
          <span className="hidden font-medium text-muted-foreground md:inline">·</span>
          <span className="text-muted-foreground">
            Exploring in <span className="font-semibold text-foreground">Demo Mode</span>.
            Try adding tasks or payments! Permanent deletions are protected.
          </span>
          {statusMessage && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              {statusMessage}
            </span>
          )}
        </div>

        {/* Right: Quick Actions */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={isResetting}
            onClick={handleResetData}
            className="h-7 px-2.5 text-xs font-medium text-foreground hover:bg-accent"
            title="Reset sample tasks and expenses back to initial pristine state"
          >
            {isResetting ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
            )}
            {isResetting ? "Resetting..." : "Reset Data"}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleExitDemo}
            className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            title="Sign out of demo mode and return to landing page"
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" />
            Exit Demo
          </Button>
        </div>
      </div>
    </div>
  );
}
