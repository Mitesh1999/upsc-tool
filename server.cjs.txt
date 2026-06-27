require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json({ limit: "20mb" }));

// ── Gemini proxy ──
app.post("/api/gemini", async (req, res) => {
  const { prompt, maxTokens = 2048, imageData, mimeType } = req.body;
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY not set in .env" });

  const parts = [];
  if (imageData && mimeType) parts.push({ inline_data: { mime_type: mimeType, data: imageData } });
  parts.push({ text: prompt });

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { maxOutputTokens: maxTokens, temperature: 0.4 },
        }),
      }
    );
    const data = await r.json();
    if (data.error) return res.status(400).json({ error: data.error.message });
    res.json({ text: data.candidates?.[0]?.content?.parts?.[0]?.text || "" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Tavily proxy ──
app.post("/api/tavily", async (req, res) => {
  const { query } = req.body;
  const key = process.env.TAVILY_API_KEY;
  if (!key) return res.json({ results: [], answer: "" });
  try {
    const r = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query,
        search_depth: "advanced",
        max_results: 6,
        include_answer: true,
      }),
    });
    const data = await r.json();
    res.json({
      answer: data.answer || "",
      results: (data.results || []).map((r) => ({
        title: r.title,
        url: r.url,
        content: r.content?.slice(0, 400),
      })),
    });
  } catch {
    res.json({ results: [], answer: "" });
  }
});

// ── Serve built frontend in production ──
app.use(express.static(path.join(__dirname, "dist")));
app.get("*", (_, res) => res.sendFile(path.join(__dirname, "dist", "index.html")));

app.listen(3001, () => console.log("✅ Server running at http://localhost:3001"));