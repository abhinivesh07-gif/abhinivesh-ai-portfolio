import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BadgeCheck,
  ExternalLink,
  Github,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldX,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/portfolio/BrandLogo";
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
import { supabase } from "@/integrations/supabase/client";
import { CERTIFICATES_QUERY_KEY, useCertificates } from "@/hooks/use-certificates";
import {
  CERTIFICATE_BUCKET,
  certificateInputSchema,
  certificateResourceUrl,
  moveItem,
  type Certificate,
  type CertificateInput,
} from "@/lib/certificates";
import {
  deleteCertificate,
  getCertificateAdminState,
  reorderCertificates,
  saveCertificate,
  syncCertificatesNow,
} from "@/lib/certificates.functions";
import type { GitHubSyncResult } from "@/lib/certificate-github.server";

const title = "Certificate Editor — Abhinivesh Purushothaman";
const description = "Owner-only editor for the live portfolio certificate collection and its GitHub copy.";
const emptyForm: CertificateInput = { title: "", issuer: "", topics: [], date: "", image: "", url: "" };

export const Route = createFileRoute("/_authenticated/admin/certificates")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CertificateAdminPage,
});

function CertificateAdminPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const getAccess = useServerFn(getCertificateAdminState);
  const access = useQuery({ queryKey: ["certificate-admin-access"], queryFn: getAccess });
  const certificates = useCertificates();
  const save = useServerFn(saveCertificate);
  const remove = useServerFn(deleteCertificate);
  const reorder = useServerFn(reorderCertificates);
  const syncNow = useServerFn(syncCertificatesNow);
  const [form, setForm] = useState<CertificateInput>(emptyForm);
  const [topicsText, setTopicsText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [busy, setBusy] = useState("");
  const [github, setGithub] = useState<GitHubSyncResult | null>(null);

  function edit(certificate: Certificate) {
    setForm({
      id: certificate.id,
      title: certificate.title,
      issuer: certificate.issuer,
      topics: certificate.topics,
      date: certificate.date,
      image: certificate.image,
      url: certificate.url,
    });
    setTopicsText(certificate.topics.join(", "));
    setImageFile(null);
    setDocumentFile(null);
    setGithub(null);
    document.getElementById("certificate-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function reset() {
    setForm(emptyForm);
    setTopicsText("");
    setImageFile(null);
    setDocumentFile(null);
    setGithub(null);
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: CERTIFICATES_QUERY_KEY });
  }

  function reportSync(result: GitHubSyncResult) {
    setGithub(result);
    if (result.ok) toast.success(result.message);
    else toast.warning("Saved live. GitHub sync needs attention.");
  }

  async function upload(file: File, kind: "image" | "document") {
    const allowed = kind === "image" ? ["image/jpeg", "image/png", "image/webp"] : ["application/pdf"];
    if (!allowed.includes(file.type)) throw new Error(kind === "image" ? "Use a JPG, PNG or WebP image." : "Use a PDF certificate.");
    if (file.size > 10 * 1024 * 1024) throw new Error("Files must be 10 MB or smaller.");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || (kind === "image" ? "jpg" : "pdf");
    const path = `${crypto.randomUUID()}/${kind}.${extension}`;
    const { error } = await supabase.storage.from(CERTIFICATE_BUCKET).upload(path, file, { contentType: file.type });
    if (error) throw new Error(error.message);
    return `${CERTIFICATE_BUCKET}/${path}`;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy("save");
    setGithub(null);
    try {
      const values: CertificateInput = {
        ...form,
        topics: topicsText.split(",").map((topic) => topic.trim()).filter(Boolean),
        image: imageFile ? await upload(imageFile, "image") : form.image,
        url: documentFile ? await upload(documentFile, "document") : form.url,
      };
      const parsed = certificateInputSchema.safeParse(values);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the certificate details.");
      const result = await save({ data: parsed.data });
      await refresh();
      reportSync(result.github);
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the certificate.");
    } finally {
      setBusy("");
    }
  }

  async function confirmDelete(id: string) {
    setBusy(`delete-${id}`);
    try {
      const result = await remove({ data: { id } });
      await refresh();
      reportSync(result.github);
      if (form.id === id) reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the certificate.");
    } finally {
      setBusy("");
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const items = certificates.data;
    const target = index + direction;
    const certificate = items[index];
    if (!certificate || target < 0 || target >= items.length) return;
    setBusy(`move-${certificate.id}`);
    const previous = queryClient.getQueryData<Certificate[]>(CERTIFICATES_QUERY_KEY);
    const next = moveItem(items, index, target).map((item, position) => ({ ...item, position: position * 10 }));
    queryClient.setQueryData(CERTIFICATES_QUERY_KEY, next);
    try {
      const result = await reorder({ data: { orderedIds: next.map((item) => item.id) } });
      reportSync(result.github);
      await refresh();
    } catch (error) {
      if (previous) queryClient.setQueryData(CERTIFICATES_QUERY_KEY, previous);
      toast.error(error instanceof Error ? error.message : "Could not reorder certificates.");
    } finally {
      setBusy("");
    }
  }

  async function retrySync() {
    setBusy("sync");
    try {
      const result = await syncNow();
      reportSync(result.github);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "GitHub sync failed.");
    } finally {
      setBusy("");
    }
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: { redirect: "/admin/certificates" }, replace: true });
  }

  if (access.isPending) {
    return <main className="grid min-h-screen place-items-center bg-background text-muted-foreground"><Loader2 className="size-7 animate-spin text-cyan" /><span className="sr-only">Checking owner access</span></main>;
  }

  if (access.error || !access.data?.isAdmin) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-5">
        <section className="glass max-w-md rounded-3xl p-8 text-center">
          <ShieldX className="mx-auto size-10 text-destructive" />
          <h1 className="mt-5 font-display text-2xl font-semibold">Owner access required</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">This account is signed in, but it is not the portfolio owner. Sign in with abhinivesh437@gmail.com to manage certificates.</p>
          <div className="mt-6 flex justify-center gap-3"><Button variant="outline" onClick={() => void signOut()}>Switch account</Button><Button asChild><Link to="/">View portfolio</Link></Button></div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background pb-20">
      <header className="border-b border-glass-border bg-surface/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3"><BrandLogo className="size-10" /><div><p className="font-display font-semibold">Certificate editor</p><p className="text-xs text-muted-foreground">Owner workspace</p></div></div>
          <div className="flex items-center gap-2"><Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft /> Portfolio</Link></Button><Button variant="outline" size="sm" onClick={() => void signOut()}><LogOut /> Sign out</Button></div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div><p className="eyebrow">Live site + GitHub</p><h1 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Your certificate collection</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">Add, edit, delete, upload and reorder certificates. Every save updates the live collection and copies it to your GitHub repository.</p></div>
          <Button variant="hero" size="pill" onClick={reset}><Plus /> Add certificate</Button>
        </div>

        {github && !github.ok && <div role="alert" className="mt-6 flex flex-col gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"><span>Your live change is safe, but GitHub was not updated.</span><Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void retrySync()}>{busy === "sync" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Retry GitHub sync</Button></div>}
        {github?.ok && <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-cyan/30 bg-cyan/5 p-4 text-sm text-foreground"><BadgeCheck className="size-5 text-cyan" />{github.message}{github.commitUrl && <a href={github.commitUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan hover:underline">View commit <ExternalLink className="size-3.5" /></a>}</div>}

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <form id="certificate-form" onSubmit={submit} className="glass border-gradient grid gap-5 rounded-3xl p-5 sm:p-7 lg:sticky lg:top-6">
            <div><h2 className="font-display text-xl font-semibold">{form.id ? "Edit certificate" : "Add a certificate"}</h2><p className="mt-1 text-sm text-muted-foreground">Only the title is required. Empty optional details stay hidden.</p></div>
            <Field label="Certificate title" htmlFor="certificate-title"><Input id="certificate-title" required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="h-11 rounded-xl border-glass-border bg-surface/60" /></Field>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Field label="Issuing organization" htmlFor="certificate-issuer"><Input id="certificate-issuer" maxLength={160} value={form.issuer} onChange={(event) => setForm({ ...form, issuer: event.target.value })} className="h-11 rounded-xl border-glass-border bg-surface/60" /></Field>
              <Field label="Completion date" htmlFor="certificate-date"><Input id="certificate-date" maxLength={40} placeholder="e.g. Dec 2026" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="h-11 rounded-xl border-glass-border bg-surface/60" /></Field>
            </div>
            <Field label="Topics (comma separated)" htmlFor="certificate-topics"><Input id="certificate-topics" placeholder="AI & ML, Hackathons" value={topicsText} onChange={(event) => setTopicsText(event.target.value)} className="h-11 rounded-xl border-glass-border bg-surface/60" /></Field>
            <Field label="Certificate link (optional)" htmlFor="certificate-url"><Input id="certificate-url" type="text" placeholder="HTTPS link, or upload a PDF below" value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} className="h-11 rounded-xl border-glass-border bg-surface/60" /></Field>
            <FileField label="Upload certificate PDF" id="certificate-pdf" accept="application/pdf" file={documentFile} onChange={setDocumentFile} />
            <Field label="Card image link (optional)" htmlFor="certificate-image"><Input id="certificate-image" type="text" placeholder="HTTPS link, or upload an image below" value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} className="h-11 rounded-xl border-glass-border bg-surface/60" /></Field>
            <FileField label="Upload card image" id="certificate-image-upload" accept="image/jpeg,image/png,image/webp" file={imageFile} onChange={setImageFile} />
            <div className="flex flex-wrap gap-3 pt-2"><Button type="submit" variant="hero" disabled={Boolean(busy)}>{busy === "save" ? <Loader2 className="animate-spin" /> : <Save />}{form.id ? "Save changes" : "Add certificate"}</Button>{form.id && <Button type="button" variant="ghost" disabled={Boolean(busy)} onClick={reset}>Cancel editing</Button>}</div>
          </form>

          <section aria-label="Existing certificates">
            <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl font-semibold">Existing certificates</h2><span className="font-mono text-xs text-muted-foreground">{certificates.data.length} total</span></div>
            <div className="grid gap-3">
              {certificates.data.map((certificate, index) => (
                <article key={certificate.id} className="glass flex gap-4 rounded-2xl p-4">
                  {certificate.image ? <img src={certificateResourceUrl(certificate.image)} alt="" className="hidden size-20 shrink-0 rounded-xl border border-glass-border object-cover sm:block" /> : <div className="hidden size-20 shrink-0 place-items-center rounded-xl border border-dashed border-glass-border text-cyan sm:grid"><BadgeCheck /></div>}
                  <div className="min-w-0 flex-1"><h3 className="font-medium leading-snug">{certificate.title}</h3><p className="mt-1 text-xs text-muted-foreground">{[certificate.issuer, certificate.date].filter(Boolean).join(" · ") || "No issuer or date"}</p><div className="mt-3 flex flex-wrap gap-1.5"><Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => edit(certificate)}><Pencil /> Edit</Button><Button variant="ghost" size="icon" aria-label={`Move ${certificate.title} up`} disabled={Boolean(busy) || index === 0} onClick={() => void move(index, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon" aria-label={`Move ${certificate.title} down`} disabled={Boolean(busy) || index === certificates.data.length - 1} onClick={() => void move(index, 1)}><ArrowDown /></Button><AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" aria-label={`Delete ${certificate.title}`} disabled={Boolean(busy)}><Trash2 className="text-destructive" /></Button></AlertDialogTrigger><AlertDialogContent className="border-glass-border"><AlertDialogHeader><AlertDialogTitle>Delete this certificate?</AlertDialogTitle><AlertDialogDescription>“{certificate.title}” will be removed from the live collection. The GitHub copy will update too.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep certificate</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void confirmDelete(certificate.id)}>{busy === `delete-${certificate.id}` ? <Loader2 className="animate-spin" /> : <Trash2 />}Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></div></div>
                </article>
              ))}
              {certificates.data.length === 0 && <div className="glass rounded-2xl p-10 text-center text-muted-foreground">No certificates yet. Use the form to add your first one.</div>}
            </div>
            <a href="https://github.com/abhinivesh07-gif/abhinivesh-ai-portfolio" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-cyan"><Github className="size-4" /> Open the GitHub repository <ExternalLink className="size-3.5" /></a>
          </section>
        </div>
      </div>
    </main>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={htmlFor}>{label}</Label>{children}</div>;
}

function FileField({ label, id, accept, file, onChange }: { label: string; id: string; accept: string; file: File | null; onChange: (file: File | null) => void }) {
  return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label><label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-glass-border bg-surface/40 px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-cyan/50 hover:text-foreground"><Upload className="size-4 shrink-0 text-cyan" /><span className="truncate">{file?.name ?? "Choose a file (up to 10 MB)"}</span></label><input id={id} type="file" accept={accept} className="sr-only" onChange={(event) => onChange(event.target.files?.[0] ?? null)} /></div>;
}
