import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const marketplaceDomains: Record<string, string> = {
  "amazon.ae": "AE",
  "amazon.ca": "NA",
  "amazon.co.jp": "JP",
  "amazon.co.uk": "EU",
  "amazon.com": "NA",
  "amazon.com.au": "FE",
  "amazon.com.be": "EU",
  "amazon.com.br": "NA",
  "amazon.com.mx": "NA",
  "amazon.com.tr": "EU",
  "amazon.de": "EU",
  "amazon.eg": "EU",
  "amazon.es": "EU",
  "amazon.fr": "EU",
  "amazon.in": "IN",
  "amazon.it": "EU",
  "amazon.nl": "EU",
  "amazon.pl": "EU",
  "amazon.sa": "EU",
  "amazon.se": "EU",
  "amazon.sg": "FE",
};

const sellerCentralHosts: Record<string, string> = {
  AE: "https://sellercentral.amazon.ae",
  EU: "https://sellercentral-europe.amazon.com",
  FE: "https://sellercentral.amazon.com.au",
  IN: "https://sellercentral.amazon.in",
  JP: "https://sellercentral.amazon.co.jp",
  NA: "https://sellercentral.amazon.com",
};

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const appId = process.env.AMAZON_APP_ID;

  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!supabaseUrl || !serviceRoleKey || !appId) {
    return NextResponse.json(
      { error: "Amazon authorization is not configured." },
      { status: 500 },
    );
  }

  try {
    const body: unknown = await request.json();
    const storeId =
      typeof body === "object" &&
      body !== null &&
      "storeId" in body &&
      typeof body.storeId === "string"
        ? body.storeId
        : "";
    if (!storeId) {
      return NextResponse.json({ error: "Store ID is required." }, { status: 400 });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: store, error: storeError } = await supabase
      .from("stores")
      .select("id, store_url, platform")
      .eq("id", storeId)
      .eq("user_id", user.id)
      .single();
    if (storeError || !store || store.platform !== "Amazon" || !store.store_url) {
      return NextResponse.json(
        { error: "The selected Amazon store could not be found." },
        { status: 404 },
      );
    }

    const storeUrl = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(store.store_url)
        ? store.store_url
        : `https://${store.store_url}`,
    );
    const hostname = storeUrl.hostname.toLowerCase().replace(/^www\./, "");
    const region = marketplaceDomains[hostname];
    const host = region ? sellerCentralHosts[region] : null;
    if (!host) {
      return NextResponse.json(
        { error: "The Amazon marketplace for this store is not supported." },
        { status: 400 },
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const redirectUri = new URL(
      "/api/integrations/amazon/callback",
      baseUrl,
    ).toString();
    const authorizationUrl = new URL(`${host}/apps/authorize/consent`);
    authorizationUrl.searchParams.set("application_id", appId);
    authorizationUrl.searchParams.set(
      "state",
      JSON.stringify({ userId: user.id, storeId, region }),
    );
    authorizationUrl.searchParams.set("redirect_uri", redirectUri);
    authorizationUrl.searchParams.set("version", "beta");
    console.info("Amazon SP-API authorization redirect_uri:", redirectUri);

    return NextResponse.json({ authorizationUrl: authorizationUrl.toString() });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not start Amazon authorization.",
      },
      { status: 500 },
    );
  }
}
