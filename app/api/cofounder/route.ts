import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { mockStoreData } from "@/lib/mockStoreData";

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  error?: { message?: string };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getActiveGeminiModels(apiKey: string): Promise<string[]> {
  const preferred = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-2.5-flash",
    "gemini-2.0-flash",
  ];

  try {
    const listUrl = new URL(
      "v1beta/models",
      "https://" + "generativelanguage." + "googleapis.com"
    );
    listUrl.searchParams.set("key", apiKey);

    const res = await fetch(listUrl.toString());
    if (res.ok) {
      const data: unknown = await res.json();
      const models =
        isRecord(data) && Array.isArray(data.models) ? data.models : [];
      const liveFlashModels = models
        .filter(
          (
            model
          ): model is {
            name: string;
            supportedGenerationMethods: string[];
          } =>
            isRecord(model) &&
            typeof model.name === "string" &&
            Array.isArray(model.supportedGenerationMethods) &&
            model.supportedGenerationMethods.every(
              (method): method is string => typeof method === "string"
            ) &&
            model.supportedGenerationMethods.includes("generateContent") &&
            model.name.includes("flash") &&
            !model.name.includes("2.5-flash-lite") &&
            !model.name.includes("1.5")
        )
        .map((model) => model.name.replace("models/", ""));

      for (const m of liveFlashModels) {
        if (!preferred.includes(m)) {
          preferred.push(m);
        }
      }
    }
  } catch {
    // Proceed with preferred list
  }

  return preferred;
}

async function callGemini(prompt: string, jsonMode: boolean) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const models = await getActiveGeminiModels(apiKey);
  const errors: string[] = [];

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

    const data = (await res.json()) as GeminiResponse;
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
      errors.push(`${model}: ${data.error?.message || res.status}`);
    }
  }

  throw new Error(errors[0] || "All Gemini models failed.");
}

export async function POST(req: Request) {
  try {
    const requestBody: unknown = await req.json();
    if (!isRecord(requestBody)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const body = requestBody;
    const mode = typeof body.mode === "string" ? body.mode : "analyze";

    if (mode === "chat" && body.demo === true) {
      const messages = Array.isArray(body.messages)
        ? body.messages
            .filter(isRecord)
            .slice(-10)
            .map((message) => ({
              role: message.role === "assistant" ? "assistant" : "user",
              content:
                typeof message.content === "string"
                  ? message.content.slice(0, 1000)
                  : "",
            }))
            .filter((message) => message.content.length > 0)
        : [];
      if (!messages.length) {
        return NextResponse.json(
          { error: "Ask a question about the sample store to get started." },
          { status: 400 }
        );
      }

      const demoPrompt = `You are the Margin.os operator for a sample ecommerce store. Answer using only the supplied sample store data. Be concise and actionable, cite relevant products and exact numbers, and clearly label all amounts as Indian rupees (INR). For margin recommendations, prioritize the negative-margin product and explain that its listed unit cost already exceeds its selling price. Do not claim these are live or real customer metrics.
SAMPLE STORE DATA:
${JSON.stringify(mockStoreData)}
CONVERSATION:
${messages.map((message) => `${message.role}: ${message.content}`).join("\n")}`;
      const reply = await callGemini(demoPrompt, false);
      return NextResponse.json({ reply });
    }

    const authHeader = req.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) {
      return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    }

    const requestedStore = isRecord(body.store) ? body.store : {};
    const requestedStoreId =
      typeof requestedStore.id === "string" ? requestedStore.id : null;

    // Handle "Approve move" button
    if (mode === "apply") {
      return NextResponse.json({ applied: true });
    }

    // Fetch store overview + 6-in-1 diagnostics + SKU COGS
    const storeQuery = supabaseAdmin
      .from("store_integrations")
      .select("*")
      .eq("user_id", user.id);
    const diagnosticsQuery = supabaseAdmin
      .from("store_diagnostics")
      .select("report_type, summary_json")
      .eq("user_id", user.id);
    const skuQuery = supabaseAdmin
      .from("sku_master")
      .select("sku, cogs, lead_time_days")
      .eq("user_id", user.id)
      .limit(30);
    if (requestedStoreId) {
      storeQuery.eq("store_id", requestedStoreId);
      diagnosticsQuery.eq("store_id", requestedStoreId);
      skuQuery.eq("store_id", requestedStoreId);
    }
    const [{ data: store }, { data: diagnostics }, { data: skus }] =
      await Promise.all([storeQuery.maybeSingle(), diagnosticsQuery, skuQuery]);

    const contextBlock = `
STORE METRICS: ${store ? JSON.stringify(store) : "None yet"}
6-IN-1 CSV DIAGNOSTICS: ${diagnostics?.length ? JSON.stringify(diagnostics) : "No CSV uploaded yet"}
SKU COGS & LEAD TIMES: ${skus?.length ? JSON.stringify(skus) : "None entered yet"}
`;

    if (mode === "review-reply" || mode === "listing-seo") {
      const productDetails =
        typeof body.productDetails === "string" ? body.productDetails.trim() : "";
      if (!productDetails) {
        return NextResponse.json(
          { error: "Add review or product details to continue." },
          { status: 400 }
        );
      }

      if (mode === "review-reply") {
        const result = await callGemini(
          `You are a professional Amazon seller's customer support writer. Draft one concise, empathetic, policy-compliant public response to the customer's review. Do not promise refunds or request personal information. Use the product context if supplied. Return only the reply text.\nSTORE CONTEXT:\n${contextBlock}\nREVIEW AND PRODUCT DETAILS:\n${productDetails}`,
          false
        );
        return NextResponse.json({ result: result.trim() });
      }

      const rawResult = await callGemini(
        `You are an Amazon listing SEO specialist. Generate a compliant, readable listing from the product details. Return JSON with exactly these fields: "title" (SEO title), "bullets" (array of exactly 5 concise feature bullets), and "keywords" (space-separated backend search terms; no commas or repeated terms). Do not invent certifications, measurements, or claims absent from the source details.\nSTORE CONTEXT:\n${contextBlock}\nPRODUCT DETAILS:\n${productDetails}`,
        true
      );
      if (
        !isRecord(rawResult) ||
        typeof rawResult.title !== "string" ||
        !Array.isArray(rawResult.bullets) ||
        rawResult.bullets.length !== 5 ||
        !rawResult.bullets.every((bullet) => typeof bullet === "string") ||
        typeof rawResult.keywords !== "string"
      ) {
        throw new Error("The generated SEO listing did not contain all required fields.");
      }
      return NextResponse.json({
        result: {
          title: rawResult.title,
          bullets: rawResult.bullets,
          keywords: rawResult.keywords,
        },
      });
    }

    // Handle Margin.os assistant chat
    if (mode === "chat") {
      const history = Array.isArray(body.messages)
        ? body.messages
            .filter(isRecord)
            .map(
              (message) =>
                `${typeof message.role === "string" ? message.role : "unknown"}: ${
                  typeof message.content === "string" ? message.content : ""
                }`
            )
            .join("\n")
        : "";
      const chatPrompt = `You are the Margin.os operator for an Amazon FBA business. Use the seller's real store diagnostics below to answer concisely with specific SKUs, numbers, and actionable steps.\n${contextBlock}\nCONVERSATION:\n${history}`;
      const reply = await callGemini(chatPrompt, false);
      return NextResponse.json({ reply });
    }

    // Default: mode === "analyze" (Actionable Suggestions cards)
    const analyzePrompt = `You are the Margin.os operator for an e-commerce business. Based on this store and diagnostic data:\n${contextBlock}\nReturn ONLY a JSON object with a "suggestions" array of 3 actionable steps. Each object MUST have: "id" (string), "title" (string), "detail" (1-2 sentences citing real SKUs/numbers), and "impact" ("High" | "Medium").`;
    const result = await callGemini(analyzePrompt, true);
    const rawList = Array.isArray(result)
      ? result
      : isRecord(result) && Array.isArray(result.suggestions)
        ? result.suggestions
        : [];
    const suggestions = rawList.map((item, idx) => {
      const suggestion = isRecord(item) ? item : {};
      return {
        id: String(suggestion.id || `sug-${idx + 1}`),
        title: String(suggestion.title || "Optimize Store Performance"),
        detail: String(
          suggestion.detail ||
            suggestion.description ||
            "Review SKU margins and ad spend."
        ),
        impact: String(suggestion.impact || "High"),
      };
    });

    return NextResponse.json({ suggestions });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed." },
      { status: 500 }
    );
  }
}