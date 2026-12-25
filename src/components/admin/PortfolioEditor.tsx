import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  BadgeCheck,
  Briefcase,
  Code2,
  ExternalLink,
  FolderGit2,
  Github,
  GraduationCap,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldX,
  Trash2,
  Upload,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/portfolio/BrandLogo";
import type { EditorTab } from "@/components/portfolio/OwnerControls";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PORTFOLIO_CONTENT_QUERY_KEY, usePortfolioContent } from "@/hooks/use-portfolio-content";
import { supabase } from "@/integrations/supabase/client";
import type { GitHubSyncResult } from "@/lib/certificate-github.server";
import { CERTIFICATE_BUCKET, certificateResourceUrl, moveItem } from "@/lib/certificates";
import {
  ACHIEVEMENT_ICONS,
  EXPERIENCE_ICONS,
  HIGHLIGHT_ICONS,
  SKILL_GROUP_ICONS,
  SKILL_ICONS,
  portfolioContentSchema,
  slugifyId,
  type PortfolioAchievement,
  type PortfolioCertificate,
  type PortfolioContent,
  type PortfolioEducation,
  type PortfolioExperience,
  type PortfolioProject,
  type PortfolioSkillGroup,
} from "@/lib/portfolio-content";
import { getOwnerAccessState, savePortfolioContent } from "@/lib/portfolio.functions";
import { cn } from "@/lib/utils";

const TABS: { id: EditorTab; label: string; icon: typeof FolderGit2 }[] = [
  { id: "projects", label: "Projects", icon: FolderGit2 },
  { id: "certificates", label: "Certificates", icon: BadgeCheck },
  { id: "skills", label: "Skills", icon: Code2 },
  { id: "experience", label: "Experience", icon: Briefcase },
  { id: "achievements", label: "Achievements", icon: Award },
  { id: "education", label: "Education", icon: GraduationCap },
  { id: "profile", label: "Profile & Links", icon: UserCircle2 },
];

export function PortfolioEditor({ initialTab = "projects" }: { initialTab?: EditorTab }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const checkAccess = useServerFn(getOwnerAccessState);
  const saveAll = useServerFn(savePortfolioContent);

  const access = useQuery({ queryKey: ["owner-admin-access"], queryFn: checkAccess });
  const contentQuery = usePortfolioContent();

  const [tab, setTab] = useState<EditorTab>(initialTab);
  const [draft, setDraft] = useState<PortfolioContent>(contentQuery.data);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [github, setGithub] = useState<GitHubSyncResult | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!dirty) {
      setDraft(contentQuery.data);
    }
  }, [contentQuery.data, dirty]);

  async function uploadAsset(file: File, kind: "image" | "document"): Promise<string> {
    const rawExt = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";
    const mimeMap: Record<string, string> = {
      pdf: "application/pdf",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
    };

    let contentType = file.type;
    if (kind === "document") {
      if (contentType === "application/pdf" || contentType === "application/x-pdf" || rawExt === "pdf") {
        contentType = "application/pdf";
      } else {
        throw new Error("Please select a valid PDF file.");
      }
    } else {
      const allowedImages = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedImages.includes(contentType)) {
        const inferred = mimeMap[rawExt];
        if (inferred && allowedImages.includes(inferred)) {
          contentType = inferred;
        } else {
          throw new Error("Please select a JPG, PNG, or WebP image.");
        }
      }
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error("Files must be 10 MB or smaller.");
    }

    const ext = kind === "document" ? "pdf" : rawExt || (contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg");
    const path = `${crypto.randomUUID()}/${kind}.${ext}`;
    setBusy("upload");
    try {
      const { error } = await supabase.storage.from(CERTIFICATE_BUCKET).upload(path, file, { contentType });
      if (error) throw new Error(error.message);
      return `${CERTIFICATE_BUCKET}/${path}`;
    } finally {
      setBusy("");
    }
  }

  async function persist(nextContent: PortfolioContent, message?: string) {
    const parsed = portfolioContentSchema.safeParse(nextContent);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(issue ? `${issue.path.join(".")}: ${issue.message}` : "Please check all fields.");
    }
    setBusy("save");
    setGithub(null);
    try {
      const result = await saveAll({ data: parsed.data });
      setDraft(result.content);
      setDirty(false);
      queryClient.setQueryData(PORTFOLIO_CONTENT_QUERY_KEY, result.content);
      setGithub(result.github);
      if (result.github.ok) {
        toast.success(message ?? result.github.message);
      } else {
        toast.warning("Saved live, but GitHub sync needs attention.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save portfolio changes.");
      throw error;
    } finally {
      setBusy("");
    }
  }

  function updateDraft(updater: (current: PortfolioContent) => PortfolioContent) {
    setDraft((prev) => updater(prev));
    setDirty(true);
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: { redirect: "/admin" }, replace: true });
  }

  if (access.isPending) {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-muted-foreground">
        <Loader2 className="size-7 animate-spin text-cyan" />
        <span className="sr-only">Checking owner access</span>
      </main>
    );
  }

  if (access.error || !access.data?.isAdmin) {
    return (
      <main className="grid min-h-screen w-full max-w-full place-items-center overflow-x-clip bg-background px-4">
        <section className="glass w-full min-w-0 max-w-md rounded-3xl p-6 text-center sm:p-8">
          <ShieldX className="mx-auto size-10 text-destructive" />
          <h1 className="mt-5 font-display text-2xl font-semibold">Owner access required</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            This account is signed in, but it is not authorized. Only the portfolio owner's email is permitted to edit this portfolio.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => void signOut()}>Switch account</Button>
            <Button asChild><Link to="/">View portfolio</Link></Button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-background pb-24">
      <header className="sticky top-0 z-40 w-full border-b border-glass-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:gap-4 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <BrandLogo className="size-8 shrink-0 sm:size-9" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-foreground sm:text-base">Portfolio Owner Studio</p>
              <p className="truncate text-xs text-muted-foreground">Visible only to you · synced to GitHub</p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {dirty && (
              <span className="rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 font-mono text-[0.68rem] text-cyan">
                Unsaved changes
              </span>
            )}
            <Button
              variant="hero"
              size="sm"
              disabled={Boolean(busy)}
              onClick={() => void persist(draft).catch(() => {})}
            >
              {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />}
              Save All Changes
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/"><ArrowLeft /> View Site</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="eyebrow">Owner Workspace</p>
            <h1 className="mt-2 font-display text-2xl font-semibold sm:text-4xl">Edit your portfolio</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Add, edit, reorder, or remove anything across every section. Public visitors never see these controls.
            </p>
          </div>
          <a
            href="https://github.com/abhinivesh07-gif/abhinivesh-ai-portfolio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-cyan"
          >
            <Github className="size-4" /> GitHub Repo <ExternalLink className="size-3.5" />
          </a>
        </div>

        {github && !github.ok && (
          <div role="alert" className="mt-6 flex flex-col gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>{github.message}</span>
            <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void persist(draft).catch(() => {})}>
              <RefreshCw /> Retry sync
            </Button>
          </div>
        )}
        {github?.ok && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-cyan/30 bg-cyan/5 p-4 text-sm text-foreground">
            <BadgeCheck className="size-5 text-cyan" />
            {github.message}
            {github.commitUrl && (
              <a href={github.commitUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan hover:underline">
                View commit <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        )}

        <nav aria-label="Editor sections" className="mt-6 flex w-full max-w-full gap-2 overflow-x-auto pb-2 sm:mt-8">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-all sm:px-4 sm:text-sm",
                  active
                    ? "border-cyan/50 bg-cyan/15 text-foreground shadow-glow"
                    : "border-glass-border bg-surface/40 text-muted-foreground hover:border-cyan/30 hover:text-foreground",
                )}
              >
                <Icon className="size-4 text-cyan" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-8">
          {tab === "projects" && (
            <ProjectsTab
              items={draft.projects}
              busy={busy}
              uploadAsset={uploadAsset}
              onSaveItems={async (next) => {
                const updated = { ...draft, projects: next };
                setDraft(updated);
                await persist(updated, "Projects updated and synced.");
              }}
              onChange={(next) => updateDraft((c) => ({ ...c, projects: next }))}
            />
          )}
          {tab === "certificates" && (
            <CertificatesTab
              items={draft.certifications}
              busy={busy}
              uploadAsset={uploadAsset}
              onSaveItems={async (next) => {
                const updated = {
                  ...draft,
                  certifications: next.map((c, idx) => ({ ...c, position: idx * 10 })),
                };
                setDraft(updated);
                await persist(updated, "Certificates updated and synced.");
              }}
              onChange={(next) =>
                updateDraft((c) => ({
                  ...c,
                  certifications: next.map((cert, idx) => ({ ...cert, position: idx * 10 })),
                }))
              }
            />
          )}
          {tab === "skills" && (
            <SkillsTab
              items={draft.skillGroups}
              onChange={(next) => updateDraft((c) => ({ ...c, skillGroups: next }))}
              onSave={() => void persist(draft, "Skills updated and synced.").catch(() => {})}
              busy={busy}
            />
          )}
          {tab === "experience" && (
            <ExperienceTab
              items={draft.experience}
              onChange={(next) => updateDraft((c) => ({ ...c, experience: next }))}
              onSave={() => void persist(draft, "Experience updated and synced.").catch(() => {})}
              busy={busy}
            />
          )}
          {tab === "achievements" && (
            <AchievementsTab
              items={draft.achievements}
              onChange={(next) => updateDraft((c) => ({ ...c, achievements: next }))}
              onSave={() => void persist(draft, "Achievements updated and synced.").catch(() => {})}
              busy={busy}
            />
          )}
          {tab === "education" && (
            <EducationTab
              items={draft.education}
              onChange={(next) => updateDraft((c) => ({ ...c, education: next }))}
              onSave={() => void persist(draft, "Education updated and synced.").catch(() => {})}
              busy={busy}
            />
          )}
          {tab === "profile" && (
            <ProfileTab
              draft={draft}
              busy={busy}
              uploadAsset={uploadAsset}
              onChange={updateDraft}
              onSave={() => void persist(draft, "Profile & links updated and synced.").catch(() => {})}
              onSaveContent={async (next, message) => {
                setDraft(next);
                await persist(next, message);
              }}
            />
          )}
        </div>
      </div>
    </main>
  );
}

/* ---------- Shared helpers ---------- */

const inputCls = "h-10 w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm";
const selectCls =
  "h-10 w-full min-w-0 rounded-xl border border-glass-border bg-surface/60 px-3 text-base text-foreground outline-none focus:border-cyan/60 sm:text-sm";

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function FileField({
  label,
  id,
  accept,
  file,
  uploading = false,
  disabled = false,
  onChange,
}: {
  label: string;
  id: string;
  accept: string;
  file: File | null;
  uploading?: boolean;
  disabled?: boolean;
  onChange: (file: File | null) => void;
}) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</Label>
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-glass-border bg-surface/40 px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-cyan/50 hover:text-foreground",
          (uploading || disabled) && "cursor-not-allowed opacity-60",
        )}
      >
        {uploading ? (
          <Loader2 className="size-4 shrink-0 animate-spin text-cyan" />
        ) : (
          <Upload className="size-4 shrink-0 text-cyan" />
        )}
        <span className="truncate">
          {uploading ? "Uploading…" : file?.name ?? "Upload file (up to 10 MB)"}
        </span>
      </label>
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={uploading || disabled}
        className="sr-only"
        onChange={(e) => {
          onChange(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function DeleteButton({ title, onConfirm, disabled }: { title: string; onConfirm: () => void; disabled?: boolean }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" disabled={disabled} aria-label={`Delete ${title}`}>
          <Trash2 className="text-destructive" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="border-glass-border">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes it from your portfolio once saved. You can add it back anytime.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            <Trash2 /> Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ---------- Projects Tab ---------- */

const emptyProject: PortfolioProject = {
  id: "",
  title: "",
  category: "",
  subtitle: "",
  description: "",
  tech: [],
  image: "",
  imageAlt: "",
  github: "",
  demo: "",
  githubLabel: "View on GitHub",
  demoLabel: "Open Live App",
  apk: "",
};

function ProjectsTab({
  items,
  busy,
  uploadAsset,
  onSaveItems,
  onChange,
}: {
  items: PortfolioProject[];
  busy: string;
  uploadAsset: (file: File, kind: "image" | "document") => Promise<string>;
  onSaveItems: (next: PortfolioProject[]) => Promise<void>;
  onChange: (next: PortfolioProject[]) => void;
}) {
  const [form, setForm] = useState<PortfolioProject>(emptyProject);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [techText, setTechText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  function reset() {
    setForm(emptyProject);
    setEditingIndex(null);
    setTechText("");
    setImageFile(null);
  }

  function startEdit(item: PortfolioProject, index: number) {
    setForm({ ...item });
    setEditingIndex(index);
    setTechText(item.tech.join(", "));
    setImageFile(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const image = imageFile ? await uploadAsset(imageFile, "image") : form.image;
      const entry: PortfolioProject = {
        ...form,
        id: form.id || slugifyId(form.title),
        tech: techText.split(",").map((s) => s.trim()).filter(Boolean),
        image,
      };
      const next =
        editingIndex === null
          ? [entry, ...items]
          : items.map((item, idx) => (idx === editingIndex ? entry : item));
      await onSaveItems(next);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save project.");
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <form onSubmit={submit} className="glass border-gradient grid gap-4 rounded-3xl p-5 sm:p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-xl font-semibold">
          {editingIndex !== null ? "Edit project" : "Add a project"}
        </h2>
        <Field label="Project title *" htmlFor="proj-title">
          <Input id="proj-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="proj-cat">
            <Input id="proj-cat" placeholder="Healthcare AI" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Demo button label" htmlFor="proj-demo-label">
            <Input id="proj-demo-label" placeholder="Open Live App" value={form.demoLabel ?? ""} onChange={(e) => setForm({ ...form, demoLabel: e.target.value })} className={inputCls} />
          </Field>
        </div>
        <Field label="Subtitle" htmlFor="proj-sub">
          <Input id="proj-sub" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Description" htmlFor="proj-desc">
          <Textarea id="proj-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm" />
        </Field>
        <Field label="Technologies (comma separated)" htmlFor="proj-tech">
          <Input id="proj-tech" placeholder="React, PyTorch, FastAPI" value={techText} onChange={(e) => setTechText(e.target.value)} className={inputCls} />
        </Field>
        <Field label="GitHub repository URL" htmlFor="proj-gh">
          <Input id="proj-gh" type="url" placeholder="https://github.com/..." value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Live app URL" htmlFor="proj-demo">
          <Input id="proj-demo" type="url" placeholder="https://..." value={form.demo} onChange={(e) => setForm({ ...form, demo: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Optional Android APK URL" htmlFor="proj-apk">
          <Input id="proj-apk" type="url" placeholder="https://..." value={form.apk} onChange={(e) => setForm({ ...form, apk: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Cover image URL or /projects/..." htmlFor="proj-img">
          <Input id="proj-img" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} className={inputCls} />
        </Field>
        <FileField label="Or upload cover image" id="proj-img-file" accept="image/jpeg,image/png,image/webp" file={imageFile} onChange={setImageFile} />
        <Field label="Image alt text" htmlFor="proj-alt">
          <Input id="proj-alt" value={form.imageAlt} onChange={(e) => setForm({ ...form, imageAlt: e.target.value })} className={inputCls} />
        </Field>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" variant="hero" disabled={Boolean(busy)}>
            {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />}
            {editingIndex !== null ? "Save Project" : "Add Project"}
          </Button>
          {editingIndex !== null && (
            <Button type="button" variant="ghost" onClick={reset}>Cancel</Button>
          )}
        </div>
      </form>

      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Projects ({items.length})</h2>
          <Button variant="outline" size="sm" onClick={reset}><Plus /> New</Button>
        </div>
        {items.map((item, idx) => (
          <article key={`${item.id}-${idx}`} className="glass flex gap-4 rounded-2xl p-4">
            {item.image && (
              <img src={certificateResourceUrl(item.image)} alt="" className="hidden h-20 w-28 shrink-0 rounded-xl border border-glass-border object-cover object-top sm:block" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[0.68rem] uppercase tracking-wider text-cyan">{item.category || "Project"}</p>
              <h3 className="font-semibold text-foreground">{item.title}</h3>
              <p className="mt-1 truncate text-xs text-muted-foreground">{item.demo || item.github || "No links yet"}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button variant="outline" size="sm" onClick={() => startEdit(item, idx)}><Pencil /> Edit</Button>
                <Button variant="ghost" size="icon" disabled={idx === 0} aria-label="Move up" onClick={() => onChange(moveItem(items, idx, idx - 1))}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" disabled={idx === items.length - 1} aria-label="Move down" onClick={() => onChange(moveItem(items, idx, idx + 1))}><ArrowDown /></Button>
                <DeleteButton
                  title={item.title}
                  disabled={Boolean(busy)}
                  onConfirm={() => void onSaveItems(items.filter((_, i) => i !== idx)).catch(() => {})}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- Certificates Tab ---------- */

const emptyCert: PortfolioCertificate = {
  id: "",
  title: "",
  issuer: "",
  topics: [],
  date: "",
  image: "",
  url: "",
  position: 0,
};

function CertificatesTab({
  items,
  busy,
  uploadAsset,
  onSaveItems,
  onChange,
}: {
  items: PortfolioCertificate[];
  busy: string;
  uploadAsset: (file: File, kind: "image" | "document") => Promise<string>;
  onSaveItems: (next: PortfolioCertificate[]) => Promise<void>;
  onChange: (next: PortfolioCertificate[]) => void;
}) {
  const [form, setForm] = useState<PortfolioCertificate>(emptyCert);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [topicsText, setTopicsText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  function reset() {
    setForm(emptyCert);
    setEditingIndex(null);
    setTopicsText("");
    setImageFile(null);
    setPdfFile(null);
  }

  function startEdit(item: PortfolioCertificate, index: number) {
    setForm({ ...item });
    setEditingIndex(index);
    setTopicsText(item.topics.join(", "));
    setImageFile(null);
    setPdfFile(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const image = imageFile ? await uploadAsset(imageFile, "image") : form.image;
      const url = pdfFile ? await uploadAsset(pdfFile, "document") : form.url;
      const entry: PortfolioCertificate = {
        ...form,
        id: form.id || slugifyId(form.title),
        topics: topicsText.split(",").map((s) => s.trim()).filter(Boolean),
        image,
        url,
        position: editingIndex !== null ? editingIndex * 10 : 0,
      };
      const next =
        editingIndex === null
          ? [entry, ...items]
          : items.map((item, idx) => (idx === editingIndex ? entry : item));
      await onSaveItems(next);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save certificate.");
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <form onSubmit={submit} className="glass border-gradient grid gap-4 rounded-3xl p-5 sm:p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-xl font-semibold">
          {editingIndex !== null ? "Edit certificate" : "Add a certificate"}
        </h2>
        <Field label="Certificate title *" htmlFor="cert-title">
          <Input id="cert-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Issuer" htmlFor="cert-issuer">
            <Input id="cert-issuer" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Completion date" htmlFor="cert-date">
            <Input id="cert-date" placeholder="Dec 2026" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
          </Field>
        </div>
        <Field label="Topics (comma separated)" htmlFor="cert-topics">
          <Input id="cert-topics" placeholder="AI & ML, Cloud Computing" value={topicsText} onChange={(e) => setTopicsText(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Certificate PDF link" htmlFor="cert-url">
          <Input id="cert-url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className={inputCls} />
        </Field>
        <FileField label="Or upload certificate PDF" id="cert-pdf-file" accept="application/pdf" file={pdfFile} onChange={setPdfFile} />
        <Field label="Preview image link" htmlFor="cert-image">
          <Input id="cert-image" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} className={inputCls} />
        </Field>
        <FileField label="Or upload preview image" id="cert-image-file" accept="image/jpeg,image/png,image/webp" file={imageFile} onChange={setImageFile} />
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" variant="hero" disabled={Boolean(busy)}>
            {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />}
            {editingIndex !== null ? "Save Certificate" : "Add Certificate"}
          </Button>
          {editingIndex !== null && <Button type="button" variant="ghost" onClick={reset}>Cancel</Button>}
        </div>
      </form>

      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Certificates ({items.length})</h2>
          <Button variant="outline" size="sm" onClick={reset}><Plus /> New</Button>
        </div>
        {items.map((item, idx) => (
          <article key={`${item.id}-${idx}`} className="glass flex gap-4 rounded-2xl p-4">
            {item.image ? (
              <img src={certificateResourceUrl(item.image)} alt="" className="hidden size-20 shrink-0 rounded-xl border border-glass-border object-cover sm:block" />
            ) : (
              <div className="hidden size-20 shrink-0 place-items-center rounded-xl border border-dashed border-glass-border text-cyan sm:grid">
                <BadgeCheck />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-medium leading-snug text-foreground">{item.title}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{[item.issuer, item.date].filter(Boolean).join(" · ") || "No issuer or date"}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button variant="outline" size="sm" onClick={() => startEdit(item, idx)}><Pencil /> Edit</Button>
                <Button variant="ghost" size="icon" disabled={idx === 0} aria-label="Move up" onClick={() => onChange(moveItem(items, idx, idx - 1))}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" disabled={idx === items.length - 1} aria-label="Move down" onClick={() => onChange(moveItem(items, idx, idx + 1))}><ArrowDown /></Button>
                <DeleteButton
                  title={item.title}
                  disabled={Boolean(busy)}
                  onConfirm={() => void onSaveItems(items.filter((_, i) => i !== idx)).catch(() => {})}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- Skills Tab ---------- */

function SkillsTab({
  items,
  onChange,
  onSave,
  busy,
}: {
  items: PortfolioSkillGroup[];
  onChange: (next: PortfolioSkillGroup[]) => void;
  onSave: () => void;
  busy: string;
}) {
  function updateGroup(idx: number, patch: Partial<PortfolioSkillGroup>) {
    onChange(items.map((g, i) => (i === idx ? { ...g, ...patch } : g)));
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Skill groups ({items.length})</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange([...items, { title: "New Group", icon: "code", blurb: "", skills: [] }])}
          >
            <Plus /> Add Group
          </Button>
          <Button variant="hero" size="sm" disabled={Boolean(busy)} onClick={onSave}>
            <Save /> Save Skills
          </Button>
        </div>
      </div>
      {items.map((group, gIdx) => (
        <section key={gIdx} className="glass rounded-2xl p-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_160px_1fr_auto] sm:items-end">
            <Field label="Group title" htmlFor={`sg-title-${gIdx}`}>
              <Input id={`sg-title-${gIdx}`} value={group.title} onChange={(e) => updateGroup(gIdx, { title: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Icon" htmlFor={`sg-icon-${gIdx}`}>
              <select
                id={`sg-icon-${gIdx}`}
                value={group.icon}
                onChange={(e) => updateGroup(gIdx, { icon: e.target.value as PortfolioSkillGroup["icon"] })}
                className={selectCls}
              >
                {SKILL_GROUP_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
              </select>
            </Field>
            <Field label="Blurb" htmlFor={`sg-blurb-${gIdx}`}>
              <Input id={`sg-blurb-${gIdx}`} value={group.blurb} onChange={(e) => updateGroup(gIdx, { blurb: e.target.value })} className={inputCls} />
            </Field>
            <DeleteButton title={group.title} onConfirm={() => onChange(items.filter((_, i) => i !== gIdx))} />
          </div>

          <div className="mt-4 grid gap-2.5">
            {group.skills.map((skill, sIdx) => (
              <div key={sIdx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px_auto]">
                <Input
                  value={skill.name}
                  placeholder="Skill name"
                  onChange={(e) => {
                    const nextSkills = group.skills.map((s, i) => (i === sIdx ? { ...s, name: e.target.value } : s));
                    updateGroup(gIdx, { skills: nextSkills });
                  }}
                  className={inputCls}
                />
                <select
                  value={skill.icon}
                  onChange={(e) => {
                    const nextSkills = group.skills.map((s, i) =>
                      i === sIdx ? { ...s, icon: e.target.value as PortfolioSkillGroup["skills"][number]["icon"] } : s,
                    );
                    updateGroup(gIdx, { skills: nextSkills });
                  }}
                  className={selectCls}
                >
                  {SKILL_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
                </select>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove skill"
                  onClick={() => updateGroup(gIdx, { skills: group.skills.filter((_, i) => i !== sIdx) })}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="w-fit text-cyan"
              onClick={() => updateGroup(gIdx, { skills: [...group.skills, { name: "New Skill", icon: "python" }] })}
            >
              <Plus /> Add skill to {group.title}
            </Button>
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------- Experience Tab ---------- */

function ExperienceTab({
  items,
  onChange,
  onSave,
  busy,
}: {
  items: PortfolioExperience[];
  onChange: (next: PortfolioExperience[]) => void;
  onSave: () => void;
  busy: string;
}) {
  function patch(idx: number, update: Partial<PortfolioExperience>) {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...update } : item)));
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Experience & Hackathons ({items.length})</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onChange([...items, { title: "New Experience", kind: "Hackathon", icon: "rocket", description: "", date: "", result: "" }])
            }
          >
            <Plus /> Add Item
          </Button>
          <Button variant="hero" size="sm" disabled={Boolean(busy)} onClick={onSave}><Save /> Save Experience</Button>
        </div>
      </div>
      {items.map((item, idx) => (
        <section key={idx} className="glass grid gap-4 rounded-2xl p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_160px_140px_auto] sm:items-end">
            <Field label="Title" htmlFor={`exp-title-${idx}`}>
              <Input id={`exp-title-${idx}`} value={item.title} onChange={(e) => patch(idx, { title: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Kind" htmlFor={`exp-kind-${idx}`}>
              <Input id={`exp-kind-${idx}`} value={item.kind} onChange={(e) => patch(idx, { kind: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Icon" htmlFor={`exp-icon-${idx}`}>
              <select id={`exp-icon-${idx}`} value={item.icon} onChange={(e) => patch(idx, { icon: e.target.value as PortfolioExperience["icon"] })} className={selectCls}>
                {EXPERIENCE_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
              </select>
            </Field>
            <DeleteButton title={item.title} onConfirm={() => onChange(items.filter((_, i) => i !== idx))} />
          </div>
          <Field label="Description" htmlFor={`exp-desc-${idx}`}>
            <Textarea id={`exp-desc-${idx}`} rows={2} value={item.description} onChange={(e) => patch(idx, { description: e.target.value })} className="w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date (optional)" htmlFor={`exp-date-${idx}`}>
              <Input id={`exp-date-${idx}`} placeholder="Dec 2026" value={item.date} onChange={(e) => patch(idx, { date: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Result / Award (optional)" htmlFor={`exp-res-${idx}`}>
              <Input id={`exp-res-${idx}`} placeholder="Finalist" value={item.result} onChange={(e) => patch(idx, { result: e.target.value })} className={inputCls} />
            </Field>
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------- Achievements Tab ---------- */

function AchievementsTab({
  items,
  onChange,
  onSave,
  busy,
}: {
  items: PortfolioAchievement[];
  onChange: (next: PortfolioAchievement[]) => void;
  onSave: () => void;
  busy: string;
}) {
  function patch(idx: number, update: Partial<PortfolioAchievement>) {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...update } : item)));
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Achievements ({items.length})</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange([...items, { title: "New Achievement", category: "Awards", icon: "trophy" }])}
          >
            <Plus /> Add Achievement
          </Button>
          <Button variant="hero" size="sm" disabled={Boolean(busy)} onClick={onSave}><Save /> Save Achievements</Button>
        </div>
      </div>
      {items.map((item, idx) => (
        <section key={idx} className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-[1fr_180px_140px_auto] sm:items-end">
          <Field label="Title" htmlFor={`ach-title-${idx}`}>
            <Input id={`ach-title-${idx}`} value={item.title} onChange={(e) => patch(idx, { title: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Category" htmlFor={`ach-cat-${idx}`}>
            <Input id={`ach-cat-${idx}`} value={item.category} onChange={(e) => patch(idx, { category: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Icon" htmlFor={`ach-icon-${idx}`}>
            <select id={`ach-icon-${idx}`} value={item.icon} onChange={(e) => patch(idx, { icon: e.target.value as PortfolioAchievement["icon"] })} className={selectCls}>
              {ACHIEVEMENT_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
            </select>
          </Field>
          <DeleteButton title={item.title} onConfirm={() => onChange(items.filter((_, i) => i !== idx))} />
        </section>
      ))}
    </div>
  );
}

/* ---------- Education Tab ---------- */

function EducationTab({
  items,
  onChange,
  onSave,
  busy,
}: {
  items: PortfolioEducation[];
  onChange: (next: PortfolioEducation[]) => void;
  onSave: () => void;
  busy: string;
}) {
  function patch(idx: number, update: Partial<PortfolioEducation>) {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...update } : item)));
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Education ({items.length})</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onChange([...items, { status: "Current", degree: "Degree", institution: "Institution", place: "", period: "", note: "" }])
            }
          >
            <Plus /> Add Entry
          </Button>
          <Button variant="hero" size="sm" disabled={Boolean(busy)} onClick={onSave}><Save /> Save Education</Button>
        </div>
      </div>
      {items.map((item, idx) => (
        <section key={idx} className="glass grid gap-3 rounded-2xl p-5">
          <div className="grid gap-3 sm:grid-cols-[140px_1fr_auto] sm:items-end">
            <Field label="Status" htmlFor={`ed-status-${idx}`}>
              <Input id={`ed-status-${idx}`} value={item.status} onChange={(e) => patch(idx, { status: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Degree / Program" htmlFor={`ed-deg-${idx}`}>
              <Input id={`ed-deg-${idx}`} value={item.degree} onChange={(e) => patch(idx, { degree: e.target.value })} className={inputCls} />
            </Field>
            <DeleteButton title={item.institution} onConfirm={() => onChange(items.filter((_, i) => i !== idx))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Institution" htmlFor={`ed-inst-${idx}`}>
              <Input id={`ed-inst-${idx}`} value={item.institution} onChange={(e) => patch(idx, { institution: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Location" htmlFor={`ed-place-${idx}`}>
              <Input id={`ed-place-${idx}`} value={item.place} onChange={(e) => patch(idx, { place: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Period (optional)" htmlFor={`ed-period-${idx}`}>
              <Input id={`ed-period-${idx}`} placeholder="2026 – 2030" value={item.period} onChange={(e) => patch(idx, { period: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Note (optional)" htmlFor={`ed-note-${idx}`}>
              <Input id={`ed-note-${idx}`} value={item.note} onChange={(e) => patch(idx, { note: e.target.value })} className={inputCls} />
            </Field>
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------- Profile, About & Socials Tab ---------- */

function ProfileTab({
  draft,
  busy,
  uploadAsset,
  onChange,
  onSave,
  onSaveContent,
}: {
  draft: PortfolioContent;
  busy: string;
  uploadAsset: (file: File, kind: "image" | "document") => Promise<string>;
  onChange: (updater: (current: PortfolioContent) => PortfolioContent) => void;
  onSave: () => void;
  onSaveContent: (next: PortfolioContent, message?: string) => Promise<void>;
}) {
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumePreviewFile, setResumePreviewFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploadingTarget, setUploadingTarget] = useState<"resume" | "resumePreview" | "photo" | "">("");

  async function applyFile(file: File | null, target: "resume" | "resumePreview" | "photo") {
    if (!file) return;
    setUploadingTarget(target);
    try {
      const path = await uploadAsset(file, target === "resume" ? "document" : "image");
      if (target === "resume") {
        const nextFileName = file.name.trim() || "Abhinivesh_Purushothaman_Resume.pdf";
        const updated: PortfolioContent = {
          ...draft,
          profile: { ...draft.profile, resumeUrl: path },
          resume: {
            ...draft.resume,
            pdfUrl: path,
            fileName: nextFileName,
            previewImage: "",
          },
        };
        setResumeFile(file);
        await onSaveContent(updated, "New resume uploaded and published!");
      } else if (target === "resumePreview") {
        onChange((c) => ({
          ...c,
          resume: { ...c.resume, previewImage: path },
        }));
        setResumePreviewFile(file);
        toast.success("Resume preview uploaded. Click Save Profile to publish.");
      } else {
        onChange((c) => ({ ...c, profile: { ...c.profile, photo: path } }));
        setPhotoFile(file);
        toast.success("Photo uploaded. Click Save Profile to publish.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingTarget("");
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Profile, About & Socials</h2>
        <Button variant="hero" size="sm" disabled={Boolean(busy) || Boolean(uploadingTarget)} onClick={onSave}>
          {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} Save Profile
        </Button>
      </div>

      <section className="glass grid gap-4 rounded-2xl p-6">
        <h3 className="font-display text-lg font-semibold">Identity & Hero</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full Name" htmlFor="p-name">
            <Input id="p-name" value={draft.profile.name} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, name: e.target.value } }))} className={inputCls} />
          </Field>
          <Field label="First Name" htmlFor="p-first">
            <Input id="p-first" value={draft.profile.firstName} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, firstName: e.target.value } }))} className={inputCls} />
          </Field>
          <Field label="Role Summary" htmlFor="p-role">
            <Input id="p-role" value={draft.profile.role} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, role: e.target.value } }))} className={inputCls} />
          </Field>
          <Field label="Hero Role Tags (comma separated)" htmlFor="p-hroles">
            <Input
              id="p-hroles"
              value={draft.profile.heroRoles.join(", ")}
              onChange={(e) =>
                onChange((c) => ({
                  ...c,
                  profile: {
                    ...c.profile,
                    heroRoles: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  },
                }))
              }
              className={inputCls}
            />
          </Field>
          <Field label="Location" htmlFor="p-loc">
            <Input id="p-loc" value={draft.profile.location} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, location: e.target.value } }))} className={inputCls} />
          </Field>
          <Field label="College" htmlFor="p-col">
            <Input id="p-col" value={draft.profile.college} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, college: e.target.value } }))} className={inputCls} />
          </Field>
        </div>
        <Field label="Headline" htmlFor="p-head">
          <Input id="p-head" value={draft.profile.headline} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, headline: e.target.value } }))} className={inputCls} />
        </Field>
        <Field label="Tagline Quote" htmlFor="p-tag">
          <Input id="p-tag" value={draft.profile.tagline} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, tagline: e.target.value } }))} className={inputCls} />
        </Field>
        <Field label="Hero Description" htmlFor="p-desc">
          <Textarea id="p-desc" rows={2} value={draft.profile.heroDescription} onChange={(e) => onChange((c) => ({ ...c, profile: { ...c.profile, heroDescription: e.target.value } }))} className="w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm" />
        </Field>
        <FileField
          label="Upload Profile Photo (optional)"
          id="p-photo"
          accept="image/jpeg,image/png,image/webp"
          file={photoFile}
          uploading={uploadingTarget === "photo"}
          disabled={Boolean(busy)}
          onChange={(f) => void applyFile(f, "photo")}
        />
      </section>

      <section className="glass grid w-full min-w-0 gap-4 rounded-2xl p-4 sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold">Resume PDF & Preview</h3>
          <span className="max-w-full truncate font-mono text-xs text-cyan">Active: {draft.resume.fileName}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Uploading a new Resume PDF automatically saves and updates the live Resume section (and clears the old preview image so your new PDF displays immediately).
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <FileField
            label="Upload New Resume PDF (auto-saves)"
            id="p-resume"
            accept="application/pdf,.pdf"
            file={resumeFile}
            uploading={uploadingTarget === "resume"}
            disabled={Boolean(busy)}
            onChange={(f) => void applyFile(f, "resume")}
          />
          <FileField
            label="Upload Resume Preview Image (optional)"
            id="p-resume-preview"
            accept="image/jpeg,image/png,image/webp"
            file={resumePreviewFile}
            uploading={uploadingTarget === "resumePreview"}
            disabled={Boolean(busy)}
            onChange={(f) => void applyFile(f, "resumePreview")}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Resume File Name" htmlFor="r-filename">
            <Input
              id="r-filename"
              value={draft.resume.fileName}
              onChange={(e) => onChange((c) => ({ ...c, resume: { ...c.resume, fileName: e.target.value } }))}
              className={inputCls}
            />
          </Field>
          <Field label="Resume PDF Link" htmlFor="r-pdfurl">
            <Input
              id="r-pdfurl"
              value={draft.resume.pdfUrl}
              onChange={(e) =>
                onChange((c) => ({
                  ...c,
                  profile: { ...c.profile, resumeUrl: e.target.value },
                  resume: { ...c.resume, pdfUrl: e.target.value },
                }))
              }
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="Resume Preview Image Link (leave blank to preview PDF directly)" htmlFor="r-prevurl">
          <Input
            id="r-prevurl"
            placeholder="Leave blank to show the live PDF preview"
            value={draft.resume.previewImage}
            onChange={(e) => onChange((c) => ({ ...c, resume: { ...c.resume, previewImage: e.target.value } }))}
            className={inputCls}
          />
        </Field>
      </section>

      <section className="glass grid gap-4 rounded-2xl p-6">
        <h3 className="font-display text-lg font-semibold">Social Links & Contact</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Email" htmlFor="s-email">
            <Input id="s-email" type="email" value={draft.socials.email} onChange={(e) => onChange((c) => ({ ...c, socials: { ...c.socials, email: e.target.value } }))} className={inputCls} />
          </Field>
          <Field label="GitHub Profile URL" htmlFor="s-gh">
            <Input id="s-gh" type="url" value={draft.socials.github} onChange={(e) => onChange((c) => ({ ...c, socials: { ...c.socials, github: e.target.value } }))} className={inputCls} />
          </Field>
          <Field label="LinkedIn Profile URL" htmlFor="s-li">
            <Input id="s-li" type="url" value={draft.socials.linkedin} onChange={(e) => onChange((c) => ({ ...c, socials: { ...c.socials, linkedin: e.target.value } }))} className={inputCls} />
          </Field>
        </div>
      </section>

      <section className="glass grid gap-4 rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">About Paragraphs</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange((c) => ({ ...c, about: { ...c.about, paragraphs: [...c.about.paragraphs, ""] } }))}
          >
            <Plus /> Add Paragraph
          </Button>
        </div>
        {draft.about.paragraphs.map((p, idx) => (
          <div key={idx} className="flex gap-2">
            <Textarea
              rows={3}
              value={p}
              onChange={(e) =>
                onChange((c) => ({
                  ...c,
                  about: { ...c.about, paragraphs: c.about.paragraphs.map((val, i) => (i === idx ? e.target.value : val)) },
                }))
              }
              className="w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete paragraph"
              onClick={() =>
                onChange((c) => ({
                  ...c,
                  about: { ...c.about, paragraphs: c.about.paragraphs.filter((_, i) => i !== idx) },
                }))
              }
            >
              <Trash2 className="text-destructive" />
            </Button>
          </div>
        ))}
        <h3 className="mt-2 font-display text-lg font-semibold">About Highlight Cards</h3>
        {draft.about.highlights.map((h, idx) => (
          <div key={idx} className="grid gap-3 rounded-xl border border-glass-border p-3 sm:grid-cols-[140px_1fr_1.5fr]">
            <select
              value={h.icon}
              onChange={(e) =>
                onChange((c) => ({
                  ...c,
                  about: {
                    ...c.about,
                    highlights: c.about.highlights.map((val, i) =>
                      i === idx ? { ...val, icon: e.target.value as (typeof HIGHLIGHT_ICONS)[number] } : val,
                    ),
                  },
                }))
              }
              className={selectCls}
            >
              {HIGHLIGHT_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
            </select>
            <Input
              value={h.title}
              onChange={(e) =>
                onChange((c) => ({
                  ...c,
                  about: {
                    ...c.about,
                    highlights: c.about.highlights.map((val, i) => (i === idx ? { ...val, title: e.target.value } : val)),
                  },
                }))
              }
              className={inputCls}
            />
            <Input
              value={h.text}
              onChange={(e) =>
                onChange((c) => ({
                  ...c,
                  about: {
                    ...c.about,
                    highlights: c.about.highlights.map((val, i) => (i === idx ? { ...val, text: e.target.value } : val)),
                  },
                }))
              }
              className={inputCls}
            />
          </div>
        ))}
      </section>
    </div>
  );
}
