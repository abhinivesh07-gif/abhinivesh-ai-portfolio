import { describe, expect, it } from "vitest";

import { defaultPortfolioContent } from "@/data/portfolio";
import certificatesJson from "@/data/certificates.json";
import { isPortfolioReferencedAsset, isSafeExternalUrl, portfolioContentSchema } from "./portfolio-content";

describe("Portfolio content schema & seed data", () => {
  it("validates the complete bundled portfolio-content.json", () => {
    const parsed = portfolioContentSchema.safeParse(defaultPortfolioContent);
    expect(parsed.success).toBe(true);
  });

  it("includes DermaScan AI first with valid GitHub and live app links", () => {
    const first = defaultPortfolioContent.projects[0];
    expect(first?.title).toBe("DermaScan AI");
    expect(first?.github).toBe("https://github.com/abhinivesh07-gif/DERMASCAN-");
    expect(first?.demo).toBe("https://dermascan-ai-production-acc80431.up.railway.app");
    expect(first?.image).toBe("/projects/dermascan-ai.png");
    expect(defaultPortfolioContent.projects[1]?.title).toBe("Smart Study Planner");
  });

  it("includes all 21 unique certificates with non-empty issuers (including EC-Council)", () => {
    const certs = defaultPortfolioContent.certifications;
    expect(certs).toHaveLength(21);
    expect(certificatesJson).toHaveLength(21);
    const titles = new Set(certs.map((c) => c.title));
    expect(titles.size).toBe(21);
    for (const cert of certs) {
      expect(cert.issuer.trim().length).toBeGreaterThan(0);
      expect(cert.url.trim().length).toBeGreaterThan(0);
      expect(cert.image.trim().length).toBeGreaterThan(0);
    }
    const hackAgent = certs.find((c) => c.title.includes("Hack an AI Agent"));
    expect(hackAgent?.issuer).toBe("EC-Council");
  });

  it("rejects unsafe external URLs", () => {
    expect(isSafeExternalUrl("")).toBe(true);
    expect(isSafeExternalUrl("https://github.com/abhinivesh07-gif/DERMASCAN-")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("http://insecure.example.com")).toBe(false);
  });

  it("authorizes uploaded assets referenced anywhere in the live portfolio content", () => {
    const resumePdf = "certificate-files/abc/resume.pdf";
    const resumeImg = "certificate-files/abc/preview.png";
    const photo = "certificate-files/abc/photo.jpg";
    const projImg = "certificate-files/abc/project.webp";
    const certUrl = "certificate-files/abc/cert.pdf";
    const sample = {
      ...defaultPortfolioContent,
      profile: { ...defaultPortfolioContent.profile, resumeUrl: resumePdf, photo },
      resume: { ...defaultPortfolioContent.resume, pdfUrl: resumePdf, previewImage: resumeImg },
      projects: [{ ...defaultPortfolioContent.projects[0]!, image: projImg }],
      certifications: [{ ...defaultPortfolioContent.certifications[0]!, url: certUrl }],
    };

    expect(isPortfolioReferencedAsset(sample, resumePdf)).toBe(true);
    expect(isPortfolioReferencedAsset(sample, resumeImg)).toBe(true);
    expect(isPortfolioReferencedAsset(sample, photo)).toBe(true);
    expect(isPortfolioReferencedAsset(sample, projImg)).toBe(true);
    expect(isPortfolioReferencedAsset(sample, certUrl)).toBe(true);
    expect(isPortfolioReferencedAsset(sample, "certificate-files/other/unreferenced.pdf")).toBe(false);
    expect(isPortfolioReferencedAsset(sample, "")).toBe(false);
  });
});
