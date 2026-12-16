import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') inQuotes = !inQuotes;
    else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: { user } } = await supabaseAdmin.auth.getUser(token);
    if (!user) return NextResponse.json({ error: "Invalid user" }, { status: 401 });

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No CSV file provided" }, { status: 400 });

    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return NextResponse.json({ error: "CSV file appears empty" }, { status: 400 });
    }

    const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase());

    // Match standard Amazon Seller Central Business Report & Order Report columns
    const salesCol = headers.findIndex(
      (h) =>
        h.includes("ordered product sales") ||
        h.includes("item-price") ||
        h.includes("gross sales") ||
        h.includes("total")
    );
    const ordersCol = headers.findIndex(
      (h) =>
        h.includes("total order items") ||
        h.includes("units ordered") ||
        h.includes("quantity") ||
        h.includes("orders")
    );

    let totalSales = 0;
    let totalOrders = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVLine(lines[i]);
      if (salesCol !== -1 && cols[salesCol]) {
        const numeric = parseFloat(cols[salesCol].replace(/[^0-9.-]+/g, ""));
        if (!isNaN(numeric)) totalSales += numeric;
      }
      if (ordersCol !== -1 && cols[ordersCol]) {
        const count = parseInt(cols[ordersCol].replace(/[^0-9]+/g, ""), 10);
        if (!isNaN(count)) totalOrders += count;
      } else {
        totalOrders += 1; // Fallback: 1 row = 1 order in All Orders reports
      }
    }

    const { data: updated, error } = await supabaseAdmin
      .from("store_integrations")
      .upsert(
        {
          user_id: user.id,
          platform: "amazon",
          is_connected: true,
          gross_sales: Math.round(totalSales * 100) / 100,
          orders_count: totalOrders,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,platform" }
      )
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ success: true, integration: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}