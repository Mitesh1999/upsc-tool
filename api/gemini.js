export default async function handler(req, res) {
  if (req.method !== POST) return res.status(405).json({ error Method not allowed });
  const { prompt, maxTokens = 2048, imageData, mimeType } = req.body;
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error GEMINI_API_KEY not set });
  const parts = [];
  if (imageData && mimeType) parts.push({ inline_data { mime_type mimeType, data imageData } });
  parts.push({ text prompt });
  try {
    const r = await fetch(`httpsgenerativelanguage.googleapis.comv1betamodelsgemini-1.5-flashgenerateContentkey=${key}`, {
      method POST,
      headers { Content-Type applicationjson },
      body JSON.stringify({ contents [{ parts }], generationConfig { maxOutputTokens maxTokens, temperature 0.4 } }),
    });
    const data = await r.json();
    if (data.error) return res.status(400).json({ error data.error.message });
    res.json({ text data.candidates.[0].content.parts.[0].text   });
  } catch (e) {
    res.status(500).json({ error e.message });
  }
}