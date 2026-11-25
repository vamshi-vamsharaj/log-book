"use client";

import { Bell, Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { Breadcrumb } from "@/components/layout/breadcrumb";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SearchBar } from "@/components/layout/search-bar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { authClient, useSession } from "@/lib/auth-client";
import { isDemoUser } from "@/features/demo/demo.guard";

export function Topbar() {
  const router = useRouter();
  const { data: session } = useSession();
  const isDemo = isDemoUser(session?.user);
  const [isResetting, setIsResetting] = useState(false);

  async function handleResetData() {
    if (isResetting) return;
    setIsResetting(true);
    try {
      const response = await fetch("/api/demo/reset", { method: "POST" });
      if (response.ok) {
        window.location.reload();
      }
    } catch {
      setIsResetting(false);
    }
  }

  async function handleExitDemo() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <MobileNav />
      <Breadcrumb />

      {isDemo && (
        <div className="flex items-center gap-2 rounded-full border border-border/80 bg-muted/60 px-2.5 py-1 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Demo Mode
          </span>
          <span className="text-muted-foreground/40">·</span>
          <button
            type="button"
            disabled={isResetting}
            onClick={handleResetData}
            className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            title="Reset sample data back to initial state"
          >
            {isResetting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RotateCcw className="h-3 w-3" />
            )}
            <span>{isResetting ? "Resetting..." : "Reset Data"}</span>
          </button>
          <span className="text-muted-foreground/40">·</span>
          <button
            type="button"
            onClick={handleExitDemo}
            className="text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            title="Exit demo and sign out"
          >
            Exit
          </button>
        </div>
      )}

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden sm:block">
          <SearchBar />
        </div>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Button>
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
