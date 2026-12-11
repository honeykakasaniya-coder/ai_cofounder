import { NextResponse } from 'next/server';

const COFOUNDER_PROMPT = `
You are an expert e-commerce AI Co-Founder helping a store owner grow their business.
Analyze the store data provided below and return ONLY a valid JSON object:
{
  "suggestions": [
    {
      "title": "Short action headline",
      "impact": "Expected business benefit",
      "reason": "1-sentence explanation based on their store numbers",
      "actionType": "PRICING | MARKETING | INVENTORY | LISTING"
    }
  ],
  "reply": "Direct, practical co-founder advice answering the owner's message"
}
`;

async function callGeminiWithFallback(promptText: string) {
  const apiKey = process.env.GEMINI_API_KEY || '';
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  const baseUrl = 'https://googleapis.com';

  for (const model of models) {
    try {
      const endpoint = baseUrl + model + ':generateContent?key=' + apiKey;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return JSON.parse(text);
      }
    } catch (e) {
      console.warn('Model failed, trying fallback...');
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { storeName, platform, metrics, userMessage } = body;

    const fullPrompt = `${COFOUNDER_PROMPT}

Store Name: ${storeName || 'My Store'}
Platform: ${platform || 'Online Store'}
Live Metrics: ${JSON.stringify(metrics || { grossSales: 0, totalOrders: 0 })}
Owner Question: ${userMessage || 'Give me 3 actionable growth suggestions for this week.'}
`;

    const aiResponse = await callGeminiWithFallback(fullPrompt);

    if (!aiResponse) {
      return NextResponse.json({
        suggestions: [
          {
            title: 'AI servers are temporarily busy',
            impact: 'Retry in a few seconds',
            reason: 'Google Gemini is experiencing high demand. Click Refresh to try again.',
            actionType: 'LISTING',
          },
        ],
        reply: 'AI servers are temporarily busy—please click Refresh or send your message again.',
      });
    }

    return NextResponse.json(aiResponse);
  } catch (error) {
    return NextResponse.json(
      { suggestions: [], reply: 'Something went wrong analyzing your store.' },
      { status: 200 }
    );
  }
}