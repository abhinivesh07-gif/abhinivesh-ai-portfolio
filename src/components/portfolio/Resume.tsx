import { Download, ExternalLink, FileText, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal, Section, SectionHeading, SpotlightCard } from "./primitives";
import { OwnerEditButton } from "./OwnerControls";
import { usePortfolioContent } from "@/hooks/use-portfolio-content";
import { certificateResourceUrl } from "@/lib/certificates";

export function Resume() {
  const { data } = usePortfolioContent();
  const { profile, resume } = data;
  const pdfHref = resume.pdfUrl ? certificateResourceUrl(resume.pdfUrl) : "";
  const previewHref = resume.previewImage ? certificateResourceUrl(resume.previewImage) : "";

  return (
    <Section id="resume">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <SectionHeading
          index="08"
          eyebrow="Resume"
          title={
            <>
              My <span className="text-gradient">Resume</span>
            </>
          }
          description={resume.intro}
        />
        <OwnerEditButton tab="profile" label="Edit Resume" />
      </div>

      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <Reveal>
          <div className="flex flex-col items-start gap-6">
            <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
              <span className="grid size-10 place-items-center rounded-xl bg-gradient-brand-soft text-cyan">
                <FileText className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">{resume.fileName}</p>
                <p className="text-xs text-muted-foreground">PDF · Click preview to open full document</p>
              </div>
            </div>

            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              A snapshot of my journey as a {(profile.role.split("|")[0] ?? profile.role).trim()} — education, skills,
              projects, certifications and achievements, all in one place.
            </p>

            {pdfHref && (
              <Button asChild variant="hero" size="xl" className="group">
                <a href={pdfHref} download={resume.fileName}>
                  <Download className="transition-transform duration-300 group-hover:translate-y-0.5" />
                  Download My Resume (PDF)
                </a>
              </Button>
            )}
          </div>
        </Reveal>

        <Reveal delay={0.15}>
          <SpotlightCard className="p-3 sm:p-4">
            {previewHref ? (
              <a
                href={pdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group/preview relative block overflow-hidden rounded-xl border border-glass-border"
                aria-label="Open resume PDF in a new tab"
              >
                <img
                  src={previewHref}
                  alt={resume.previewAlt}
                  className="w-full transition-transform duration-700 group-hover/preview:scale-[1.02]"
                  loading="lazy"
                />
                <span className="absolute inset-0 grid place-items-center bg-background/60 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover/preview:opacity-100">
                  <span className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-foreground">
                    <ZoomIn className="size-4 text-cyan" /> Click to open full resume
                  </span>
                </span>
              </a>
            ) : pdfHref ? (
              <div className="relative overflow-hidden rounded-xl border border-glass-border bg-white">
                <iframe
                  src={`${pdfHref}#toolbar=0&navpanes=0&view=FitH`}
                  title={resume.previewAlt || resume.fileName}
                  className="aspect-[1/1.35] w-full bg-white"
                  loading="lazy"
                />
                <a
                  href={pdfHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-strong absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-glass-border px-3.5 py-2 text-xs font-medium text-foreground shadow-glow transition-colors hover:text-cyan"
                >
                  Open full PDF <ExternalLink className="size-3.5" />
                </a>
              </div>
            ) : (
              <div className="grid aspect-[1/1.2] w-full place-items-center rounded-xl border border-dashed border-glass-border text-sm text-muted-foreground">
                Resume preview coming soon
              </div>
            )}
          </SpotlightCard>
        </Reveal>
      </div>
    </Section>
  );
}
