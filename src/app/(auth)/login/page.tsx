"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Compass,
  AlertTriangle,
  Loader2,
  Shield,
  BarChart3,
  Wrench,
  Eye,
  EyeOff,
  CheckCircle2,
  Lock,
  GitBranch,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { HeroOrb3D } from "@/components/visuals/hero-orb-3d";
import { useToast } from "@/components/ui/toast";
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

const HIGHLIGHTS = [
  {
    icon: GitBranch,
    title: "Allowlisted Execution DAG",
    desc: "Natural-language goals become structured, inspectable React Flow workflows.",
  },
  {
    icon: Lock,
    title: "RBAC & Separation of Duties",
    desc: "Server-enforced permissions and dual-party approval on sensitive retries.",
  },
  {
    icon: CheckCircle2,
    title: "Verified PostgreSQL State",
    desc: "Independent post-execution checks confirm every operational outcome.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your work email and password.");
      return;
    }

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
        email: trimmedEmail,
        password,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      pushToast({
        tone: "success",
        title: "Signed in to OpsPilot",
        description: `Authenticated as ${trimmedEmail}`,
      });
      router.push("/overview");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#080B12] text-[#F4F7FC]">
      <div className="pointer-events-none absolute inset-0 ops-grid-bg opacity-65" />
      <div className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-[#3985FF]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-1/4 h-96 w-96 rounded-full bg-[#65B7FF]/10 blur-[120px]" />

      <div className="relative z-10 mx-auto grid min-h-screen max-w-7xl items-center gap-10 px-5 py-10 lg:grid-cols-12 lg:px-10">
        {/* Left Hero Section */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between space-y-7 lg:col-span-7 lg:pr-8"
        >
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#65B7FF]/25 bg-[#101725]/90 px-3.5 py-1.5 text-xs font-medium text-[#65B7FF]">
              <Compass className="h-3.5 w-3.5 text-[#3985FF]" />
              <span>OpsPilot · WebIntentOS</span>
            </div>

            <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-[#F4F7FC] sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              Your Payment Operations.{" "}
              <span className="bg-gradient-to-r from-[#65B7FF] to-[#3985FF] bg-clip-text text-transparent">
                Under Control.
              </span>
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[#9AA9BD] sm:text-base">
              From natural language to verified application actions. Plan,
              authorize, execute, and audit enterprise INR payment workflows
              without navigating fragmented menus.
            </p>
          </div>

          <div className="hidden sm:block">
            <HeroOrb3D />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#6592D6]/15 bg-[#101725]/70 p-3.5"
                >
                  <Icon className="h-4 w-4 text-[#65B7FF]" />
                  <h2 className="mt-2 text-xs font-semibold text-[#F4F7FC]">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#9AA9BD]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* Right Authentication Card */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5"
        >
          <div className="mx-auto w-full max-w-md space-y-4">
            <div className="rounded-2xl ops-surface-elevated p-6 sm:p-7">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#3985FF]/40 bg-[#3985FF]/15 text-[#65B7FF]">
                  <Compass className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[#F4F7FC]">
                    Sign in to OpsPilot
                  </h2>
                  <p className="text-xs text-[#9AA9BD]">
                    Authenticate via Supabase Auth
                  </p>
                </div>
              </div>

              {supabaseReady === false && (
                <div className="mb-4 rounded-xl border border-[#F2B84B]/35 bg-[#F2B84B]/10 p-3 text-xs text-[#F2B84B]">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#F4F7FC]">
                        Supabase Setup Required
                      </p>
                      <p className="mt-1 text-[#9AA9BD]">
                        {missingVars.length > 0
                          ? `Missing in .env.local: ${missingVars.join(", ")}.`
                          : "Configure Supabase URL and keys in .env.local."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {supabaseReady === true && schemaReady === false && (
                <div className="mb-4 rounded-xl border border-[#F2B84B]/35 bg-[#F2B84B]/10 p-3 text-xs text-[#F2B84B]">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#F4F7FC]">
                        Database Migration Pending
                      </p>
                      <p className="mt-1 text-[#9AA9BD]">
                        Apply{" "}
                        <code className="text-[#F4F7FC]">
                          supabase/migrations/0001_initial_schema.sql
                        </code>{" "}
                        and run{" "}
                        <code className="text-[#F4F7FC]">npm run db:seed</code>.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    className="text-xs font-medium text-[#F4F7FC]"
                    htmlFor="email"
                  >
                    Work Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operator@opspilot.demo"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    className="text-xs font-medium text-[#F4F7FC]"
                    htmlFor="password"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#9AA9BD] hover:text-[#F4F7FC] cursor-pointer"
                      aria-label={showPassword ? "Hide entry" : "Reveal entry"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#F16F75]/40 bg-[#F16F75]/12 px-3.5 py-2.5 text-xs text-[#F16F75]"
                  >
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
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
            </div>

            <div className="rounded-2xl ops-surface p-4">
              <p className="text-xs font-semibold text-[#F4F7FC]">
                Seeded Demo Role Accounts
              </p>
              <p className="mt-0.5 text-[11px] text-[#9AA9BD]">
                Select a role to populate its email, then enter your configured
                account password.
              </p>
              <div className="mt-3 space-y-2">
                {DEMO_ACCOUNTS.map((acct) => {
                  const Icon = acct.icon;
                  const isSelected = email.trim() === acct.email;
                  return (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => {
                        setEmail(acct.email);
                        setError(null);
                      }}
                      className={`flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#3985FF]/60 bg-[#3985FF]/12"
                          : "border-[#6592D6]/15 bg-[#080B12]/60 hover:border-[#65B7FF]/35 hover:bg-[#151F30]/60"
                      }`}
                    >
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#3985FF]/15 text-[#65B7FF]">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F4F7FC]">
                            {acct.label}
                          </span>
                          <span className="truncate font-mono text-[11px] text-[#65B7FF]">
                            {acct.email}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#9AA9BD]">
                          {acct.hint}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
