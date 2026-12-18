
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "12mb" }));
app.use(express.static(__dirname));

// Home page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    app: "MASAKI ART",
    status: "running"
  });
});

// OpenAI AI Teacher
app.post("/api/lesson", async (req, res) => {
  try {
    const { topic, level, language } = req.body;

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        ok: false,
        error: "OpenAI API key is missing"
      });
    }

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          instructions:
            "You are MASAKI ART, a friendly professional art teacher. Teach drawing and painting step by step.",
          input:
            `Teach me ${topic || "drawing"}.
             Level: ${level || "beginner"}.
             Language: ${language || "Hindi"}.`
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "AI request failed");
    }

    res.json({
      ok: true,
      lesson: data.output_text || "Please try again."
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      ok: false,
      error: "AI service error"
    });
  }
});

// Artwork Feedback
app.post("/api/feedback", async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        ok: false,
        error: "OpenAI API key is missing"
      });
    }

    const description =
      req.body.description || "My artwork";

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          instructions:
            "You are a kind art teacher. Give helpful feedback about drawing, colors, shading and composition.",
          input: description
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Feedback failed");
    }

    res.json({
      ok: true,
      feedback: data.output_text || "Try again."
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      ok: false,
      error: "Feedback service error"
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`MASAKI ART running on port ${PORT}`);
});

