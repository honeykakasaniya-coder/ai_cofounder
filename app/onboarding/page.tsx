"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronRight,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import BrandLogo from "@/components/BrandLogo";

const platforms = ["Shopify", "WooCommerce", "Amazon", "Demo Store"] as const;
type StorePlatform = (typeof platforms)[number];
type PlanKey = "starter" | "growth" | "scale";

const planOptions: Array<{
  id: PlanKey;
  name: string;
  price: string;
  trial: string;
  features: string[];
}> = [
  {
    id: "starter",
    name: "Starter",
    price: "₹0",
    trial: "Free forever",
    features: [
      "1 Connected Store",
      "Basic Daily Sales Overview",
      "10 AI credits / day",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    price: "₹1,499",
    trial: "30-day free trial",
    features: [
      "Up to 3 Connected Stores",
      "Full Store Profit & Margin Audit",
      "1-Click Negative Keyword Guard",
      "Automated 8:00 AM Digest",
      "150 AI credits / day",
    ],
  },
  {
    id: "scale",
    name: "Scale",
    price: "₹3,999",
    trial: "30-day free trial",
    features: [
      "Unlimited Connected Stores",
      "Everything in Growth",
      "1-Click AI Action Execution",
      "Automated Weekly P&L & GST Reports",
      "Unlimited credits",
    ],
  },
];

type StoreForm = {
  storeName: string;
  platform: StorePlatform;
  storeUrl: string;
  apiToken: string;
};

type AmazonStorePreview = {
  storeName: string;
  marketplace: string;
  region: string;
  detectedAsins: string[];
};

const emptyStore: StoreForm = {
  storeName: "",
  platform: "Demo Store",
  storeUrl: "",
  apiToken: "",
};

const inputClassName =
  "h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950/70 px-3.5 text-sm text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20";
const selectClassName =
  "h-11 w-full appearance-none rounded-xl border border-zinc-700 bg-zinc-950/70 px-3.5 text-sm text-white outline-none transition-colors focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20";
const labelClassName = "mb-2 block text-sm font-medium text-zinc-200";

export default function OnboardingPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [store, setStore] = useState<StoreForm>(emptyStore);
  const [existingStoreId, setExistingStoreId] = useState<string | null>(null);
  const [hasExistingStore, setHasExistingStore] = useState(false);
  const [isAddingStore, setIsAddingStore] = useState(false);
  const [storeCount, setStoreCount] = useState(0);
  const [maxStores, setMaxStores] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSignUp, setIsSignUp] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [storeLink, setStoreLink] = useState("");
  const [storePreview, setStorePreview] = useState<AmazonStorePreview | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanKey | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<"plan" | "store">("store");

  const saveSelectedPlan = useCallback(async (plan: PlanKey) => {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user: currentUser },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !currentUser) {
      throw new Error("Sign in again before choosing a plan.");
    }

    const now = new Date();
    const trialStartedAt =
      plan === "starter" ? null : now.toISOString();
    const dailyCreditLimit =
      plan === "starter" ? 10 : plan === "growth" ? 150 : 999999;
    const trialEndsAt =
      plan === "starter"
        ? null
        : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const localPlan = {
      plan,
      plan_tier: plan,
      status: plan === "starter" ? "active" : "trialing",
      daily_credit_limit: dailyCreditLimit,
      credits_remaining: dailyCreditLimit,
      trial_started_at: trialStartedAt,
      trial_ends_at: trialEndsAt,
      credits_reset_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    };

    try {
      const { error: subscriptionError } = await supabase
        .from("user_subscriptions")
        .upsert(
          {
            user_id: currentUser.id,
            plan,
            status: plan === "starter" ? "active" : "trialing",
            trial_ends_at: trialEndsAt,
            ai_messages_limit:
              plan === "starter" ? 10 : plan === "growth" ? 150 : -1,
            ai_messages_used: 0,
            max_stores: plan === "starter" ? 1 : plan === "growth" ? 3 : 999,
            updated_at: now.toISOString(),
          },
          { onConflict: "user_id" },
        );
      if (subscriptionError) throw subscriptionError;

      await supabase
        .from("user_subscriptions")
        .update({
          selected_plan: plan,
          updated_at: now.toISOString(),
        })
        .eq("user_id", currentUser.id);

      await supabase
        .from("profiles")
        .update({
          plan_tier: plan,
        })
        .eq("id", currentUser.id);
    } catch {
      localStorage.setItem("margin-os-selected-plan", JSON.stringify(localPlan));
    }

    localStorage.setItem("margin-os-active-plan", JSON.stringify(localPlan));
    setSelectedPlan(plan);
    setOnboardingStep("plan");
    router.push("/dashboard");
  }, [router]);

  useEffect(() => {
    let active = true;

    async function loadCurrentUser() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user: currentUser },
          error,
        } = await supabase.auth.getUser();

        if (error) {
          throw error;
        }

        if (currentUser) {
          const addStoreRequested =
            new URLSearchParams(window.location.search).get("addStore") === "1";
          const { data: subscription, error: subscriptionError } = await supabase
            .from("user_subscriptions")
            .select("plan, max_stores")
            .eq("user_id", currentUser.id)
            .maybeSingle();
          if (subscriptionError) throw subscriptionError;

          if (
            subscription?.plan &&
            ["starter", "growth", "scale"].includes(subscription.plan)
          ) {
            setSelectedPlan(subscription.plan as PlanKey);
            setOnboardingStep("store");
          }

          const planStoreLimit =
            subscription?.max_stores ??
            (subscription?.plan === "scale"
              ? 999
              : subscription?.plan === "growth"
                ? 3
                : 1);
          const { data: stores, error: storeError } = await supabase
            .from("stores")
            .select("id, store_name, platform, store_url")
            .eq("user_id", currentUser.id);

          if (storeError) {
            throw storeError;
          }

          if (active) {
            setUser(currentUser);
            setStoreCount(stores.length);
            setMaxStores(planStoreLimit);
            if (addStoreRequested) {
              if (stores.length >= planStoreLimit) {
                router.replace("/dashboard");
                return;
              }
              setIsAddingStore(true);
              setStore(emptyStore);
            } else if (stores.length > 0) {
              const existingStore = stores[0];
              setHasExistingStore(true);
              setExistingStoreId(existingStore.id);
              setStore({
                storeName: existingStore.store_name,
                platform: existingStore.platform,
                storeUrl: existingStore.store_url ?? "",
                apiToken: "",
              });
            }
          }
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error
              ? error.message
              : "We couldn't check your sign-in. Please try again.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadCurrentUser();
    return () => {
      active = false;
    };
  }, [router, saveSelectedPlan]);

  async function handleAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsAuthenticating(true);
    setAuthError(null);
    setNotice(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const result = isSignUp
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) {
        throw result.error;
      }

      if (!result.data.session || !result.data.user) {
        setNotice(
          "Check your email for a confirmation link. Once confirmed, sign in to connect your store.",
        );
        setIsSignUp(false);
        return;
      }

      const { data: stores, error: storeError } = await supabase
        .from("stores")
        .select("id, store_name, platform, store_url")
        .eq("user_id", result.data.user.id);
      if (storeError) {
        throw storeError;
      }

      setUser(result.data.user);
      const { data: existingSubscription } = await supabase
        .from("user_subscriptions")
        .select("plan")
        .eq("user_id", result.data.user.id)
        .maybeSingle();
      if (
        existingSubscription?.plan &&
        ["starter", "growth", "scale"].includes(existingSubscription.plan)
      ) {
        setSelectedPlan(existingSubscription.plan as PlanKey);
        setOnboardingStep("store");
      }
      if (stores.length > 0) {
        const existingStore = stores[0];
        setHasExistingStore(true);
        setExistingStoreId(existingStore.id);
        setStore({
          storeName: existingStore.store_name,
          platform: existingStore.platform,
          storeUrl: existingStore.store_url ?? "",
          apiToken: "",
        });
      }
      setAuthError(null);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "We couldn't authenticate you. Please try again.",
      );
    } finally {
      setIsAuthenticating(false);
    }
  }

  async function handleStoreSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const storeValues = {
        store_name: store.storeName.trim(),
        platform: store.platform,
        store_url: store.storeUrl.trim() || null,
      };
      if (hasExistingStore && !isAddingStore) {
        if (!existingStoreId) {
          throw new Error("The selected store could not be identified.");
        }
        const result = await supabase
          .from("stores")
          .update({
            ...storeValues,
            ...(store.apiToken.trim()
              ? { api_token: store.apiToken.trim() }
              : {}),
          })
          .eq("id", existingStoreId)
          .select("id")
          .single();
        if (result.error) throw result.error;
      } else {
        const { data: subscription, error: subscriptionError } = await supabase
          .from("user_subscriptions")
          .select("plan, max_stores")
          .eq("user_id", user.id)
          .maybeSingle();
        if (subscriptionError) throw subscriptionError;

        const { count, error: countError } = await supabase
          .from("stores")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id);
        if (countError) throw countError;

        const currentStoreCount = count ?? 0;
        const currentLimit =
          subscription?.max_stores ??
          (subscription?.plan === "scale"
            ? 999
            : subscription?.plan === "growth"
              ? 3
              : 1);
        if (currentStoreCount >= currentLimit) {
          throw new Error(
            "You've reached your store limit. Upgrade your plan to connect more stores.",
          );
        }

        const { error: insertError } = await supabase.from("stores").insert({
          user_id: user.id,
          ...storeValues,
          api_token: store.apiToken.trim() || null,
        });
        if (insertError) throw insertError;
      }

      setOnboardingStep("plan");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't save your store. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAmazonStoreConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    setIsSaving(true);
    setFormError(null);
    setStorePreview(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Your session has expired. Sign in again.");

      const previewResponse = await fetch(
        "/api/integrations/amazon/preview-store",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeUrl: storeLink.trim() }),
        },
      );
      const previewResult: unknown = await previewResponse.json();
      if (
        !previewResponse.ok ||
        typeof previewResult !== "object" ||
        previewResult === null ||
        !("storeName" in previewResult) ||
        typeof previewResult.storeName !== "string" ||
        !("marketplace" in previewResult) ||
        typeof previewResult.marketplace !== "string" ||
        !("region" in previewResult) ||
        typeof previewResult.region !== "string" ||
        !("detectedAsins" in previewResult) ||
        !Array.isArray(previewResult.detectedAsins) ||
        !previewResult.detectedAsins.every((asin) => typeof asin === "string")
      ) {
        const message =
          typeof previewResult === "object" &&
          previewResult !== null &&
          "error" in previewResult &&
          typeof previewResult.error === "string"
            ? previewResult.error
            : "We couldn't read this Amazon link.";
        throw new Error(message);
      }

      const preview: AmazonStorePreview = {
        storeName: previewResult.storeName,
        marketplace: previewResult.marketplace,
        region: previewResult.region,
        detectedAsins: previewResult.detectedAsins,
      };
      setStorePreview(preview);

      const storeValues = {
        store_name: preview.storeName,
        platform: "Amazon" as const,
        store_url: storeLink.trim(),
      };
      let storeId: string;
      if (hasExistingStore && !isAddingStore) {
        if (!existingStoreId) {
          throw new Error("The selected store could not be identified.");
        }
        const { data, error } = await supabase
          .from("stores")
          .update(storeValues)
          .eq("id", existingStoreId)
          .eq("user_id", session.user.id)
          .select("id")
          .single();
        if (error) throw error;
        storeId = data.id;
      } else {
        const { data: subscription, error: subscriptionError } = await supabase
          .from("user_subscriptions")
          .select("plan, max_stores")
          .eq("user_id", session.user.id)
          .maybeSingle();
        if (subscriptionError) throw subscriptionError;

        const { count, error: countError } = await supabase
          .from("stores")
          .select("id", { count: "exact", head: true })
          .eq("user_id", session.user.id);
        if (countError) throw countError;

        const storeLimit =
          subscription?.max_stores ??
          (subscription?.plan === "scale"
            ? 999
            : subscription?.plan === "growth"
              ? 3
              : 1);
        if ((count ?? 0) >= storeLimit) {
          throw new Error(
            "You've reached your store limit. Upgrade your plan to connect more stores.",
          );
        }

        const { data, error } = await supabase
          .from("stores")
          .insert({
            user_id: session.user.id,
            ...storeValues,
            api_token: null,
          })
          .select("id")
          .single();
        if (error) throw error;
        storeId = data.id;
        setExistingStoreId(storeId);
        setHasExistingStore(true);
        setIsAddingStore(false);
      }

      const { data: integration, error: integrationReadError } = await supabase
        .from("store_integrations")
        .select("id, refresh_token")
        .eq("user_id", session.user.id)
        .eq("store_id", storeId)
        .maybeSingle();
      if (integrationReadError) throw integrationReadError;

      if (integration) {
        const { error } = await supabase
          .from("store_integrations")
          .update({
            platform: "amazon",
            ...(!integration.refresh_token
              ? { sync_mode: "public_preview" }
              : {}),
          })
          .eq("id", integration.id)
          .eq("user_id", session.user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("store_integrations").insert({
          user_id: session.user.id,
          store_id: storeId,
          platform: "amazon",
          sync_mode: "public_preview",
        });
        if (error) throw error;
      }

      if (preview.detectedAsins.length > 0) {
        const { data: existingSkus, error: skuReadError } = await supabase
          .from("sku_master")
          .select("asin, sku")
          .eq("user_id", session.user.id)
          .eq("store_id", storeId);
        if (skuReadError) throw skuReadError;

        const knownAsins = new Set(
          (existingSkus ?? []).flatMap((row) =>
            [row.asin, row.sku]
              .filter((value): value is string => typeof value === "string")
              .map((value) => value.toUpperCase()),
          ),
        );
        const newAsins = preview.detectedAsins.filter(
          (asin) => !knownAsins.has(asin.toUpperCase()),
        );
        if (newAsins.length > 0) {
          const { error } = await supabase.from("sku_master").insert(
            newAsins.map((asin) => ({
              user_id: session.user.id,
              store_id: storeId,
              asin,
              sku: asin,
              cogs: 0,
              lead_time_days: 14,
            })),
          );
          if (error) throw error;
        }
      }

      setStore({
        storeName: preview.storeName,
        platform: "Amazon",
        storeUrl: storeLink.trim(),
        apiToken: "",
      });
      setOnboardingStep("plan");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "We couldn't connect this Amazon store. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-400">
      <header className="border-b border-zinc-800/80 bg-[#09090B]/90">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6"
        >
          <Link href="/" className="shrink-0"><BrandLogo className="text-lg" /></Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 transition-colors hover:text-white"
          >
            Back to home
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-300">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            Your AI operations partner
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {user && onboardingStep === "plan"
              ? "Choose the plan that fits."
              : isAddingStore
              ? "Add another store."
              : user
                ? "Connect your store."
                : "Let’s get your store connected."}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
            {user && onboardingStep === "plan"
              ? "Start with the right Margin.os plan, then connect your store in one more step."
              : isAddingStore
              ? `You have ${storeCount} of ${maxStores} store connections in use.`
              : user
              ? "Give your Margin.os operator a home base. Your credentials are saved to your private Supabase store record."
              : "Create an account or sign in, then connect a store to bring sales, marketing, and operations into one command center."}
          </p>

          {isLoading ? (
            <div className="mt-10 flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-[#111113] text-sm text-zinc-500">
              <LoaderCircle
                aria-hidden="true"
                className="h-5 w-5 animate-spin"
              />
              Checking your account
            </div>
          ) : !user ? (
            <section className="mt-9 rounded-2xl border border-zinc-800 bg-[#111113] p-6 sm:p-8">
              <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
                <LockKeyhole aria-hidden="true" className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {isSignUp ? "Create your account" : "Welcome back"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-zinc-500">
                {isSignUp
                  ? "Sign up with your email to connect your store."
                  : "Sign in to continue to your store dashboard."}
              </p>

              {notice && (
                <p
                  role="status"
                  className="mt-5 rounded-xl border border-emerald-900/80 bg-emerald-950/30 px-4 py-3 text-sm leading-6 text-emerald-300"
                >
                  {notice}
                </p>
              )}
              {authError && (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm leading-6 text-red-300"
                >
                  {authError}
                </p>
              )}

              <form
                className="mt-6 space-y-5"
                onSubmit={(event) => void handleAuthentication(event)}
              >
                <div>
                  <label htmlFor="auth-email" className={labelClassName}>
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    className={inputClassName}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className={labelClassName}>
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className={inputClassName}
                    placeholder="At least 6 characters"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                >
                  {isAuthenticating ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : (
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  )}
                  {isSignUp ? "Create account" : "Sign in"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-zinc-500">
                {isSignUp ? "Already have an account?" : "New to Margin.os?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp((current) => !current);
                    setAuthError(null);
                    setNotice(null);
                  }}
                  className="font-medium text-zinc-200 transition-colors hover:text-white"
                >
                  {isSignUp ? "Sign in" : "Create an account"}
                </button>
              </p>
            </section>
          ) : onboardingStep === "plan" ? (
            <section className="mx-auto mt-9 max-w-5xl">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">
                  STEP 2 OF 2
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
                  Choose Your Plan
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-500">
                  Select the plan that fits your store to unlock your command center.
                </p>
              </div>
              <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
                {planOptions.map((plan) => (
                  <article
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-2xl border border-slate-700/80 bg-[#161922] p-6 text-left shadow-lg ${
                      plan.id === "growth"
                        ? "border-[#3B82F6] ring-1 ring-[#3B82F6]/40"
                        : ""
                    }`}
                  >
                    <div>
                      <div className="flex min-h-7 items-center justify-between gap-2">
                        <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                        {plan.id === "growth" && (
                          <span className="rounded-full border border-blue-400/40 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-medium text-blue-200">
                            Most Popular
                          </span>
                        )}
                      </div>
                      <div className="mt-4 flex items-baseline">
                        <span className="text-3xl font-bold tracking-tight text-white">
                          {plan.price}
                        </span>
                        <span className="ml-1 text-sm font-medium text-slate-400">
                          /mo
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-medium text-indigo-300">
                        {plan.trial}
                      </p>
                      <ul className="my-6 space-y-3 text-sm text-slate-300">
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className="mt-0.5 font-semibold text-blue-300"
                            >
                              ✓
                            </span>
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => void saveSelectedPlan(plan.id)}
                      className={`mt-auto w-full whitespace-nowrap rounded-xl px-4 py-3 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all ${
                        plan.id === "starter"
                          ? "border border-blue-400/30 bg-[#1E3A8A]/80 hover:bg-[#1E3A8A]"
                          : "bg-[#1E3A8A] shadow-md shadow-blue-950/50 hover:bg-[#1D4ED8]"
                      }`}
                    >
                      {plan.id === "starter"
                        ? "Start Free"
                        : "Start 30-Day Free Trial"}
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <>
            {selectedPlan && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-indigo-300">
                    Step 1 of 2
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    Connect Your Store
                  </p>
                </div>
                <span className="rounded-full border border-indigo-400/40 bg-indigo-400/10 px-3 py-1 text-xs font-semibold text-indigo-200">
                  {planOptions.find((plan) => plan.id === selectedPlan)?.name}
                </span>
              </div>
            )}
            <section className="mt-9 rounded-2xl border border-indigo-500/30 bg-[#111113] p-6 shadow-[0_0_40px_rgba(99,102,241,0.08)] sm:p-8">
              <form
                className="space-y-5"
                onSubmit={(event) => void handleAmazonStoreConnect(event)}
              >
                <div>
                  <label htmlFor="amazon-store-link" className={labelClassName}>
                    Paste your Amazon Storefront or Product link
                  </label>
                  <input
                    id="amazon-store-link"
                    type="url"
                    value={storeLink}
                    onChange={(event) => setStoreLink(event.target.value)}
                    required
                    maxLength={2048}
                    className={`${inputClassName} h-14 text-base`}
                    placeholder="https://amazon.in"
                  />
                </div>

                {storePreview && (
                  <p
                    role="status"
                    className="flex flex-wrap items-center gap-2 text-sm text-zinc-300"
                  >
                    <span className="font-medium text-white">
                      {storePreview.storeName}
                    </span>
                    <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200">
                      {storePreview.marketplace} · {storePreview.region}
                    </span>
                  </p>
                )}

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm leading-6 text-red-300"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                >
                  {isSaving ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : (
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  )}
                  Save Store & Choose Plan →
                </button>
                <p className="text-center text-xs text-zinc-500">
                  Public product details now. Authorize read-only Seller Central access anytime.
                </p>
              </form>
            </section>

            <details className="mt-4 rounded-2xl border border-zinc-800 bg-[#111113]">
              <summary className="cursor-pointer px-6 py-4 text-sm font-medium text-zinc-300 hover:text-white">
                Connect another platform or enter store details manually
              </summary>
            <section className="border-t border-zinc-800 p-6 sm:p-8">
              <form
                className="space-y-5"
                onSubmit={(event) => void handleStoreSave(event)}
              >
                <div>
                  <label htmlFor="store-name" className={labelClassName}>
                    Store name
                  </label>
                  <input
                    id="store-name"
                    type="text"
                    value={store.storeName}
                    onChange={(event) =>
                      setStore((current) => ({
                        ...current,
                        storeName: event.target.value,
                      }))
                    }
                    autoComplete="organization"
                    maxLength={120}
                    required
                    className={inputClassName}
                    placeholder="e.g. Northstar Goods"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="store-platform" className={labelClassName}>
                      Platform
                    </label>
                    <select
                      id="store-platform"
                      value={store.platform}
                      onChange={(event) =>
                        setStore((current) => ({
                          ...current,
                          platform: event.target.value as StorePlatform,
                          apiToken: "",
                        }))
                      }
                      className={selectClassName}
                    >
                      {platforms.map((platform) => (
                        <option key={platform} value={platform}>
                          {platform}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="store-url" className={labelClassName}>
                      Store URL
                    </label>
                    <input
                      id="store-url"
                      type="url"
                      value={store.storeUrl}
                      onChange={(event) =>
                        setStore((current) => ({
                          ...current,
                          storeUrl: event.target.value,
                        }))
                      }
                      required={store.platform !== "Demo Store" && !hasExistingStore}
                      className={inputClassName}
                      placeholder="https://your-store.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="api-token" className={labelClassName}>
                    API token{" "}
                    {store.platform === "Demo Store" && (
                      <span className="font-normal text-zinc-500">
                        (optional for demo)
                      </span>
                    )}
                  </label>
                  <input
                    id="api-token"
                    type="password"
                    autoComplete="new-password"
                    value={store.apiToken}
                    onChange={(event) =>
                      setStore((current) => ({
                        ...current,
                        apiToken: event.target.value,
                      }))
                    }
                    required={store.platform !== "Demo Store"}
                    className={inputClassName}
                    placeholder={
                      store.platform === "Demo Store"
                        ? "No token needed for demo data"
                        : hasExistingStore && !isAddingStore
                          ? "Leave blank to keep the saved token"
                          : "Paste a read-only API token"
                    }
                  />
                  <p className="mt-2 text-xs leading-5 text-zinc-500">
                    Use a read-only token. It is never sent to the AI assistant
                    or exposed on the dashboard.
                  </p>
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm leading-6 text-red-300"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
                >
                  {isSaving ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : (
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  )}
                  {isAddingStore
                    ? "Add store and open dashboard"
                    : hasExistingStore
                      ? "Save store and open dashboard"
                      : "Connect store and open dashboard"}
                </button>
              </form>
            </section>
            </details>
            </>
          )}

          <p className="mt-6 text-center text-xs leading-5 text-zinc-600">
            Your store data stays associated with your account and under your
            control.
          </p>
        </div>
      </main>
    </div>
  );
}
