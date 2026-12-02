type StoreContext = {
  name: string;
  platform: string;
  url?: string | null;
};

type Message = {
  role: "user" | "assistant";
  content: string;
};

type RequestBody = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getStoreContext(value: unknown): StoreContext | null {
  if (!isRecord(value)) {
    return null;
  }

  const { name, platform, url } = value;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof platform !== "string" ||
    !["Shopify", "WooCommerce", "Amazon", "Demo Store"].includes(platform) ||
    (url !== undefined && url !== null && typeof url !== "string")
  ) {
    return null;
  }

  return {
    name: name.trim().slice(0, 120),
    platform,
    ...(typeof url === "string" ? { url: url.slice(0, 300) } : {}),
  };
}

function getMetrics(value: unknown) {
  if (!isRecord(value)) {
    return null;
  }

  const entries = Object.entries(value);
  if (
    entries.length > 20 ||
    entries.some(
      ([key, item]) =>
        key.length > 60 ||
        (typeof item !== "number" &&
          typeof item !== "string" &&
          typeof item !== "boolean"),
    )
  ) {
    return null;
  }

  return value;
}

function getMessages(value: unknown): Message[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 12) {
    return null;
  }

  const messages: Message[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      (item.role !== "user" && item.role !== "assistant") ||
      typeof item.content !== "string" ||
      !item.content.trim() ||
      item.content.length > 2000
    ) {
      return null;
    }

    messages.push({ role: item.role, content: item.content.trim() });
  }
  return messages;
}

async function authenticate(request: Request) {
  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!accessToken || !supabaseUrl || !supabaseAnonKey) {
    return false;
  }

  const response = await fetch(
    `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/user`,
    {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    },
  );
  return response.ok;
}

async function requestAI(
  systemPrompt: string,
  messages: Message[],
  jsonResponse = false,
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      response: Response.json(
        { error: "AI is not configured. Add OPENAI_API_KEY on the server." },
        { status: 503 },
      ),
      content: null,
    };
  }

  const body: Record<string, unknown> = {
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    temperature: 0.4,
  };
  if (jsonResponse) {
    body.response_format = { type: "json_object" };
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    return {
      response: Response.json(
        { error: "The AI service could not complete the request." },
        { status: 502 },
      ),
      content: null,
    };
  }

  const result: unknown = await response.json();
  if (
    !isRecord(result) ||
    !Array.isArray(result.choices) ||
    !isRecord(result.choices[0]) ||
    !isRecord(result.choices[0].message) ||
    typeof result.choices[0].message.content !== "string"
  ) {
    return {
      response: Response.json(
        { error: "The AI service returned an unexpected response." },
        { status: 502 },
      ),
      content: null,
    };
  }

  return { response: null, content: result.choices[0].message.content };
}

export async function POST(request: Request) {
  let body: RequestBody;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) {
      return Response.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }
    body = parsed;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  try {
    if (!(await authenticate(request))) {
      return Response.json({ error: "Sign in to use the AI co-founder." }, { status: 401 });
    }
  } catch {
    return Response.json(
      { error: "Could not verify your account with Supabase." },
      { status: 503 },
    );
  }

  if (body.mode === "apply") {
    const store = getStoreContext(body.store);
    if (!store || !isRecord(body.suggestion)) {
      return Response.json({ error: "A store and suggestion are required." }, { status: 400 });
    }
    if (store.platform !== "Demo Store") {
      return Response.json(
        {
          error:
            "Live store changes are not enabled yet. Connect a platform write integration before applying changes.",
        },
        { status: 501 },
      );
    }
    return Response.json({
      applied: true,
      message: "Demo action approved. No external store was changed.",
    });
  }

  const store = getStoreContext(body.store);
  if (!store) {
    return Response.json({ error: "A valid store is required." }, { status: 400 });
  }

  if (body.mode === "chat") {
    const messages = getMessages(body.messages);
    if (!messages || messages[messages.length - 1].role !== "user") {
      return Response.json({ error: "A user message is required." }, { status: 400 });
    }

    const result = await requestAI(
      `You are a practical AI co-founder helping operate ${store.name}, an ecommerce store on ${store.platform}. Be concise and transparent. Do not claim access to live inventory, orders, customer records, or performance unless metrics are included in the user's context. Never ask for API secrets.`,
      messages,
    );
    if (result.response) {
      return result.response;
    }
    return Response.json({ reply: result.content });
  }

  if (body.mode === "analyze") {
    const metrics = getMetrics(body.metrics);
    if (!metrics) {
      return Response.json({ error: "Valid store metrics are required." }, { status: 400 });
    }

    const result = await requestAI(
      "You are an ecommerce operations analyst. Return only a JSON object with a `suggestions` array of 3 items. Each item must have `title` (short), `detail` (one or two sentences), and `impact` (a concise measurable or directional outcome). Base every item only on the supplied data; when live platform metrics are unavailable, recommend setup and measurement improvements, never invent performance. Do not include destructive or irreversible steps.",
      [
        {
          role: "user",
          content: JSON.stringify({ store, metrics }),
        },
      ],
      true,
    );
    if (result.response) {
      return result.response;
    }

    try {
      const parsed: unknown = JSON.parse(result.content ?? "");
      if (!isRecord(parsed) || !Array.isArray(parsed.suggestions)) {
        throw new Error("Missing suggestions.");
      }

      const suggestions = parsed.suggestions.slice(0, 3).map((item) => {
        if (
          !isRecord(item) ||
          typeof item.title !== "string" ||
          typeof item.detail !== "string" ||
          typeof item.impact !== "string"
        ) {
          throw new Error("Invalid suggestion.");
        }
        return {
          id: crypto.randomUUID(),
          title: item.title.slice(0, 120),
          detail: item.detail.slice(0, 500),
          impact: item.impact.slice(0, 120),
        };
      });

      if (suggestions.length !== 3) {
        throw new Error("Expected three suggestions.");
      }
      return Response.json({ suggestions });
    } catch {
      return Response.json(
        { error: "The AI service returned invalid suggestions. Please try again." },
        { status: 502 },
      );
    }
  }

  return Response.json(
    { error: "Mode must be 'chat', 'analyze', or 'apply'." },
    { status: 400 },
  );
}
