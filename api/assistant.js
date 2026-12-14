// Vercel serverless function. Keep GEMINI_API_KEY in Vercel Environment Variables.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'শুধু POST অনুরোধ গ্রহণযোগ্য।' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI এখনো চালু হয়নি। সাইটের মালিককে Vercel-এ GEMINI_API_KEY সেট করতে হবে।' });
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
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.5, maxOutputTokens: 700 } })
    });
    const data = await response.json();
    if (!response.ok) {
      console.error('Gemini API error:', response.status, data?.error?.message || 'Unknown provider error');
      const status = response.status;
      const errorMessage = status === 401 || status === 403
        ? 'AI API Key যাচাই করা যাচ্ছে না। Vercel-এর GEMINI_API_KEY সেটিং পরীক্ষা করুন।'
        : status === 429
          ? 'AI ব্যবহারের সীমা আপাতত শেষ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : status === 404
            ? 'AI মডেলটি পাওয়া যায়নি। সার্ভার সেটিং পরীক্ষা প্রয়োজন।'
            : 'AI সেবা সাময়িকভাবে ব্যস্ত। কিছুক্ষণ পর আবার চেষ্টা করুন।';
      return res.status(502).json({ error: errorMessage });
    }
    const answer = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (!answer) return res.status(502).json({ error: 'AI থেকে উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।' });
    return res.status(200).json({ answer });
  } catch (err) {
    console.error('SMART GEAR assistant request failed:', err?.message || 'Unknown error');
    return res.status(502).json({ error: 'সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।' });
  }
};