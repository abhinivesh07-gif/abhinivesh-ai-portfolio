import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

const REPOSITORY = "abhinivesh07-gif/abhinivesh-ai-portfolio";
const BRANCH = "main";
const FILE_PATH = "src/data/certificates.json";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/github";

export type GitHubSyncResult = {
  ok: boolean;
  message: string;
  commitUrl: string;
};

type GitHubCredentials = { lovableKey: string; githubKey: string };

type SerializableCertificate = {
  title: string;
  issuer: string;
  topics: string[];
  date: string;
  image: string;
  url: string;
};

export function serializeCertificates(rows: SerializableCertificate[]): string {
  return `${JSON.stringify(
    rows.map(({ title, issuer, topics, date, image, url }) => ({ title, issuer, topics, date, image, url })),
    null,
    2,
  )}\n`;
}

function encodeBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function githubRequest(
  path: string,
  credentials: GitHubCredentials,
  init?: RequestInit,
): Promise<Response> {
  return fetch(`${GATEWAY_URL}/${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${credentials.lovableKey}`,
      "X-Connection-Api-Key": credentials.githubKey,
      ...init?.headers,
    },
  });
}

/** Copies the current public collection to GitHub without exposing repository credentials to the browser. */
export async function syncCertificatesToGitHub(
  supabase: SupabaseClient<Database>,
  credentials: GitHubCredentials,
): Promise<GitHubSyncResult> {
  try {
    const { data, error } = await supabase
      .from("certificates")
      .select("title, issuer, topics, date, image_url, url")
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(`Could not read the saved collection: ${error.message}`);

    const content = serializeCertificates(
      (data ?? []).map((row) => ({
        title: row.title,
        issuer: row.issuer,
        topics: row.topics,
        date: row.date,
        image: row.image_url,
        url: row.url,
      })),
    );
    const encodedPath = FILE_PATH.split("/").map(encodeURIComponent).join("/");
    const endpoint = `repos/${REPOSITORY}/contents/${encodedPath}`;
    const currentResponse = await githubRequest(`${endpoint}?ref=${BRANCH}`, credentials);
    const currentBody = await currentResponse.text();
    if (!currentResponse.ok && currentResponse.status !== 404) {
      throw new Error(`GitHub could not read the collection [${currentResponse.status}]: ${currentBody}`);
    }

    let sha: string | undefined;
    if (currentResponse.ok) {
      const current = JSON.parse(currentBody) as { sha?: string; content?: string };
      sha = current.sha;
      if (typeof current.content === "string" && current.content.replace(/\s/g, "") === encodeBase64Utf8(content)) {
        return { ok: true, message: "GitHub is already up to date.", commitUrl: "" };
      }
    }

    const saveResponse = await githubRequest(endpoint, credentials, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Update certificates from portfolio editor",
        content: encodeBase64Utf8(content),
        branch: BRANCH,
        ...(sha ? { sha } : {}),
      }),
    });
    const saveBody = await saveResponse.text();
    if (!saveResponse.ok) {
      throw new Error(`GitHub could not save the collection [${saveResponse.status}]: ${saveBody}`);
    }
    const saved = JSON.parse(saveBody) as { commit?: { html_url?: string } };
    return {
      ok: true,
      message: "Live collection saved and copied to GitHub.",
      commitUrl: saved.commit?.html_url ?? "",
    };
  } catch (error) {
    console.error("[certificates] GitHub sync failed", error);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "GitHub sync failed. Use Retry GitHub sync.",
      commitUrl: "",
    };
  }
}
