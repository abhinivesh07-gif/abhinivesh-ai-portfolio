import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, RefreshCw, WifiOff, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PORTFOLIO_CONTENT_QUERY_KEY, usePortfolioContent } from "@/hooks/use-portfolio-content";
import type { PortfolioContent } from "@/lib/portfolio-content";
import { getLivePortfolioContent } from "@/lib/portfolio.functions";
import { clearAppCaches, computeContentFingerprint, setupServiceWorker } from "@/lib/pwa";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const CONTENT_CHECK_INTERVAL_MS = 3 * 60 * 1000;

export function AppShellExtras() {
  const queryClient = useQueryClient();
  const { data: currentContent } = usePortfolioContent();
  const loadLiveContent = useServerFn(getLivePortfolioContent);

  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(true);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [help, setHelp] = useState(false);
  const [offline, setOffline] = useState(false);

  const [swUpdate, setSwUpdate] = useState<(() => Promise<void>) | null>(null);
  const [pendingContent, setPendingContent] = useState<PortfolioContent | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);

  const shownFingerprint = useRef<string>(computeContentFingerprint(currentContent));

  useEffect(() => {
    // Only record initial/synced content when no pending update banner is active.
    if (!pendingContent) {
      shownFingerprint.current = computeContentFingerprint(currentContent);
    }
  }, [currentContent, pendingContent]);

  useEffect(() => {
    const cleanupSw = setupServiceWorker((applyUpdate) => {
      setUpdateDismissed(false);
      setSwUpdate(() => applyUpdate);
    });
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    setOffline(!navigator.onLine);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      cleanupSw();
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const checkContentUpdate = async () => {
      if (!active || !navigator.onLine) return;
      try {
        const latest = await loadLiveContent();
        if (!active || !latest) return;
        const latestHash = computeContentFingerprint(latest);
        if (latestHash !== shownFingerprint.current) {
          setPendingContent(latest);
          setUpdateDismissed(false);
        }
      } catch {
        // Silent background check; ignore transient network errors.
      }
    };

    const onFocus = () => void checkContentUpdate();
    const onOnline = () => void checkContentUpdate();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void checkContentUpdate();
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => void checkContentUpdate(), CONTENT_CHECK_INTERVAL_MS);

    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [loadLiveContent]);

  const install = async () => {
    if (!deferred) {
      setHelp(true);
      return;
    }
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

  const applyUpdateNow = async () => {
    if (updating) return;
    setUpdating(true);
    try {
      if (swUpdate) {
        await swUpdate();
        return;
      }
      if (pendingContent) {
        queryClient.setQueryData(PORTFOLIO_CONTENT_QUERY_KEY, pendingContent);
        shownFingerprint.current = computeContentFingerprint(pendingContent);
        setPendingContent(null);
        await clearAppCaches();
        window.location.reload();
      }
    } finally {
      setUpdating(false);
    }
  };

  const hasUpdate = Boolean((swUpdate || pendingContent) && !updateDismissed);

  return (
    <>
      {offline && (
        <div
          role="status"
          className="glass-strong fixed inset-x-3 top-20 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm text-foreground"
        >
          <WifiOff className="size-4 shrink-0 text-cyan" />
          You're offline — showing the saved version of this portfolio.
        </div>
      )}

      {hasUpdate && (
        <div
          role="status"
          aria-live="polite"
          className="glass-strong border-gradient fixed inset-x-3 top-20 z-[65] mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-glow-violet"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-brand-soft text-cyan">
              <RefreshCw className={updating ? "size-4 animate-spin" : "size-4"} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">New portfolio update available</p>
              <p className="text-xs text-muted-foreground">
                Update now to see the latest projects, certificates & resume.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="hero"
              size="sm"
              className="h-8 rounded-full px-3.5 text-xs"
              disabled={updating}
              onClick={() => void applyUpdateNow()}
            >
              {updating ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Update now
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Dismiss update notice"
              onClick={() => setUpdateDismissed(true)}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {!installed && !installDismissed && (
        <div
          className="fixed bottom-5 left-5 z-[60] flex items-center gap-1"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        >
          <Button variant="hero" size="pill" onClick={install} className="h-10 px-4 text-[0.82rem]">
            <Download /> Install App
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Hide install button"
            className="glass size-8 rounded-full text-muted-foreground hover:text-foreground"
            onClick={() => setInstallDismissed(true)}
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      {help && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-help"
          className="fixed inset-0 z-[110] grid place-items-center bg-background/80 p-5 backdrop-blur-sm"
          onClick={() => setHelp(false)}
        >
          <div className="glass-strong relative w-full max-w-sm rounded-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close"
              className="absolute right-2 top-2"
              onClick={() => setHelp(false)}
            >
              <X />
            </Button>
            <h2 id="install-help" className="font-display text-lg font-semibold text-foreground">
              Install this app
            </h2>
            <ul className="mt-4 grid gap-3 text-sm text-muted-foreground">
              <li>
                <span className="font-semibold text-foreground">Android (Chrome):</span> tap the ⋮ menu, then "Install
                app" or "Add to Home screen".
              </li>
              <li>
                <span className="font-semibold text-foreground">iPhone (Safari):</span> tap Share, then "Add to Home
                Screen".
              </li>
              <li>
                <span className="font-semibold text-foreground">Desktop (Chrome/Edge):</span> click the install icon in
                the address bar.
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
