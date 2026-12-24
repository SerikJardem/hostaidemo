"use client";

import { Button } from "@/components/ui/button";
import { Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n/store";
import { cn } from "@/lib/utils";

/** Prominent RU/EN language switch. Sits at the top of the workspace. */
export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useI18n((s) => s.locale);
  const toggle = useI18n((s) => s.toggle);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggle}
      className={cn("h-9 gap-1.5 border-2 font-semibold", className)}
      aria-label={locale === "ru" ? "Switch to English" : "Переключить на русский"}
    >
      <Languages className="size-4" />
      <span className={cn("rounded px-1.5 py-0.5 text-xs", locale === "ru" ? "bg-[var(--brand)] text-[var(--brand-foreground)]" : "text-muted-foreground")}>
        RU
      </span>
      <span className="text-muted-foreground/50">/</span>
      <span className={cn("rounded px-1.5 py-0.5 text-xs", locale === "en" ? "bg-[var(--brand)] text-[var(--brand-foreground)]" : "text-muted-foreground")}>
        EN
      </span>
    </Button>
  );
}
