import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function getActiveGeminiModels(apiKey: string): Promise<string[]> {
  const preferred = [
    process.env.GEMINI_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-flash",
  ].filter(Boolean) as string[];

  try {
    const listUrl = new URL(
      "v1beta/models",
      "https://" + "generativelanguage." + "googleapis.com"
    );
    listUrl.searchParams.set("key", apiKey);

    const res = await fetch(listUrl.toString());
    if (res.ok) {
      const data = await res.json();
      const liveFlashModels = (data.models || [])
        .filter(
          (m: any) =>
            m.supportedGenerationMethods?.includes("generateContent") &&
            typeof m.name === "string" &&
            m.name.includes("flash") &&
            !m.name.includes("2.5-flash-lite") &&
            !m.name.includes("1.5")
        )
        .map((m: any) => m.name.replace("models/", ""));

      for (const m of liveFlashModels) {
        if (!preferred.includes(m)) {
          preferred.push(m);
        }
      }
    }
  } catch {
    // Fall back to preferred list if model discovery fails
  }

  return preferred;
}

async function callGemini(prompt: string, jsonMode: boolean) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const models = await getActiveGeminiModels(apiKey);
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
          ...(jsonMode ? { responseMimeType: "application/json" } : {}),
          maxOutputTokens: 2048,
        },
      }),
    });

    const data = await res.json();
    if (res.ok) {
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        if (!jsonMode) return text;
        const cleanJson = text
          .replace(/^```json\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();
        return JSON.parse(cleanJson);
      }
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

    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) {
      return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    }

    const body = await req.json();
    const mode = body.mode || "analyze";

    // Handle "Approve move" button
    if (mode === "apply") {
      return NextResponse.json({ applied: true });
    }

    // Fetch store overview + 6-in-1 diagnostics + SKU COGS
    const [{ data: store }, { data: diagnostics }, { data: skus }] =
      await Promise.all([
        supabaseAdmin
          .from("store_integrations")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabaseAdmin
          .from("store_diagnostics")
          .select("report_type, summary_json")
          .eq("user_id", user.id),
        supabaseAdmin
          .from("sku_master")
          .select("sku, cogs, lead_time_days")
          .eq("user_id", user.id)
          .limit(30),
      ]);

    const contextBlock = `
STORE METRICS: ${store ? JSON.stringify(store) : "None yet"}
6-IN-1 CSV DIAGNOSTICS: ${diagnostics?.length ? JSON.stringify(diagnostics) : "No CSV uploaded yet"}
SKU COGS & LEAD TIMES: ${skus?.length ? JSON.stringify(skus) : "None entered yet"}
`;

    // Handle AI Co-Founder Chat
    if (mode === "chat") {
      const history = Array.isArray(body.messages)
        ? body.messages.map((m: any) => `${m.role}: ${m.content}`).join("\n")
        : "";
      const chatPrompt = `You are an elite Amazon FBA AI Co-Founder. Use the seller's real store diagnostics below to answer concisely with specific SKUs, numbers, and actionable steps.\n${contextBlock}\nCONVERSATION:\n${history}`;
      const reply = await callGemini(chatPrompt, false);
      return NextResponse.json({ reply });
    }

    // Default: mode === "analyze" (Actionable Suggestions cards)
    const analyzePrompt = `You are an expert e-commerce AI Co-Founder. Based on this store and diagnostic data:\n${contextBlock}\nReturn ONLY a JSON object with a "suggestions" array of 3 actionable steps. Each object MUST have: "id" (string), "title" (string), "detail" (1-2 sentences citing real SKUs/numbers), and "impact" ("High" | "Medium").`;
    const result = await callGemini(analyzePrompt, true);
    const rawList = Array.isArray(result) ? result : result?.suggestions || [];
    const suggestions = rawList.map((item: any, idx: number) => ({
      id: String(item.id || `sug-${idx + 1}`),
      title: String(item.title || "Optimize Store Performance"),
      detail: String(
        item.detail || item.description || "Review SKU margins and ad spend."
      ),
      impact: String(item.impact || "High"),
    }));

    return NextResponse.json({ suggestions });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "AI request failed." },
      { status: 500 }
    );
  }
}