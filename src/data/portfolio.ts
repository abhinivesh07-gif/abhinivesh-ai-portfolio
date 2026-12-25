/**
 * ============================================================
 *  PORTFOLIO CONTENT — sourced from src/data/portfolio-content.json
 * ============================================================
 *  The owner can edit every section live at /admin (sign in with
 *  abhinivesh437@gmail.com). Public visitors never see edit controls.
 */
import rawContent from "./portfolio-content.json";
import type {
  PortfolioContent,
  PortfolioProject,
  SkillIcon as ContentSkillIcon,
} from "@/lib/portfolio-content";

export type SkillIcon = ContentSkillIcon;

export const defaultPortfolioContent = rawContent as PortfolioContent;

export const profile = defaultPortfolioContent.profile;
export const resume = defaultPortfolioContent.resume;
export const socials = defaultPortfolioContent.socials;

export const navItems = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "skills", label: "Skills" },
  { id: "projects", label: "Projects" },
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "achievements", label: "Achievements" },
  { id: "certifications", label: "Certifications" },
  { id: "resume", label: "Resume" },
  { id: "contact", label: "Contact" },
] as const;

export const about = defaultPortfolioContent.about;
export const skillGroups = defaultPortfolioContent.skillGroups;
export const projects: PortfolioProject[] = defaultPortfolioContent.projects;
export const experience = defaultPortfolioContent.experience;
export const achievements = defaultPortfolioContent.achievements;
export const certifications = defaultPortfolioContent.certifications;
export const education = defaultPortfolioContent.education;
