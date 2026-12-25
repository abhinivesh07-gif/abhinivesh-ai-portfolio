import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, LockKeyhole, LogIn, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/portfolio/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

const title = "Owner Sign In — Abhinivesh Purushothaman";
const description = "Secure owner sign-in for managing the portfolio.";

function safeRedirect(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/admin";
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search) => ({ redirect: safeRedirect(search["redirect"]) }),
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
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: redirect, replace: true });
    });
  }, [navigate, redirect]);

  async function passwordSignIn(event: FormEvent) {
    event.preventDefault();
    setBusy("password");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy("");
    if (error) {
      toast.error(error.message);
      return;
    }
    await navigate({ to: redirect, replace: true });
  }

  async function socialSignIn(provider: "google" | "lovable") {
    setBusy(provider);
    const redirectUri = `${window.location.origin}/auth?redirect=${encodeURIComponent(redirect)}`;
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: redirectUri });
    if (result.error) {
      setBusy("");
      toast.error(result.error.message);
      return;
    }
    if (!result.redirected) {
      setBusy("");
      await navigate({ to: redirect, replace: true });
    }
  }

  return (
    <main className="relative grid min-h-screen w-full max-w-full place-items-center overflow-x-clip bg-background px-4 py-12 sm:px-5 sm:py-16">
      <div className="pointer-events-none absolute left-1/2 top-0 size-[36rem] -translate-x-1/2 rounded-full bg-violet/15 blur-3xl" />
      <section className="glass border-gradient relative w-full min-w-0 max-w-md rounded-3xl p-5 sm:p-8">
        <a href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to portfolio
        </a>
        <BrandLogo className="size-14" />
        <div className="mt-6 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-cyan">
          <LockKeyhole className="size-4" /> Owner access only
        </div>
        <h1 className="mt-3 font-display text-2xl font-semibold text-foreground sm:text-3xl">Manage your portfolio</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Only the portfolio owner's authorized email is permitted to sign in. Visitors never see edit controls anywhere on the public site.
        </p>

        <div className="mt-7 grid gap-3">
          <Button variant="hero" size="lg" className="w-full" disabled={Boolean(busy)} onClick={() => void socialSignIn("google")}>
            {busy === "google" ? <Loader2 className="animate-spin" /> : <LogIn />}
            Continue with Google
          </Button>
          <Button variant="glass" size="lg" className="w-full" disabled={Boolean(busy)} onClick={() => void socialSignIn("lovable")}>
            {busy === "lovable" ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
            Sign in with Lovable
          </Button>
        </div>

        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-glass-border" /> EXISTING EMAIL ACCOUNT <span className="h-px flex-1 bg-glass-border" />
        </div>
        <form onSubmit={passwordSignIn} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="owner-email">Email</Label>
            <Input id="owner-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="owner-password">Password</Label>
            <Input id="owner-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 w-full min-w-0 rounded-xl border-glass-border bg-surface/60 text-base sm:text-sm" />
          </div>
          <Button type="submit" variant="outline" size="lg" disabled={Boolean(busy)}>
            {busy === "password" ? <Loader2 className="animate-spin" /> : <Mail />}
            Sign in with email
          </Button>
        </form>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          There is no public account registration. Every portfolio edit is verified on the server against the owner role.
        </p>
      </section>
    </main>
  );
}
