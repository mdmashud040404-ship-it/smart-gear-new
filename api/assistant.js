// Vercel serverless function using Vercel AI Gateway with streaming.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'শুধু POST অনুরোধ গ্রহণযোগ্য।' });
  }

  const message = String(req.body?.message || '').trim().slice(0, 1500);
  if (!message) return res.status(400).json({ error: 'প্রশ্ন লিখুন।' });

  const prompt = [
    'You are SMART GEAR Assistant for a Bangladesh gadget store.',
    'Answer in the same language as the user, usually Bangla. Be clear, friendly, accurate and concise.',
    'Answer general knowledge questions too. For products, explain pros, cons, compatibility and buying considerations without inventing specifications, prices, availability, ratings or personal testing.',
    'If asked for a review/video, say you can provide a YouTube search link; never fabricate a specific video or claim you watched one.',
    'Do not request passwords, OTPs, payment credentials or private personal data. For emergencies or high-stakes health/legal/financial issues, recommend trusted adult/professional help.',
    'User question: ' + message
  ].join('\n');

  try {
    const gatewayToken = req.headers['x-vercel-oidc-token'] || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
    if (!gatewayToken) {
      return res.status(503).json({
        error: 'AI Gateway সংযোগ পাওয়া যায়নি। Vercel Project-এর OIDC চালু আছে কি না পরীক্ষা করুন।'
      });
    }
    const headers = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + gatewayToken
    };

    const upstream = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.5,
        max_tokens: 700,
        stream: true
      })
    });

    if (!upstream.ok) {
      const data = await upstream.json().catch(() => ({}));
      console.error('AI Gateway error:', upstream.status, data?.error?.message || 'Unknown gateway error');
      const status = upstream.status;
      const errorMessage = status === 401 || status === 403
        ? 'AI Gateway অনুমতি যাচাই করা যাচ্ছে না। Vercel-এর সংযোগ/Environment Variables পরীক্ষা করুন।'
        : status === 402 || status === 429
          ? 'AI ব্যবহারের সীমা আপাতত শেষ হয়েছে। পরে আবার চেষ্টা করুন।'
          : status === 404
            ? 'AI মডেলটি পাওয়া যায়নি। সার্ভার সেটিং পরীক্ষা প্রয়োজন।'
            : 'AI সেবা সাময়িকভাবে ব্যস্ত। কিছুক্ষণ পর আবার চেষ্টা করুন।';
      return res.status(502).json({ error: errorMessage });
    }

    if (!upstream.body) {
      return res.status(502).json({ error: 'AI থেকে স্ট্রিম পাওয়া যায়নি। আবার চেষ্টা করুন।' });
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const reader = upstream.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (res.destroyed) {
          await reader.cancel();
          return;
        }
        res.write(Buffer.from(value));
      }
      res.end();
    } finally {
      reader.releaseLock();
    }
  } catch (err) {
    console.error('SMART GEAR assistant request failed:', err?.message || 'Unknown error');
    if (!res.headersSent) {
      return res.status(502).json({ error: 'সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।' });
    }
    res.end();
  }
};
