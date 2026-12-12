import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import { CERTIFICATE_BUCKET } from "@/lib/certificates";

const pathSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^certificate-files\/[A-Za-z0-9/_-]+\.(?:pdf|png|jpe?g|webp)$/i)
  .refine((value) => !value.includes("..") && !value.includes("//"));

const contentTypes: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export const Route = createFileRoute("/api/public/certificate-file")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const parsed = pathSchema.safeParse(new URL(request.url).searchParams.get("path"));
        if (!parsed.success) return new Response("Invalid certificate file path", { status: 400 });
        const resource = parsed.data;
        const storagePath = resource.slice(`${CERTIFICATE_BUCKET}/`.length);
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return new Response("Certificate storage is unavailable", { status: 503 });

        const publicClient = createClient<Database>(url, key, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
                headers.delete("Authorization");
              }
              headers.set("apikey", key);
              return fetch(input, { ...init, headers });
            },
          },
        });

        // Anonymous callers may download only files attached to a visible certificate.
        const byDocument = await publicClient.from("certificates").select("id").eq("url", resource).limit(1);
        const byImage = byDocument.data?.length
          ? { data: byDocument.data, error: null }
          : await publicClient.from("certificates").select("id").eq("image_url", resource).limit(1);
        if (byDocument.error || byImage.error || !byImage.data?.length) {
          return new Response("Certificate file not found", { status: 404 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from(CERTIFICATE_BUCKET).download(storagePath);
        if (error || !data) return new Response("Certificate file not found", { status: 404 });
        const extension = storagePath.split(".").pop()?.toLowerCase() ?? "";
        const filename = storagePath.split("/").pop()?.replace(/[^A-Za-z0-9._-]/g, "-") ?? "certificate";
        return new Response(data, {
          headers: {
            "Content-Type": contentTypes[extension] ?? "application/octet-stream",
            "Content-Length": String(data.size),
            "Content-Disposition": `inline; filename="${filename}"`,
            "Cache-Control": "public, max-age=300",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
