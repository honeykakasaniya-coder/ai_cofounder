import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function callGeminiWithFallback(prompt: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in Vercel environment variables.");
  }

 const models = ["gemini-3.0-flash", "gemini-3-flash-preview", "gemini-2.5-flash"];
  let lastError = "Unknown Gemini error";

  for (const model of models) {
    const endpoint = new URL(
      `v1beta/models/${model}:generateContent`,
      "https://" + "generativelanguage." + "googleapis.com"
    );
    endpoint.searchParams.set("key", apiKey);

    const res = await fetch(endpoint.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 2048,
        },
      }),
    });

    const data = await res.json();
    if (res.ok) {
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return JSON.parse(text);
    } else {
      lastError = data.error?.message || `HTTP ${res.status} on ${model}`;
    }
  }
  throw new Error(lastError);
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) {
      return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    }

    const { data: store } = await supabaseAdmin
      .from("store_integrations")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    const storeContext = store
      ? `Store Platform: ${store.platform || "Amazon"}, Gross Sales: ${store.gross_sales ?? 0}, Orders: ${store.orders_count ?? 0}`
      : "No store metrics uploaded yet.";

    const prompt = `You are an expert e-commerce AI Co-Founder. Based on this store data (${storeContext}), return ONLY a JSON object with a "suggestions" array of 3 actionable steps.
Each object inside "suggestions" MUST include ALL of these exact keys:
- "id": string (e.g. "sug-1")
- "title": string (short action headline)
- "description": string (concise 1-2 sentence explanation)
- "summary": string (same concise 1-2 sentence explanation)
- "impact": "High" | "Medium"
- "category": string (e.g. "Conversion", "Traffic", "Operations")
- "actionLabel": string (e.g. "Review Listing")`;

   const result = await callGeminiWithFallback(prompt);
    const rawList = Array.isArray(result) ? result : result?.suggestions || [];
    const suggestions = rawList.map((item: any, idx: number) => ({
      id: String(item.id || `sug-${idx + 1}`),
      title: String(item.title || "Optimize Store Performance"),
      detail: String(item.detail || item.description || item.summary || "Review store metrics to improve conversion."),
      impact: String(item.impact || "High"),
      category: String(item.category || "Growth"),
      actionLabel: String(item.actionLabel || "View Details"),
    }));

    return NextResponse.json({ suggestions });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Could not generate suggestions." },
      { status: 500 }
    );
  }
}