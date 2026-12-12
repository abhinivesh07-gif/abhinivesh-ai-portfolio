import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";

import { certifications } from "@/data/portfolio";
import type { Database } from "@/integrations/supabase/types";
import { finderQuerySchema } from "./certificate-finder";
import { findCertificates } from "./certificate-finder.server";

/** Public: any visitor can search the live certificate collection with AI. */
export const searchCertificates = createServerFn({ method: "POST" })
  .inputValidator((input: { query: string }) => finderQuerySchema.parse(input))
  .handler(async ({ data }) => {
    let collection: { title: string; issuer: string; topics: string[]; date: string; image: string; url: string }[] =
      certifications;
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (url && key) {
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
      const result = await publicClient
        .from("certificates")
        .select("title, issuer, topics, date, image_url, url")
        .order("position", { ascending: true })
        .order("created_at", { ascending: true })
        .limit(500);
      if (!result.error) {
        collection = result.data.map((row) => ({
          title: row.title,
          issuer: row.issuer,
          topics: row.topics,
          date: row.date,
          image: row.image_url,
          url: row.url,
        }));
      }
    }
    return findCertificates(data.query, getRequest(), collection);
  });
