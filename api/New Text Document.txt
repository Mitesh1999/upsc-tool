export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { query } = req.body;
  const key = process.env.TAVILY_API_KEY;
  if (!key) return res.json({ results: [], answer: "" });
  try {
    const r = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: key, query, search_depth: "advanced", max_results: 6, include_answer: true }),
    });
    const data = await r.json();
    res.json({ answer: data.answer || "", results: (data.results || []).map(r => ({ title: r.title, url: r.url, content: r.content?.slice(0, 400) })) });
  } catch {
    res.json({ results: [], answer: "" });
  }
}