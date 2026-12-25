import { useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Pencil, ShieldCheck, Settings2 } from "lucide-react";

import { useOwnerAccess } from "@/hooks/use-owner-access";
import { Button } from "@/components/ui/button";

export type EditorTab =
  | "projects"
  | "certificates"
  | "skills"
  | "experience"
  | "achievements"
  | "education"
  | "profile";

/**
 * Silent keyboard shortcut (Ctrl+Shift+E / Alt+Shift+E) + owner-only floating dock.
 * Public visitors never see any edit button, badge, or link anywhere on the page.
 */
export function OwnerControls() {
  const { isOwner, signOut } = useOwnerAccess();
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.altKey) && event.shiftKey && event.key.toLowerCase() === "e") {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
        event.preventDefault();
        void navigate({ to: "/admin", search: { tab: "projects" } });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  if (!isOwner) return null;

  return (
    <aside
      aria-label="Owner mode controls"
      className="glass-strong border-gradient fixed bottom-5 right-5 z-[70] flex flex-wrap items-center gap-2 rounded-full px-3 py-2 shadow-glow-violet"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <span className="flex items-center gap-1.5 pl-1 font-mono text-[0.7rem] uppercase tracking-[0.14em] text-cyan">
        <ShieldCheck className="size-3.5" /> Owner Mode
      </span>
      <Button asChild variant="hero" size="sm" className="h-8 rounded-full px-3.5 text-xs">
        <Link to="/admin" search={{ tab: "projects" }}>
          <Settings2 className="size-3.5" /> Edit Portfolio
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:text-foreground"
        onClick={() => void signOut()}
        aria-label="Sign out of owner mode"
      >
        <LogOut className="size-3.5" /> Sign out
      </Button>
    </aside>
  );
}

/**
 * Discreet section-level edit button. Strictly returns null for every visitor
 * who is not verified server-side as the portfolio owner.
 */
export function OwnerEditButton({ tab, label = "Edit" }: { tab: EditorTab; label?: string }) {
  const { isOwner } = useOwnerAccess();
  if (!isOwner) return null;

  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="h-8 rounded-full border-cyan/40 bg-cyan/10 px-3.5 text-xs font-medium text-cyan hover:border-cyan hover:bg-cyan/20"
    >
      <Link to="/admin" search={{ tab }}>
        <Pencil className="size-3.5" /> {label}
      </Link>
    </Button>
  );
}
