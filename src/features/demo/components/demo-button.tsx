"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DemoButtonProps extends ButtonProps {
  redirectTo?: string;
  showIcon?: boolean;
}

export function DemoButton({
  className,
  variant = "default",
  size = "default",
  redirectTo = "/dashboard",
  showIcon = true,
  children,
  onClick,
  disabled,
  ...props
}: DemoButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleDemoLogin(event: React.MouseEvent<HTMLButtonElement>) {
    if (onClick) {
      onClick(event);
    }
    if (event.isDefaultPrevented()) {
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/demo/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error?.message || data?.message || "Failed to initialize demo session",
        );
      }

      const targetUrl = data?.redirectTo || redirectTo || "/dashboard";
      window.location.href = targetUrl;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "An error occurred starting demo mode";
      setErrorMessage(message);
      setIsLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-center">
      <Button
        variant={variant}
        size={size}
        disabled={disabled || isLoading}
        onClick={handleDemoLogin}
        className={cn("gap-2 font-medium transition-all shadow-xs", className)}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Entering Demo Mode...</span>
          </>
        ) : (
          <>
            {showIcon && <Sparkles className="h-4 w-4 text-amber-500 animate-pulse" />}
            {children || <span>Explore Live Demo</span>}
          </>
        )}
      </Button>
      {errorMessage && (
        <span className="mt-1 text-xs text-destructive animate-fade-in font-medium">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
