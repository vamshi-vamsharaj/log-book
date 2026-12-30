"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";

import { SidebarGroup } from "@/components/layout/sidebar-group";
import { Button } from "@/components/ui/button";
import { NAVIGATION_GROUPS } from "@/config/navigation";
import { APP_NAME } from "@/constants";
import { useResizableWidth } from "@/hooks/use-resizable-width";
import { useSidebarCollapsed } from "@/hooks/use-sidebar-collapsed";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const { collapsed, toggle } = useSidebarCollapsed();
  const { width, isResizing, handlePointerDown, resetWidth } = useResizableWidth({
    storageKey: "logbook:sidebar-width",
    defaultWidth: 256,
    minWidth: 180,
    maxWidth: 380,
    side: "right",
  });

  return (
    <aside
      style={collapsed ? undefined : { width }}
      className={cn(
        "relative hidden h-full shrink-0 flex-col border-r bg-background md:flex",
        !isResizing && "transition-[width] duration-200",
        collapsed && "w-16",
      )}
    >
      <div className="flex h-14 items-center justify-between gap-2 border-b px-3">
        {!collapsed ? (
          <Link href="/dashboard" className="truncate text-sm font-semibold">
            {APP_NAME}
          </Link>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto px-2 py-4">
        {NAVIGATION_GROUPS.map((group) => (
          <SidebarGroup key={group.key} group={group} collapsed={collapsed} />
        ))}
      </div>

      {/* Right-edge resize handle when expanded */}
      {!collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize navigation sidebar"
          title="Drag to resize sidebar (double-click to reset)"
          onPointerDown={handlePointerDown}
          onDoubleClick={resetWidth}
          className={cn(
            "absolute inset-y-0 right-0 z-20 w-1.5 cursor-col-resize transition-colors",
            "hover:bg-primary/30 active:bg-primary/50",
            isResizing && "bg-primary/50",
          )}
        />
      )}
    </aside>
  );
}
