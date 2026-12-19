// Public, login-free SMART GEAR assistant. Keep GEMINI_API_KEY in Supabase Function Secrets.
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://smart-gear-new.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && origin !== "https://smart-gear-new.vercel.app") {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), {
      status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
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
      "You are SMART GEAR Assistant for a Bangladesh gadget store.",
      "Answer in the same language as the user, usually Bangla. Be clear, friendly, accurate and concise.",
      "Answer general knowledge questions too. For products, explain pros, cons, compatibility and buying considerations without inventing specifications, prices, availability, ratings or personal testing.",
      "If asked for a review/video, provide a YouTube search suggestion, never fabricate a specific video or claim you watched it.",
      "Do not request passwords, OTPs, payment credentials or private personal data. For emergencies or high-stakes health/legal/financial issues, recommend trusted adult/professional help.",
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
