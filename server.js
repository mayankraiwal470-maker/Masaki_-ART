const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: "12mb" }));
// Front-end files are kept in the repository root (no public/ folder needed).
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/index.html", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/manifest.webmanifest", (_req, res) => res.sendFile(path.join(__dirname, "manifest.webmanifest")));
app.get("/icon.svg", (_req, res) => res.sendFile(path.join(__dirname, "icon.svg")));
app.get("/sw.js", (_req, res) => res.sendFile(path.join(__dirname, "sw.js")));

const prompts = {
  en: {
    system: "You are a patient, encouraging art teacher. Analyze only visible art-relevant content in the supplied reference image. Give safe, age-appropriate art instruction. Return concise JSON with keys: title, observation, palette (array of strings), steps (array of strings), practice, tips (array of strings). Do not identify people or infer personal traits.",
    feedback: "You are a kind art teacher. Give constructive, specific, age-appropriate feedback on the student's artwork. Focus on technique, composition, values, color, and one manageable next step. Never judge the person's appearance or talent."
  },
  hi: {
    system: "आप एक धैर्यवान और प्रोत्साहित करने वाले आर्ट टीचर हैं। दी गई रेफरेंस इमेज में केवल दिखाई देने वाली कला-संबंधी चीज़ों का विश्लेषण करें। सुरक्षित, उम्र के अनुसार उपयुक्त निर्देश दें। संक्षिप्त JSON लौटाएँ: title, observation, palette (strings की array), steps (strings की array), practice, tips (strings की array)। लोगों की पहचान या निजी गुणों का अनुमान न लगाएँ।",
    feedback: "आप एक मददगार आर्ट टीचर हैं। विद्यार्थी की artwork पर तकनीक, composition, light/shadow, रंग और एक आसान अगला कदम बताते हुए रचनात्मक सुझाव दें। व्यक्ति के रूप या प्रतिभा का मूल्यांकन न करें।"
  }
};

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "Artist Academy" }));

app.post("/api/lesson", async (req, res) => {
  const { image, language = "en", medium = "watercolor", level = "Beginner", goal = "" } = req.body || {};
  if (!image || typeof image !== "string" || !image.startsWith("data:image/")) {
    return res.status(400).json({ error: "Please upload an image first." });
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.json({ ai: false, message: language === "hi"
      ? "AI मोड चालू करने के लिए सर्वर पर OPENAI_API_KEY जोड़ें। नीचे आपकी चुनी हुई जानकारी के आधार पर गाइड बनाई गई है।"
      : "For AI image analysis, add OPENAI_API_KEY to the server environment. A guided lesson is provided below based on your selections." });
  }
  try {
    const languageKey = language === "hi" ? "hi" : "en";
    const prompt = `${prompts[languageKey].system}\nCreate a ${medium} lesson for a ${level} learner. Learner's focus: ${goal || "general practice"}.`;
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: [{ role: "user", content: [
          { type: "input_text", text: prompt },
          { type: "input_image", image_url: image }
        ]}],
        max_output_tokens: 1200
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || "AI service could not create the lesson." });
    const output = (data.output || []).flatMap(item => item.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
    const cleaned = output.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try { return res.json({ ai: true, lesson: JSON.parse(cleaned) }); }
    catch { return res.json({ ai: true, text: output }); }
  } catch (err) {
    console.error("Lesson generation error:", err.message);
    return res.status(500).json({ error: "Could not reach the AI service. Please try again." });
  }
});

app.post("/api/feedback", async (req, res) => {
  const { image, language = "en", medium = "watercolor", note = "" } = req.body || {};
  if (!image || typeof image !== "string" || !image.startsWith("data:image/")) {
    return res.status(400).json({ error: "Please upload your artwork first." });
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.json({ ai: false, message: language === "hi"
      ? "AI feedback के लिए सर्वर पर OPENAI_API_KEY जोड़ें। फिलहाल नीचे दिए गए self-review points इस्तेमाल करें।"
      : "Add OPENAI_API_KEY to the server environment for AI feedback. Use the self-review checklist below for now." });
  }
  try {
    const languageKey = language === "hi" ? "hi" : "en";
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: [{ role: "user", content: [
          { type: "input_text", text: `${prompts[languageKey].feedback}\nMedium: ${medium}. Student note: ${note || "No note"}. Give 3 strengths to build on, 2 practical improvements, and 1 next exercise. Reply in ${languageKey === "hi" ? "Hindi" : "English"}.` },
          { type: "input_image", image_url: image }
        ]}],
        max_output_tokens: 800
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || "AI feedback is unavailable." });
    const output = (data.output || []).flatMap(item => item.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
    return res.json({ ai: true, feedback: output });
  } catch (err) {
    console.error("Feedback error:", err.message);
    return res.status(500).json({ error: "Could not reach the AI service. Please try again." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.listen(PORT, () => console.log(`Artist Academy running on port ${PORT}`));
