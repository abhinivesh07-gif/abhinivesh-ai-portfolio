import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { portfolioContentSchema, type PortfolioContent } from "./portfolio-content";
import type { GitHubSyncResult } from "./certificate-github.server";
import {
  clearPortfolioContentCache,
  readLivePortfolioContent,
  savePortfolioContentToGitHub,
  setPortfolioContentCache,
} from "./portfolio-github.server";
import { CERTIFICATE_BUCKET } from "./certificates";

async function requireAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Owner access is required to edit this portfolio.");
}

function githubCredentials() {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const githubKey = process.env["GITHUB_API_KEY"];
  if (!lovableKey || !githubKey) {
    throw new Error("GitHub syncing is not configured on this server.");
  }
  return { lovableKey, githubKey };
}

/** Public read of the live portfolio dataset (cached briefly on the server). */
export const getLivePortfolioContent = createServerFn({ method: "GET" }).handler(async () => {
  return readLivePortfolioContent();
});

/** Authenticated check returning whether the signed-in user is the portfolio owner. */
export const getOwnerAccessState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error) throw new Error("Could not verify owner access.");
    return { isAdmin: data === true };
  });

/**
 * Owner-only save for the entire portfolio dataset.
 * Updates the live server cache immediately, keeps any private storage
 * upload references indexed in public.certificates so /api/public/certificate-file
 * can serve them safely, and commits portfolio-content.json + certificates.json to GitHub.
 */
export const savePortfolioContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => portfolioContentSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ content: PortfolioContent; github: GitHubSyncResult }> => {
    await requireAdmin(context.supabase, context.userId);

    const normalized: PortfolioContent = {
      ...data,
      certifications: data.certifications.map((cert, index) => ({
        ...cert,
        position: index * 10,
      })),
    };

    // Best-effort sync of uploaded private storage references into public.certificates
    // so /api/public/certificate-file keeps serving newly uploaded PDFs/images.
    try {
      const prefix = `${CERTIFICATE_BUCKET}/`;
      const hasManagedUploads = normalized.certifications.some(
        (c) => c.image.startsWith(prefix) || c.url.startsWith(prefix),
      );
      if (hasManagedUploads) {
        const { data: existing } = await context.supabase
          .from("certificates")
          .select("id, image_url, url")
          .limit(500);
        const existingSet = new Set(
          (existing ?? []).flatMap((row) => [row.image_url, row.url]).filter((v) => v.startsWith(prefix)),
        );
        const missing = normalized.certifications.filter(
          (c) =>
            (c.image.startsWith(prefix) && !existingSet.has(c.image)) ||
            (c.url.startsWith(prefix) && !existingSet.has(c.url)),
        );
        if (missing.length > 0) {
          await context.supabase.from("certificates").insert(
            missing.map((c) => ({
              title: c.title,
              issuer: c.issuer,
              topics: c.topics,
              date: c.date,
              image_url: c.image,
              url: c.url,
              position: c.position,
            })),
          );
        }
      }
    } catch (err) {
      console.warn("[portfolio] Best-effort certificate upload index sync failed", err);
    }

    setPortfolioContentCache(normalized);

    let github: GitHubSyncResult;
    try {
      github = await savePortfolioContentToGitHub(normalized, githubCredentials());
    } catch (error) {
      clearPortfolioContentCache();
      setPortfolioContentCache(normalized);
      github = {
        ok: false,
        message: error instanceof Error ? error.message : "GitHub syncing is not configured.",
        commitUrl: "",
      };
    }

    return { content: normalized, github };
  });
