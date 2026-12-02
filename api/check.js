const WORDS = {"ಮನೆ":"house","ಮರ":"tree","ಹೂವು":"flower","ಸೂರ್ಯ":"sun","ಕಾರು":"car","ಮೀನು":"fish","ಆನೆ":"elephant","ಹಕ್ಕಿ":"bird","ಪುಸ್ತಕ":"book","ಮೊಬೈಲ್":"mobile phone","ಗಡಿಯಾರ":"clock","ಚಂದ್ರ":"moon"};

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const { word, image } = req.body || {};
  const en = WORDS[word];
  if (!en || typeof image !== "string" || image.length > 1500000) return res.status(400).json({ error: "bad request" });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "nokey", detail: "GEMINI_API_KEY not set" });
  const prompt = `A student had 20 seconds to sketch this object: "${word}" (Kannada), meaning "${en}". Look at the attached drawing and judge it. Reply with ONLY JSON: {"score": integer 0-10 (0 = blank or unrelated scribble, 5 = vaguely recognisable, 10 = clearly this object), "guess": what the drawing looks like, in Kannada, 1-3 words, "feedback": one short encouraging sentence in Kannada}`;
  const models = [process.env.GEMINI_MODEL, "gemini-2.5-flash", "gemini-3.8-flash", "gemini-2.5-flash-lite"].filter(Boolean);
  let last = "";
  for (const model of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: "image/png", data: image } }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      if (!r.ok) { last = model + " " + r.status; continue; }
      const d = await r.json();
      const t = (d.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("") || "{}";
      return res.status(200).json(JSON.parse(t));
    } catch (e) { last = model + " " + String(e).slice(0, 80); }
  }
  return res.status(502).json({ error: "all models failed", detail: last });
};
