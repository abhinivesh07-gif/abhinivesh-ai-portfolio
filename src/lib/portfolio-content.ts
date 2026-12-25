import { z } from "zod";

import { isCertificateResource } from "./certificates";

export const SKILL_ICONS = [
  "python",
  "c",
  "cpp",
  "java",
  "html",
  "css",
  "javascript",
  "mysql",
  "pandas",
  "oop",
  "problem",
  "logic",
  "database",
  "ai",
  "ml",
  "datascience",
] as const;

export type SkillIcon = (typeof SKILL_ICONS)[number];

export const SKILL_GROUP_ICONS = ["code", "globe", "database", "layers", "sparkles"] as const;
export const HIGHLIGHT_ICONS = ["learner", "innovation", "solver"] as const;
export const EXPERIENCE_ICONS = ["rocket", "lightbulb", "flag", "globe", "users", "puzzle"] as const;
export const ACHIEVEMENT_ICONS = ["karate", "throwball", "trophy", "medal", "academic", "quiz"] as const;

export function isSafeExternalUrl(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.includes(".");
  } catch {
    return false;
  }
}

const safeAsset = (label: string) =>
  z
    .string()
    .trim()
    .max(2048, `${label} is too long.`)
    .refine(isCertificateResource, `${label} must be an HTTPS link, site path, or uploaded file.`);

const safeLink = (label: string) =>
  z
    .string()
    .trim()
    .max(2048, `${label} is too long.`)
    .refine(isSafeExternalUrl, `${label} must start with https://`);

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  firstName: z.string().trim().min(1).max(60),
  initials: z.string().trim().min(1).max(4),
  role: z.string().trim().max(240),
  heroRoles: z.array(z.string().trim().min(1).max(60)).max(8),
  college: z.string().trim().max(200),
  collegeCity: z.string().trim().max(120),
  location: z.string().trim().max(160),
  tagline: z.string().trim().max(240),
  headline: z.string().trim().max(240),
  introTagline: z.string().trim().max(200),
  introRoles: z.string().trim().max(200),
  heroDescription: z.string().trim().max(600),
  intro: z.string().trim().max(1000),
  photo: safeAsset("Profile photo"),
  resumeUrl: safeAsset("Resume PDF"),
});

export const resumeSchema = z.object({
  intro: z.string().trim().max(400),
  pdfUrl: safeAsset("Resume PDF"),
  previewImage: safeAsset("Resume preview image"),
  previewAlt: z.string().trim().max(240),
  fileName: z.string().trim().min(1).max(160),
});

export const socialsSchema = z.object({
  email: z.string().trim().max(200).refine((v) => !v || z.string().email().safeParse(v).success, "Enter a valid email address."),
  linkedin: safeLink("LinkedIn URL"),
  github: safeLink("GitHub URL"),
});

export const aboutHighlightSchema = z.object({
  icon: z.enum(HIGHLIGHT_ICONS),
  title: z.string().trim().min(1).max(100),
  text: z.string().trim().min(1).max(400),
});

export const aboutSchema = z.object({
  paragraphs: z.array(z.string().trim().min(1).max(1200)).max(10),
  highlights: z.array(aboutHighlightSchema).max(6),
});

export const skillItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  icon: z.enum(SKILL_ICONS),
});

export const skillGroupSchema = z.object({
  title: z.string().trim().min(1).max(100),
  icon: z.enum(SKILL_GROUP_ICONS),
  blurb: z.string().trim().max(200),
  skills: z.array(skillItemSchema).max(30),
});

export const projectItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(2, "Enter a project title.").max(140),
  category: z.string().trim().max(60),
  subtitle: z.string().trim().max(200),
  description: z.string().trim().max(1200),
  tech: z.array(z.string().trim().min(1).max(50)).max(20),
  image: safeAsset("Project cover image"),
  imageAlt: z.string().trim().max(240),
  github: safeLink("GitHub repository URL"),
  demo: safeLink("Live app URL"),
  githubLabel: z.string().trim().max(60).optional(),
  demoLabel: z.string().trim().max(60).optional(),
  apk: safeLink("APK download URL"),
});

export const experienceItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  kind: z.string().trim().max(60),
  icon: z.enum(EXPERIENCE_ICONS),
  description: z.string().trim().max(800),
  date: z.string().trim().max(60),
  result: z.string().trim().max(120),
});

export const achievementItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(1).max(60),
  icon: z.enum(ACHIEVEMENT_ICONS),
});

export const educationItemSchema = z.object({
  status: z.string().trim().max(40),
  degree: z.string().trim().min(2).max(200),
  institution: z.string().trim().min(2).max(200),
  place: z.string().trim().max(140),
  period: z.string().trim().max(60),
  note: z.string().trim().max(200),
});

export const portfolioCertificateSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(2, "Enter the certificate title.").max(200),
  issuer: z.string().trim().max(160),
  topics: z.array(z.string().trim().min(1).max(60)).max(8),
  date: z.string().trim().max(40),
  image: safeAsset("Certificate image"),
  url: safeAsset("Certificate PDF or link"),
  position: z.number().int().min(0).default(0),
});

export const portfolioContentSchema = z.object({
  profile: profileSchema,
  resume: resumeSchema,
  socials: socialsSchema,
  about: aboutSchema,
  skillGroups: z.array(skillGroupSchema).max(20),
  projects: z.array(projectItemSchema).max(50),
  experience: z.array(experienceItemSchema).max(50),
  achievements: z.array(achievementItemSchema).max(50),
  education: z.array(educationItemSchema).max(20),
  certifications: z.array(portfolioCertificateSchema).max(500),
});

export type PortfolioProfile = z.infer<typeof profileSchema>;
export type PortfolioResume = z.infer<typeof resumeSchema>;
export type PortfolioSocials = z.infer<typeof socialsSchema>;
export type PortfolioAbout = z.infer<typeof aboutSchema>;
export type PortfolioSkillGroup = z.infer<typeof skillGroupSchema>;
export type PortfolioProject = z.infer<typeof projectItemSchema>;
export type PortfolioExperience = z.infer<typeof experienceItemSchema>;
export type PortfolioAchievement = z.infer<typeof achievementItemSchema>;
export type PortfolioEducation = z.infer<typeof educationItemSchema>;
export type PortfolioCertificate = z.infer<typeof portfolioCertificateSchema>;
export type PortfolioContent = z.infer<typeof portfolioContentSchema>;

export function slugifyId(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || `item-${Date.now().toString(36)}`;
}

/**
 * Checks whether a storage asset path (e.g. `certificate-files/...`) is
 * actively referenced by any public field of the live portfolio content.
 */
export function isPortfolioReferencedAsset(content: PortfolioContent, resource: string): boolean {
  if (!resource) return false;
  if (
    content.profile.resumeUrl === resource ||
    content.profile.photo === resource ||
    content.resume.pdfUrl === resource ||
    content.resume.previewImage === resource
  ) {
    return true;
  }
  if (content.projects.some((project) => project.image === resource)) {
    return true;
  }
  if (content.certifications.some((cert) => cert.url === resource || cert.image === resource)) {
    return true;
  }
  return false;
}
