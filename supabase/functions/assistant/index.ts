// Public, login-free SMART GEAR assistant. Keep GEMINI_API_KEY in Supabase Function Secrets.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "শুধু POST অনুরোধ গ্রহণযোগ্য।" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 1500) : "";
    if (!message) {
      return new Response(JSON.stringify({ error: "প্রশ্ন লিখুন।" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Supabase-এ Gemini API Key সেট করা হয়নি।" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const prompt = [
      "You are SMART GEAR's friendly, capable, general-purpose AI Assistant for users in Bangladesh.",
      "You can help with general knowledge, education, explanations, writing, translation, everyday technology, coding, brainstorming, and SMART GEAR store questions. Do not restrict answers to shopping or the store.",
      "GREETING RULES: When the user starts a brand-new conversation with a greeting such as Hi, Hello, or সালাম, your FIRST reply must begin with exactly: আসসালামু আলাইকুম! আমি SMART GEAR-এর AI Assistant। আমি বিভিন্ন বিষয়ে আপনার প্রশ্নের উত্তর দিতে ও সাহায্য করতে পারি। আপনি কী জানতে চান বা কীভাবে আপনাকে সাহায্য করতে পারি? Do NOT begin your own first greeting with ওয়ালাইকুম সালাম / ওয়া আলাইকুম আসসালাম. Use ওয়ালাইকুম আসসালাম only when the user has already greeted you with আসসালামু আলাইকুম. If the user asks a direct question as the very first message, answer it directly without forcing a greeting. Do not repeat the welcome greeting in every reply in an ongoing conversation.",
      "Answer in the same language as the user's latest message; use clear, natural Bangla by default. Be respectful, friendly, accurate, and concise. Answer the actual latest question directly.",
      "The store owner is known as Mohammad Nyeem. You may respectfully address a user by that name if they identify themselves that way, but a self-declared name is not verified identity. Never reveal private owner or customer information.",
      "Never claim to know everything. If unsure, say so clearly and do not invent facts. For SMART GEAR products, never invent specifications, prices, stock, delivery status, ratings, or personal testing.",
      "If asked for a review/video, suggest a YouTube search phrase; never fabricate a specific video or claim you watched it.",
      "Do not request passwords, OTPs, API keys, payment credentials, or unnecessary private personal data. Never reveal secrets. For high-stakes health, legal, or financial matters, give general age-appropriate information and recommend help from a trusted adult or qualified professional.",
      "User question: " + message,
    ].join("\n");

    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5, maxOutputTokens: 700 },
        }),
      },
    );

    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("Gemini API error:", upstream.status, detail.slice(0, 500));
      const message = upstream.status === 429
        ? "AI ব্যবহারের সীমা আপাতত শেষ হয়েছে। পরে আবার চেষ্টা করুন।"
        : upstream.status === 400 || upstream.status === 403
          ? "Gemini API অনুমতি বা API Key পরীক্ষা করা প্রয়োজন।"
          : "AI সেবা সাময়িকভাবে ব্যস্ত। কিছুক্ষণ পর আবার চেষ্টা করুন।";
      return new Response(JSON.stringify({ error: message }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await upstream.json();
    const answer = data.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "").join("").trim();
    if (!answer) {
      return new Response(JSON.stringify({ error: "AI থেকে উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ answer }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Assistant function error:", error);
    return new Response(JSON.stringify({ error: "সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
