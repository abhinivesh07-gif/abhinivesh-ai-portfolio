import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { certificateInputSchema, CERTIFICATE_BUCKET, type Certificate } from "./certificates";
import { syncCertificatesToGitHub, type GitHubSyncResult } from "./certificate-github.server";

async function requireAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Owner access is required to edit certificates.");
}

function credentials() {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const githubKey = process.env["GITHUB_API_KEY"];
  if (!lovableKey || !githubKey) throw new Error("GitHub syncing is not configured.");
  return { lovableKey, githubKey };
}

async function sync(supabase: SupabaseClient<Database>): Promise<GitHubSyncResult> {
  try {
    return await syncCertificatesToGitHub(supabase, credentials());
  } catch (error) {
    console.error("[certificates] GitHub configuration error", error);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "GitHub syncing is not configured.",
      commitUrl: "",
    };
  }
}

export const getCertificateAdminState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error) throw new Error("Could not verify owner access.");
    return { isAdmin: data === true };
  });

export const saveCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => certificateInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const values = {
      title: data.title,
      issuer: data.issuer,
      topics: data.topics,
      date: data.date,
      image_url: data.image,
      url: data.url,
      updated_at: new Date().toISOString(),
    };

    let saved;
    if (data.id) {
      const result = await context.supabase
        .from("certificates")
        .update(values)
        .eq("id", data.id)
        .select("id, title, issuer, topics, date, image_url, url, position")
        .single();
      if (result.error) throw new Error(result.error.message);
      saved = result.data;
    } else {
      const count = await context.supabase.from("certificates").select("id", { count: "exact", head: true });
      if (count.error) throw new Error(count.error.message);
      const result = await context.supabase
        .from("certificates")
        .insert({ ...values, position: (count.count ?? 0) * 10 })
        .select("id, title, issuer, topics, date, image_url, url, position")
        .single();
      if (result.error) throw new Error(result.error.message);
      saved = result.data;
    }

    const github = await sync(context.supabase);
    const certificate: Certificate = {
      id: saved.id,
      title: saved.title,
      issuer: saved.issuer,
      topics: saved.topics,
      date: saved.date,
      image: saved.image_url,
      url: saved.url,
      position: saved.position,
    };
    return { certificate, github };
  });

export const deleteCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const existing = await context.supabase
      .from("certificates")
      .select("image_url, url")
      .eq("id", data.id)
      .single();
    if (existing.error) throw new Error(existing.error.message);
    const result = await context.supabase.from("certificates").delete().eq("id", data.id);
    if (result.error) throw new Error(result.error.message);

    const prefix = `${CERTIFICATE_BUCKET}/`;
    const files = [existing.data.image_url, existing.data.url]
      .filter((value) => value.startsWith(prefix))
      .map((value) => value.slice(prefix.length));
    if (files.length) {
      const removed = await context.supabase.storage.from(CERTIFICATE_BUCKET).remove([...new Set(files)]);
      if (removed.error) console.error("[certificates] Could not remove uploaded files", removed.error);
    }
    return { github: await sync(context.supabase) };
  });

export const reorderCertificates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ orderedIds: z.array(z.string().uuid()).min(1).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const current = await context.supabase.from("certificates").select("*").order("position");
    if (current.error) throw new Error(current.error.message);
    const rows = current.data ?? [];
    if (rows.length !== data.orderedIds.length || rows.some((row) => !data.orderedIds.includes(row.id))) {
      throw new Error("The collection changed. Refresh before reordering.");
    }
    const byId = new Map(rows.map((row) => [row.id, row]));
    const reordered = data.orderedIds.map((id, index) => {
      const row = byId.get(id);
      if (!row) throw new Error("A certificate is missing. Refresh and try again.");
      return { ...row, position: index * 10 };
    });
    const result = await context.supabase.from("certificates").upsert(reordered);
    if (result.error) throw new Error(result.error.message);
    return { github: await sync(context.supabase) };
  });

export const syncCertificatesNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    return { github: await sync(context.supabase) };
  });
