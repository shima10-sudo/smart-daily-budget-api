/**
 * Vercel Serverless Function — Claude AI Proxy
 * File location: api/chat.js
 *
 * Vercel Free Plan includes:
 * - 100GB bandwidth/month
 * - 100,000 function invocations/month
 * - Zero cold start on hobby plan
 * - HTTPS automatically
 *
 * DEPLOY STEPS:
 * 1. Upload this entire folder to GitHub
 * 2. Go to vercel.com → sign in with GitHub → Import repo
 * 3. Add environment variable: ANTHROPIC_API_KEY = your key
 * 4. Deploy → get URL like https://smart-daily-budget-api.vercel.app
 */

export default async function handler(req, res) {

  // CORS headers — required for Android WebView requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userPrompt, financialContext } = req.body;

  // Validate
  if (!userPrompt || typeof userPrompt !== 'string') {
    return res.status(400).json({ error: 'userPrompt is required' });
  }
  if (userPrompt.length > 1000) {
    return res.status(400).json({ error: 'Message too long' });
  }

  // API key from Vercel environment variables — never in the app
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server not configured. Contact support.' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001', // fastest + cheapest Claude model
        max_tokens: 400,
        system: `You are a friendly expert personal finance advisor in the Smart Daily Budget mobile app.
${financialContext || ''}
Give concise, personalized, actionable advice. Be warm and encouraging. Under 150 words. Use 1-2 emojis max.`,
        messages: [
          { role: 'user', content: userPrompt }
        ]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[Claude Error]', response.status, data);
      return res.status(500).json({ error: data.error?.message || 'AI error. Try again.' });
    }

    const reply = data.content?.[0]?.text;
    if (!reply) {
      return res.status(500).json({ error: 'Empty response from AI.' });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error('[Proxy Error]', error);
    return res.status(500).json({ error: 'Connection failed. Try again.' });
  }
}