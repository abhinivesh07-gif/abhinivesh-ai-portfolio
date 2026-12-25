const SW_PATH = "/sw.js";
const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

function isRefusedContext(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  const host = window.location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  const lovableHost = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((d) => host.endsWith(d));
  if (lovableHost && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
  if (lovableHost && /^project--.+-dev$/.test(label)) return true;
  for (const d of ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
    if (host === d || host.endsWith(`.${d}`)) return true;
  }
  return new URLSearchParams(window.location.search).get("sw") === "off";
}

async function unregisterAppWorkers() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    regs.filter((r) => (r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith(SW_PATH)).map((r) => r.unregister()),
  );
}

/** Fast deterministic FNV-1a hex fingerprint for detecting live content changes. */
export function computeContentFingerprint(value: unknown): string {
  const str = typeof value === "string" ? value : JSON.stringify(value) ?? "";
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Clears cached HTML/runtime pages so an update always displays fresh content. */
export async function clearAppCaches(): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(
      keys
        .filter((k) => k === "pages" || k.startsWith("workbox-precache"))
        .map((k) => window.caches.delete(k)),
    );
  } catch (err) {
    console.warn("[pwa] Could not clear caches", err);
  }
}

/**
 * Registers the app service worker and notifies `onUpdateAvailable` whenever a
 * new build is downloaded and waiting to activate. Returns a cleanup callback.
 */
export function setupServiceWorker(
  onUpdateAvailable?: (applyUpdate: () => Promise<void>) => void,
): () => void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return () => {};
  }
  if (isRefusedContext()) {
    void unregisterAppWorkers();
    return () => {};
  }

  let disposed = false;
  let reloading = false;
  let registration: ServiceWorkerRegistration | null = null;

  const notify = (reg: ServiceWorkerRegistration) => {
    if (disposed || !onUpdateAvailable) return;
    const applyUpdate = async () => {
      await clearAppCaches();
      const target = reg.waiting;
      if (target) {
        const done = new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 1500);
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => {
              window.clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        });
        target.postMessage({ type: "SKIP_WAITING" });
        await done;
      }
      if (!reloading) {
        reloading = true;
        window.location.reload();
      }
    };
    onUpdateAvailable(applyUpdate);
  };

  const checkForUpdate = () => {
    if (disposed || !registration) return;
    void registration.update().catch(() => {});
  };

  const onVisibility = () => {
    if (document.visibilityState === "visible") checkForUpdate();
  };

  void navigator.serviceWorker
    .register(SW_PATH, { scope: "/", updateViaCache: "none" })
    .then((reg) => {
      if (disposed) return;
      registration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        notify(reg);
      }
      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            notify(reg);
          }
        });
      });
    })
    .catch((err) => {
      console.warn("[pwa] Service worker registration failed", err);
    });

  window.addEventListener("focus", checkForUpdate);
  window.addEventListener("online", checkForUpdate);
  document.addEventListener("visibilitychange", onVisibility);
  const interval = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);

  return () => {
    disposed = true;
    window.removeEventListener("focus", checkForUpdate);
    window.removeEventListener("online", checkForUpdate);
    document.removeEventListener("visibilitychange", onVisibility);
    window.clearInterval(interval);
  };
}
