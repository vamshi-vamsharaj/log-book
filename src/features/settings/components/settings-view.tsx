"use client";

import { Check, Keyboard, Laptop, Moon, RotateCcw, Shield, Sliders, Sun, User } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isDemoUser } from "@/features/demo/demo.guard";
import { cn } from "@/lib/utils";

interface SettingsViewProps {
  user: {
    name: string;
    email: string;
    image?: string | null;
  };
}

type DefaultCalendarView = "month" | "week" | "day" | "agenda";

const CALENDAR_VIEWS: Array<{ value: DefaultCalendarView; label: string }> = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
  { value: "agenda", label: "Agenda" },
];

const SHORTCUTS = [
  { keys: ["⌘ / Ctrl", "K"], description: "Open Command Palette" },
  { keys: ["⌘ / Ctrl", "Z"], description: "Undo last deleted task" },
  { keys: ["T"], description: "Jump to Today (Calendar)" },
  { keys: ["←", "→"], description: "Previous / Next period (Calendar)" },
  { keys: ["M", "W", "D", "A"], description: "Switch Month / Week / Day / Agenda view" },
  { keys: ["U"], description: "Toggle Unscheduled sidebar (Calendar)" },
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function SettingsView({ user }: SettingsViewProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [defaultView, setDefaultView] = useState<DefaultCalendarView>("month");
  const [unscheduledOpenByDefault, setUnscheduledOpenByDefault] = useState(true);
  const [widthsReset, setWidthsReset] = useState(false);

  const isDemo = isDemoUser(user);

  useEffect(() => {
    setMounted(true);
    const savedView = window.localStorage.getItem("logbook:default-calendar-view");
    if (
      savedView === "month" ||
      savedView === "week" ||
      savedView === "day" ||
      savedView === "agenda"
    ) {
      setDefaultView(savedView);
    }
    const savedSidebar = window.localStorage.getItem("logbook:default-unscheduled-open");
    if (savedSidebar !== null) {
      setUnscheduledOpenByDefault(savedSidebar === "true");
    }
  }, []);

  function handleSelectDefaultView(view: DefaultCalendarView) {
    setDefaultView(view);
    window.localStorage.setItem("logbook:default-calendar-view", view);
  }

  function handleToggleUnscheduledDefault() {
    const next = !unscheduledOpenByDefault;
    setUnscheduledOpenByDefault(next);
    window.localStorage.setItem("logbook:default-unscheduled-open", String(next));
  }

  function handleResetSidebarWidths() {
    window.localStorage.removeItem("logbook:sidebar-width");
    window.localStorage.removeItem("logbook:unscheduled-sidebar-width");
    setWidthsReset(true);
    setTimeout(() => {
      window.location.reload();
    }, 500);
  }

  return (
    <div className="space-y-6">
      {/* ── Profile ────────────────────────────────────────────────── */}
      <Card className="border border-border/80 shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-primary" />
            Profile & Account
          </CardTitle>
          <CardDescription className="text-xs">
            Your active Log-Book identity and session status
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar className="h-12 w-12 border border-border">
              <AvatarImage src={user.image ?? undefined} alt={user.name} />
              <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-semibold text-foreground">{user.name}</p>
                {isDemo && (
                  <Badge variant="outline" className="text-[10px]">
                    Demo Mode
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>

          {isDemo && (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              <span>Demo session active — destructive changes are protected</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Appearance ─────────────────────────────────────────────── */}
      <Card className="border border-border/80 shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sun className="h-4 w-4 text-primary" />
            Appearance
          </CardTitle>
          <CardDescription className="text-xs">
            Choose how Log-Book looks across all devices
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3 max-w-md">
            {[
              { id: "light", label: "Light", Icon: Sun },
              { id: "dark", label: "Dark", Icon: Moon },
              { id: "system", label: "System", Icon: Laptop },
            ].map(({ id, label, Icon }) => {
              const active = mounted && theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ── Workspace & Calendar Preferences ───────────────────────── */}
      <Card className="border border-border/80 shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sliders className="h-4 w-4 text-primary" />
            Calendar & Workspace Preferences
          </CardTitle>
          <CardDescription className="text-xs">
            Customize default views and layout behavior stored locally in your browser
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Default Calendar View */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Default Calendar View</p>
              <p className="text-xs text-muted-foreground">
                View opened automatically when visiting the Calendar page
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-border p-1">
              {CALENDAR_VIEWS.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => handleSelectDefaultView(v.value)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    defaultView === v.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {/* Unscheduled Sidebar default state */}
          <div className="flex flex-col gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Unscheduled Holding Sidebar</p>
              <p className="text-xs text-muted-foreground">
                Keep the unscheduled task inbox open when opening Calendar or Day Planner
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={unscheduledOpenByDefault ? "default" : "outline"}
              onClick={handleToggleUnscheduledDefault}
              className="gap-1.5 text-xs w-fit"
            >
              {unscheduledOpenByDefault && <Check className="h-3.5 w-3.5" />}
              {unscheduledOpenByDefault ? "Open by default" : "Collapsed by default"}
            </Button>
          </div>

          {/* Reset Sidebar Widths */}
          <div className="flex flex-col gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Sidebar Widths</p>
              <p className="text-xs text-muted-foreground">
                Restore default widths for both navigation and unscheduled sidebars
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleResetSidebarWidths}
              className="gap-1.5 text-xs w-fit"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {widthsReset ? "Restored! Refreshing..." : "Reset Sidebar Widths"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Keyboard Shortcuts ─────────────────────────────────────── */}
      <Card className="border border-border/80 shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Keyboard className="h-4 w-4 text-primary" />
            Keyboard Shortcuts
          </CardTitle>
          <CardDescription className="text-xs">
            Navigate faster without leaving your keyboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {SHORTCUTS.map((item) => (
              <div
                key={item.description}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs"
              >
                <span className="text-muted-foreground">{item.description}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {item.keys.map((key) => (
                    <kbd
                      key={key}
                      className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground"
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
    </div>
  );
}
