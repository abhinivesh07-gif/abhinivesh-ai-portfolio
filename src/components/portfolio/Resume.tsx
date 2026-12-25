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

      <div className="grid min-w-0 items-center gap-6 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
        <Reveal className="min-w-0">
          <div className="flex min-w-0 flex-col items-start gap-4 sm:gap-5">
            <div className="glass flex w-full max-w-full min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-brand-soft text-cyan sm:size-10">
                <FileText className="size-4 sm:size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{resume.fileName}</p>
                <p className="truncate text-xs text-muted-foreground">PDF · Tap preview to open</p>
              </div>
            </div>

            <p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              A snapshot of my journey as a {(profile.role.split("|")[0] ?? profile.role).trim()} — education, skills,
              projects, certifications and achievements, all in one place.
            </p>

            {pdfHref && (
              <Button asChild variant="hero" size="lg" className="group w-full sm:w-auto sm:h-12 sm:px-7">
                <a href={pdfHref} download={resume.fileName}>
                  <Download className="transition-transform duration-300 group-hover:translate-y-0.5" />
                  Download My Resume (PDF)
                </a>
              </Button>
            )}
          </div>
        </Reveal>

        <Reveal delay={0.15} className="min-w-0">
          <SpotlightCard className="mx-auto w-full max-w-md p-2.5 sm:p-4 lg:max-w-none">
            {previewHref ? (
              <a
                href={pdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group/preview relative block overflow-hidden rounded-xl border border-glass-border bg-surface"
                aria-label="Open resume PDF in a new tab"
              >
                <img
                  src={previewHref}
                  alt={resume.previewAlt}
                  className="max-h-[360px] w-full object-contain transition-transform duration-700 group-hover/preview:scale-[1.02] sm:max-h-[480px] lg:max-h-[600px]"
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
                  className="h-[360px] w-full bg-white sm:h-[480px] lg:h-[580px]"
                  loading="lazy"
                />
                <a
                  href={pdfHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-strong absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full border border-glass-border px-3 py-1.5 text-xs font-medium text-foreground shadow-glow transition-colors hover:text-cyan sm:bottom-3 sm:right-3 sm:px-3.5 sm:py-2"
                >
                  Open full PDF <ExternalLink className="size-3.5" />
                </a>
              </div>
            ) : (
              <div className="grid h-[260px] w-full place-items-center rounded-xl border border-dashed border-glass-border text-sm text-muted-foreground sm:h-[360px]">
                Resume preview coming soon
              </div>
            )}
          </SpotlightCard>
        </Reveal>
      </div>
    </Section>
  );
}
