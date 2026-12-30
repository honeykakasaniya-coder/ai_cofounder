import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type DailyMetric = Record<string, unknown> & {
  date?: string;
  day?: string;
  period?: string;
  grossSales?: number | string;
  gross_sales?: number | string;
  sales?: number | string;
  revenue?: number | string;
  adSpend?: number | string;
  ad_spend?: number | string;
  costOfGoods?: number | string;
  cost_of_goods?: number | string;
  cogs?: number | string;
  shippingCost?: number | string;
  shipping_cost?: number | string;
};

type DigestResult = {
  userId: string;
  status: "sent" | "failed";
  error?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getYesterdayInIndia() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return new Date(Date.UTC(year, month - 1, day - 1))
    .toISOString()
    .slice(0, 10);
}

function getDailyMetrics(value: unknown): DailyMetric[] {
  if (Array.isArray(value)) {
    return value.filter(isRecord) as DailyMetric[];
  }
  if (isRecord(value)) {
    return Object.entries(value)
      .filter((entry): entry is [string, Record<string, unknown>] =>
        isRecord(entry[1]),
      )
      .map(([date, metric]) => ({ date, ...metric }));
  }
  return [];
}

function getMetricDate(metric: DailyMetric) {
  return String(metric.date ?? metric.day ?? metric.period ?? "").slice(0, 10);
}

function amount(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatRupees(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 500 },
    );
  }

  const authorization = request.headers.get("authorization");
  const providedSecret =
    request.headers.get("x-cron-secret") ||
    (authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length)
      : null);
  if (providedSecret !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const whatsappToken = process.env.WHATSAPP_TOKEN;
  const whatsappPhoneId = process.env.WHATSAPP_PHONE_ID;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Supabase service credentials are not configured." },
      { status: 500 },
    );
  }
  if (!whatsappToken || !whatsappPhoneId) {
    return NextResponse.json(
      { error: "WhatsApp Cloud API credentials are not configured." },
      { status: 500 },
    );
  }

  try {
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, plan_tier, whatsapp_number")
      .in("plan_tier", ["growth", "scale"])
      .not("whatsapp_number", "is", null);

    if (profilesError) throw profilesError;

    const yesterday = getYesterdayInIndia();
    const results: DigestResult[] = [];

    for (const profile of profiles || []) {
      const { data: integrations, error: integrationsError } = await supabase
        .from("store_integrations")
        .select("gross_sales, daily_metrics, daily_sales, sales_data, daily_data")
        .eq("user_id", profile.id);
      if (integrationsError) throw integrationsError;

      const { data: skus, error: skuError } = await supabase
        .from("sku_master")
        .select("sku, title, sales, ad_spend")
        .eq("user_id", profile.id);
      if (skuError) throw skuError;

      const { data: costs, error: costsError } = await supabase
        .from("product_costs")
        .select("cost_of_goods, shipping_cost")
        .eq("user_id", profile.id);
      if (costsError) throw costsError;

      const { data: inventory, error: inventoryError } = await supabase
        .from("store_diagnostics")
        .select("summary_json")
        .eq("user_id", profile.id)
        .eq("report_type", "inventory")
        .order("uploaded_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (inventoryError) throw inventoryError;

      const yesterdayMetrics = (integrations || []).flatMap((integration) =>
        [
          integration.daily_metrics,
          integration.daily_sales,
          integration.sales_data,
          integration.daily_data,
        ]
          .flatMap(getDailyMetrics)
          .filter((metric) => getMetricDate(metric) === yesterday),
      );
      const yesterdaySales = yesterdayMetrics.reduce(
        (total, metric) =>
          total +
          amount(
            metric.grossSales ??
              metric.gross_sales ??
              metric.sales ??
              metric.revenue,
          ),
        0,
      );
      const hasYesterdayData = yesterdayMetrics.length > 0;
      const adSpendFromDailyMetrics = yesterdayMetrics.some(
        (metric) => metric.adSpend !== undefined || metric.ad_spend !== undefined,
      );
      const adSpend = adSpendFromDailyMetrics
        ? yesterdayMetrics.reduce(
            (total, metric) =>
              total + amount(metric.adSpend ?? metric.ad_spend),
            0,
          )
        : (skus || []).reduce(
            (total, sku) => total + amount(sku.ad_spend),
            0,
          );
      const costsFromDailyMetrics = yesterdayMetrics.some(
        (metric) =>
          metric.costOfGoods !== undefined ||
          metric.cost_of_goods !== undefined ||
          metric.cogs !== undefined ||
          metric.shippingCost !== undefined ||
          metric.shipping_cost !== undefined,
      );
      const totalCosts = costsFromDailyMetrics
        ? yesterdayMetrics.reduce(
            (total, metric) =>
              total +
              amount(
                metric.costOfGoods ?? metric.cost_of_goods ?? metric.cogs,
              ) +
              amount(metric.shippingCost ?? metric.shipping_cost),
            0,
          )
        : (costs || []).reduce(
            (total, cost) =>
              total +
              amount(cost.cost_of_goods) +
              amount(cost.shipping_cost),
            0,
          );
      const netProfit = hasYesterdayData
        ? yesterdaySales - totalCosts - adSpend
        : null;

      const topSku = [...(skus || [])].sort(
        (first, second) => amount(second.sales) - amount(first.sales),
      )[0];
      const inventorySummary = isRecord(inventory?.summary_json)
        ? inventory.summary_json
        : {};
      const stockoutRisks = Array.isArray(inventorySummary.stockoutRisks)
        ? inventorySummary.stockoutRisks.filter(isRecord).slice(0, 3)
        : [];
      const lowStockLine =
        stockoutRisks.length > 0
          ? stockoutRisks
              .map((risk) => {
                const sku = String(risk.sku || "SKU");
                const available = amount(risk.available);
                const daysOfCover = amount(risk.daysOfCover);
                return `• ${sku}: ${available} available, ${daysOfCover} days of cover`;
              })
              .join("\n")
          : "• No low-stock warnings";

      const message = [
        "🌅 *Margin.os Morning Digest*",
        `• *Yesterday's Net Profit:* ${
          netProfit === null
            ? "Not available (no dated sales data)"
            : formatRupees(netProfit)
        }`,
        `• *Top SKU:* ${
          topSku
            ? `${topSku.title || topSku.sku} (${formatRupees(amount(topSku.sales))} sales)`
            : "No SKU sales data"
        }`,
        "*Low Stock Warnings:*",
        lowStockLine,
      ].join("\n");
      const recipient = String(profile.whatsapp_number).replace(/\D/g, "");
      if (!recipient) {
        results.push({
          userId: profile.id,
          status: "failed",
          error: "WhatsApp number is invalid.",
        });
        continue;
      }

      const whatsappResponse = await fetch(
        `https://graph.facebook.com/v23.0/${whatsappPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${whatsappToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: recipient,
            type: "text",
            text: { body: message },
          }),
        },
      );

      results.push({
        userId: profile.id,
        status: whatsappResponse.ok ? "sent" : "failed",
        ...(!whatsappResponse.ok
          ? { error: `WhatsApp API returned HTTP ${whatsappResponse.status}.` }
          : {}),
      });
    }

    const failed = results.filter((result) => result.status === "failed").length;
    return NextResponse.json(
      {
        success: failed === 0,
        sent: results.length - failed,
        failed,
        results,
      },
      { status: failed > 0 ? 502 : 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send daily digest.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  if (
    !isRecord(body) ||
    typeof body.webhookUrl !== "string" ||
    typeof body.storeName !== "string" ||
    !body.storeName.trim() ||
    body.storeName.length > 120
  ) {
    return NextResponse.json(
      { error: "A Slack webhook URL and store name are required." },
      { status: 400 },
    );
  }

  let webhookUrl: URL;
  try {
    webhookUrl = new URL(body.webhookUrl);
  } catch {
    return NextResponse.json(
      { error: "A valid Slack webhook URL is required." },
      { status: 400 },
    );
  }

  if (
    webhookUrl.protocol !== "https:" ||
    webhookUrl.hostname !== "hooks.slack.com"
  ) {
    return NextResponse.json(
      { error: "Only Slack incoming webhook URLs are supported." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `Margin.os test alert for ${body.storeName.trim()}. Your Slack connection is working.`,
      }),
      redirect: "error",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Slack returned HTTP ${response.status}.` },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the Slack webhook." },
      { status: 502 },
    );
  }
}
