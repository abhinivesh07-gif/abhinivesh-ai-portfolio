import { z } from "zod";

export const CERTIFICATE_BUCKET = "certificate-files";
const STORAGE_PREFIX = `${CERTIFICATE_BUCKET}/`;

export type Certificate = {
  id: string;
  title: string;
  issuer: string;
  topics: string[];
  date: string;
  image: string;
  url: string;
  position: number;
};

export function isCertificateResource(value: string): boolean {
  if (!value) return true;
  if (value.includes("..") || value.includes("\\")) return false;
  if (value.startsWith("/__l5e/") || value.startsWith("/certificates/") || value.startsWith("/projects/")) {
    return !value.includes("//");
  }
  if (value.startsWith(STORAGE_PREFIX)) {
    const path = value.slice(STORAGE_PREFIX.length);
    return Boolean(path) && !path.includes("//") && !path.startsWith("/");
  }
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const resource = (label: string) =>
  z
    .string()
    .trim()
    .max(2048, `${label} is too long.`)
    .refine(isCertificateResource, `Use an HTTPS link, a site asset path, or an uploaded ${label.toLowerCase()}.`);

export const certificateInputSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().min(2, "Enter the certificate title.").max(200, "Keep the title under 200 characters."),
  issuer: z.string().trim().max(160, "Keep the issuer under 160 characters."),
  topics: z
    .array(z.string().trim().min(1, "Topics cannot be empty.").max(60, "Keep each topic under 60 characters."))
    .max(8, "Use at most 8 topics."),
  date: z.string().trim().max(40, "Keep the date under 40 characters."),
  image: resource("Image link"),
  url: resource("Certificate link"),
});

export type CertificateInput = z.infer<typeof certificateInputSchema>;

/** Private uploads are served only after the public route confirms a visible certificate references them. */
export function certificateResourceUrl(value: string): string {
  if (!value.startsWith(STORAGE_PREFIX)) return value;
  return `/api/public/certificate-file?path=${encodeURIComponent(value)}`;
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item === undefined) return items;
  next.splice(to, 0, item);
  return next;
}
