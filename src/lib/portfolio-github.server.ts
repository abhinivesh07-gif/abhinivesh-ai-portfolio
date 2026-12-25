import { defaultPortfolioContent } from "@/data/portfolio";
import { portfolioContentSchema, type PortfolioContent } from "./portfolio-content";
import { serializeCertificates, type GitHubSyncResult } from "./certificate-github.server";

const REPOSITORY = "abhinivesh07-gif/abhinivesh-ai-portfolio";
const BRANCH = "main";
const PORTFOLIO_FILE_PATH = "src/data/portfolio-content.json";
const CERTIFICATES_FILE_PATH = "src/data/certificates.json";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/github";
const PUBLIC_RAW_URL = `https://raw.githubusercontent.com/${REPOSITORY}/${BRANCH}/${PORTFOLIO_FILE_PATH}`;
const CACHE_TTL_MS = 30_000;

type GitHubCredentials = { lovableKey: string; githubKey: string };

let cachedContent: { value: PortfolioContent; expiresAt: number } | null = null;

export function setPortfolioContentCache(content: PortfolioContent) {
  cachedContent = { value: content, expiresAt: Date.now() + CACHE_TTL_MS };
}

export function clearPortfolioContentCache() {
  cachedContent = null;
}

function encodeBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function serializePortfolioContent(content: PortfolioContent): string {
  return `${JSON.stringify(content, null, 2)}\n`;
}

async function githubGatewayRequest(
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

function envCredentials(): GitHubCredentials | null {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const githubKey = process.env["GITHUB_API_KEY"];
  if (!lovableKey || !githubKey) return null;
  return { lovableKey, githubKey };
}

/**
 * Reads the live portfolio JSON from GitHub (cached briefly in memory),
 * falling back cleanly to the bundled JSON when offline or unavailable.
 */
export async function readLivePortfolioContent(): Promise<PortfolioContent> {
  if (cachedContent && Date.now() < cachedContent.expiresAt) {
    return cachedContent.value;
  }

  try {
    const creds = envCredentials();
    let rawText: string | null = null;

    if (creds) {
      const encodedPath = PORTFOLIO_FILE_PATH.split("/").map(encodeURIComponent).join("/");
      const res = await githubGatewayRequest(`repos/${REPOSITORY}/contents/${encodedPath}?ref=${BRANCH}`, creds);
      if (res.ok) {
        const body = (await res.json()) as { content?: string };
        if (typeof body.content === "string") {
          rawText = decodeBase64Utf8(body.content);
        }
      }
    }

    if (!rawText) {
      const res = await fetch(`${PUBLIC_RAW_URL}?t=${Math.floor(Date.now() / 30_000)}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) rawText = await res.text();
    }

    if (rawText) {
      const parsed = portfolioContentSchema.safeParse(JSON.parse(rawText));
      if (parsed.success) {
        setPortfolioContentCache(parsed.data);
        return parsed.data;
      }
    }
  } catch (error) {
    console.warn("[portfolio] Live GitHub read fell back to bundled content", error);
  }

  return defaultPortfolioContent;
}

async function putGitHubFile(
  filePath: string,
  content: string,
  commitMessage: string,
  credentials: GitHubCredentials,
): Promise<{ ok: boolean; skipped?: boolean; commitUrl: string; message?: string }> {
  const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
  const endpoint = `repos/${REPOSITORY}/contents/${encodedPath}`;
  const encodedContent = encodeBase64Utf8(content);

  const currentResponse = await githubGatewayRequest(`${endpoint}?ref=${BRANCH}`, credentials);
  const currentBody = await currentResponse.text();
  if (!currentResponse.ok && currentResponse.status !== 404) {
    return {
      ok: false,
      commitUrl: "",
      message: `GitHub could not read ${filePath} [${currentResponse.status}]: ${currentBody}`,
    };
  }

  let sha: string | undefined;
  if (currentResponse.ok) {
    const current = JSON.parse(currentBody) as { sha?: string; content?: string };
    sha = current.sha;
    if (typeof current.content === "string" && current.content.replace(/\s/g, "") === encodedContent) {
      return { ok: true, skipped: true, commitUrl: "" };
    }
  }

  const saveResponse = await githubGatewayRequest(endpoint, credentials, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: commitMessage,
      content: encodedContent,
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  const saveBody = await saveResponse.text();
  if (!saveResponse.ok) {
    return {
      ok: false,
      commitUrl: "",
      message: `GitHub could not save ${filePath} [${saveResponse.status}]: ${saveBody}`,
    };
  }

  const saved = JSON.parse(saveBody) as { commit?: { html_url?: string } };
  return { ok: true, commitUrl: saved.commit?.html_url ?? "" };
}

/**
 * Commits both src/data/portfolio-content.json and src/data/certificates.json
 * to GitHub through the server-only Lovable connector gateway.
 */
export async function savePortfolioContentToGitHub(
  content: PortfolioContent,
  credentials: GitHubCredentials,
): Promise<GitHubSyncResult> {
  try {
    const portfolioJson = serializePortfolioContent(content);
    const certificatesJson = serializeCertificates(
      content.certifications.map(({ title, issuer, topics, date, image, url }) => ({
        title,
        issuer,
        topics,
        date,
        image,
        url,
      })),
    );

    const portfolioResult = await putGitHubFile(
      PORTFOLIO_FILE_PATH,
      portfolioJson,
      "Update portfolio content from owner editor",
      credentials,
    );
    if (!portfolioResult.ok) {
      return {
        ok: false,
        message: portfolioResult.message ?? "Could not save portfolio content to GitHub.",
        commitUrl: "",
      };
    }

    const certsResult = await putGitHubFile(
      CERTIFICATES_FILE_PATH,
      certificatesJson,
      "Sync certificates from owner portfolio editor",
      credentials,
    );
    if (!certsResult.ok) {
      return {
        ok: false,
        message: certsResult.message ?? "Portfolio saved, but certificates.json sync failed.",
        commitUrl: portfolioResult.commitUrl,
      };
    }

    if (portfolioResult.skipped && certsResult.skipped) {
      return { ok: true, message: "GitHub is already up to date.", commitUrl: "" };
    }

    return {
      ok: true,
      message: "Portfolio saved live and synced to GitHub.",
      commitUrl: portfolioResult.commitUrl || certsResult.commitUrl,
    };
  } catch (error) {
    console.error("[portfolio] GitHub sync failed", error);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "GitHub sync failed. Please retry.",
      commitUrl: "",
    };
  }
}
