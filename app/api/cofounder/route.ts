type StoreContext = { name: string; platform: string; url?: string | null };
type Message = { role: "user" | "assistant"; content: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function getStoreContext(v: unknown): StoreContext | null {
  if (!isRecord(v)) return null;
  const { name, platform, url } = v;
  if (
    typeof name !== "string" || !name.trim() ||
    typeof platform !== "string" ||
    !["Shopify", "WooCommerce", "Amazon", "Demo Store"].includes(platform)
  ) return null;
  return { name: name.trim().slice(0, 120), platform, ...(typeof url === "string" ? { url: url.slice(0, 300) } : {}) };
}

function getMetrics(v: unknown) {
  return isRecord(v) ? v : null;
}

function getMessages(v: unknown): Message[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > 12) return null;
  const out: Message[] = [];
  for (const item of v) {
    if (!isRecord(item) || (item.role !== "user" && item.role !== "assistant") || typeof item.content !== "string" || !item.content.trim()) return null;
    out.push({ role: item.role, content: item.content.trim().slice(0, 2000) });
  }
  return out;
}

async function authenticate(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return false;
  const res = await fetch(`${url.replace(/\/+$/, "")}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return res.ok;
}

async function requestAI(systemPrompt: string, messages: Message[], jsonResponse = false) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return { response: Response.json({ error: "Add GEMINI_API_KEY in .env.local and restart." }, { status: 503 }), content: null };
  }

  const models = [process.env.GEMINI_MODEL, "gemini-2.5-flash", "gemini-3.8-flash", "gemini-3-flash", "gemini-2.5-flash"].filter((m): m is string => Boolean(m));
  const contents = messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const generationConfig: Record<string, unknown> = { temperature: 0.4, maxOutputTokens: 4096 };
  if (jsonResponse) generationConfig.responseMimeType = "application/json";

  const proto = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
  const host = ["generativelanguage", "googleapis", "com"].join(".");
  let response: Response | null = null;

  for (const model of models) {
    const endpoint = `${proto}${host}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents, generationConfig }),
      cache: "no-store",
    });
    if (response.status !== 404) break;
  }

  if (!response || !response.ok) {
    const errText = response ? await response.text().catch(() => "") : "";
    return { response: Response.json({ error: `Gemini error (${response?.status ?? 502}): ${errText.slice(0, 180)}` }, { status: 502 }), content: null };
  }

  const result: unknown = await response.json();
  const text = isRecord(result) && Array.isArray(result.candidates) && isRecord(result.candidates[0]) &&
    isRecord(result.candidates[0].content) && Array.isArray(result.candidates[0].content.parts) &&
    isRecord(result.candidates[0].content.parts[0]) && typeof result.candidates[0].content.parts[0].text === "string"
    ? result.candidates[0].content.parts[0].text : null;

  if (!text) {
    return { response: Response.json({ error: "Unexpected response from Gemini." }, { status: 502 }), content: null };
  }
  return { response: null, content: text };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) return Response.json({ error: "Invalid JSON object." }, { status: 400 });
    body = parsed;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  try {
    if (!(await authenticate(request))) return Response.json({ error: "Sign in to use the AI co-founder." }, { status: 401 });
  } catch {
    return Response.json({ error: "Could not verify account with Supabase." }, { status: 503 });
  }

  const store = getStoreContext(body.store);
  if (!store) return Response.json({ error: "A valid store is required." }, { status: 400 });

  if (body.mode === "apply") {
    if (store.platform !== "Demo Store") return Response.json({ error: "Live store changes are not enabled yet." }, { status: 501 });
    return Response.json({ applied: true, message: "Demo action approved." });
  }

  if (body.mode === "chat") {
    const messages = getMessages(body.messages);
    if (!messages) return Response.json({ error: "A user message is required." }, { status: 400 });
    const res = await requestAI(`You are a practical AI co-founder helping operate ${store.name} on ${store.platform}. Be concise.`, messages);
    return res.response ?? Response.json({ reply: res.content });
  }

  if (body.mode === "analyze") {
    const metrics = getMetrics(body.metrics);
    if (!metrics) return Response.json({ error: "Valid metrics are required." }, { status: 400 });
    const res = await requestAI(
      "You are an ecommerce operations analyst. Return only a JSON object with a `suggestions` array of 3 items, each with `title`, `detail`, and `impact` strings.",
      [{ role: "user", content: JSON.stringify({ store, metrics }) }],
      true,
    );
    if (res.response) return res.response;
    try {
      const cleaned = (res.content ?? "").replace(/```json\s*|```\s*/gi, "").trim();
      const parsed = JSON.parse(cleaned);
      if (!isRecord(parsed) || !Array.isArray(parsed.suggestions)) throw new Error("Bad JSON");
      const suggestions = parsed.suggestions.slice(0, 3).map((item) => {
        if (!isRecord(item) || typeof item.title !== "string" || typeof item.detail !== "string" || typeof item.impact !== "string") throw new Error("Bad item");
        return { id: crypto.randomUUID(), title: item.title.slice(0, 120), detail: item.detail.slice(0, 500), impact: item.impact.slice(0, 120) };
      });
      return Response.json({ suggestions });
    } catch {
      return Response.json({ error: "Invalid JSON from Gemini. Click Refresh to retry." }, { status: 502 });
    }
  }

  return Response.json({ error: "Invalid mode." }, { status: 400 });
}

