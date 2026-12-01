"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, AlertTriangle, Loader2, Shield, BarChart3, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const DEMO_ACCOUNTS = [
  {
    label: "Admin",
    email: "admin@opspilot.demo",
    hint: "Approves retries, manages roles, views all audit logs",
    icon: Shield,
  },
  {
    label: "Analyst",
    email: "analyst@opspilot.demo",
    hint: "Investigates failures, generates & exports CSV reports",
    icon: BarChart3,
  },
  {
    label: "Operator",
    email: "operator@opspilot.demo",
    hint: "Runs ops queries & requests eligible retries for approval",
    icon: Wrench,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [supabaseReady, setSupabaseReady] = useState<boolean | null>(null);
  const [schemaReady, setSchemaReady] = useState<boolean | null>(null);
  const [missingVars, setMissingVars] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        setSupabaseReady(Boolean(d.supabaseConfigured));
        setSchemaReady(Boolean(d.schemaReady));
        setMissingVars(d.diagnostics?.missingVars ?? []);
      })
      .catch(() => {
        setSupabaseReady(false);
        setSchemaReady(false);
      });
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase environment variables are not configured in .env.local."
      );
      return;
    }

    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      router.push("/overview");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060a13] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <Card className="border-slate-800/90">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-600/20 text-blue-400">
              <Compass className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg text-white">
              Sign in to OpsPilot
            </CardTitle>
            <CardDescription>
              From Natural Language to Verified Application Actions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {supabaseReady === false && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-semibold">Supabase Setup Required</p>
                    <p className="mt-1 text-amber-200/80">
                      {missingVars.length > 0
                        ? `Missing in .env.local: ${missingVars.join(", ")}.`
                        : "Configure Supabase URL and keys in .env.local."}{" "}
                      Then apply{" "}
                      <code className="text-amber-100">
                        supabase/migrations/0001_initial_schema.sql
                      </code>{" "}
                      and run <code className="text-amber-100">npm run db:seed</code>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {supabaseReady === true && schemaReady === false && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-semibold">Database Migration Pending</p>
                    <p className="mt-1 text-amber-200/80">
                      Supabase keys are configured, but required tables are not
                      present yet. Run{" "}
                      <code className="text-amber-100">
                        supabase/migrations/0001_initial_schema.sql
                      </code>{" "}
                      in Supabase SQL Editor and then run{" "}
                      <code className="text-amber-100">npm run db:seed</code>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  className="text-xs font-medium text-slate-300"
                  htmlFor="email"
                >
                  Work Email
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@opspilot.demo"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label
                  className="text-xs font-medium text-slate-300"
                  htmlFor="password"
                >
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={loading || supabaseReady === false}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-slate-800/80 bg-slate-950/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-slate-400">
              Seeded Demo Role Credentials
            </CardTitle>
            <CardDescription>
              Click any role to populate its work email, then enter the
              configured password to sign in via Supabase Auth.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {DEMO_ACCOUNTS.map((acct) => {
              const Icon = acct.icon;
              return (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => {
                    setEmail(acct.email);
                    setError(null);
                  }}
                  className="flex w-full items-start gap-3 rounded-lg border border-slate-800/90 bg-slate-900/60 p-2.5 text-left transition-colors hover:border-blue-500/40 hover:bg-slate-900 cursor-pointer"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-500/15 text-blue-400">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">
                        {acct.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {acct.email}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {acct.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
