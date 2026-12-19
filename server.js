const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "12mb" }));
const usage = { visits: 0, lessons: 0, feedback: 0, chats: 0 };

// MASAKI ART files are kept in the project root.
app.use(express.static(__dirname));

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/index.html", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

function getBearerToken(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

async function getSupabaseUser(accessToken) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const response = await fetch(
    `${supabaseUrl.replace(/\/$/, "")}/auth/v1/user`,
    {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) return null;
  return response.json();
}

async function requireSignedIn(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({
        ok: false,
        error: "Please sign in first.",
      });
    }

    const user = await getSupabaseUser(token);
    if (!user || !user.id) {
      return res.status(401).json({
        ok: false,
        error: "Your session is invalid or has expired. Please sign in again.",
      });
    }

    req.user = user;
    req.accessToken = token;
    usage.visits += 1;
    next();
  } catch (error) {
    console.error("Supabase authentication error:", error.message);
    res.status(500).json({
      ok: false,
      error: "Authentication service is temporarily unavailable.",
    });
  }
}

function requireOwner(req, res, next) {
  const ownerEmail = (process.env.OWNER_EMAIL || "").trim().toLowerCase();
  const userEmail = (req.user?.email || "").trim().toLowerCase();

  if (!ownerEmail) {
    return res.status(500).json({
      ok: false,
      error: "OWNER_EMAIL is not configured on the server.",
    });
  }

  if (!userEmail || userEmail !== ownerEmail) {
    return res.status(403).json({
      ok: false,
      error: "Owner access only.",
    });
  }

  next();
}

async function askOpenAI(instructions, input) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      instructions,
      input,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("OpenAI API error:", data);
    throw new Error(data.error?.message || "The AI service request failed.");
  }

  const outputText =
    data.output_text ||
    (Array.isArray(data.output)
      ? data.output
          .flatMap((item) => item.content || [])
          .filter((item) => item.type === "output_text")
          .map((item) => item.text)
          .join("\n")
      : "");

  return outputText || "Sorry, I could not prepare a response. Please try again.";
}

// Public browser configuration for Supabase Auth. The anon key is designed for browser use.
app.get("/api/config", (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
  res.set("Cache-Control", "no-store");
  res.json({
    ok: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl,
    supabaseAnonKey,
  });
});

// Basic status check.
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    app: "MASAKI ART",
    status: "running",
  });
});

// AI art lesson endpoint.
app.post("/api/lesson", requireSignedIn, async (req, res) => {
  usage.lessons += 1;
  try {
    const body = req.body || {};
    const topic =
      body.topic ||
      body.prompt ||
      body.subject ||
      body.message ||
      "Beginner drawing lesson";

    const level = body.level || body.skillLevel || "beginner";
    const language = body.language || "English";

    const answer = await askOpenAI(
      "You are MASAKI ART, a friendly and patient art teacher. " +
        "Teach step by step. Keep the lesson practical, encouraging, and suitable for the learner's level. " +
        "Use clear headings and short steps. Reply in the requested language.",
      `Create an art lesson about: ${topic}\nLearner level: ${level}\nLanguage: ${language}`
    );

    res.json({ ok: true, lesson: answer, response: answer });
  } catch (error) {
    console.error("Lesson error:", error.message);
    res.status(500).json({
      ok: false,
      error: "The lesson could not be created right now. Please try again.",
    });
  }
});

// Artwork feedback endpoint.
app.post("/api/feedback", requireSignedIn, async (req, res) => {
  usage.feedback += 1;
  try {
    const body = req.body || {};
    const description =
      body.description ||
      body.prompt ||
      body.message ||
      "Please give general drawing feedback.";

    const answer = await askOpenAI(
      "You are MASAKI ART, a kind and constructive art teacher. " +
        "Give specific, helpful feedback about composition, shapes, line quality, color, shading, and one or two next steps. " +
        "Be encouraging and do not be harsh.",
      `Give feedback on this artwork or description:\n${description}`
    );

    res.json({ ok: true, feedback: answer, response: answer });
  } catch (error) {
    console.error("Feedback error:", error.message);
    res.status(500).json({
      ok: false,
      error: "Artwork feedback is unavailable right now. Please try again.",
    });
  }
});


// Signed-in art-teacher chat endpoint.
app.post("/api/chat", requireSignedIn, async (req, res) => {
  try {
    const message = String(req.body?.message || "").trim().slice(0, 4000);
    const language = req.body?.language === "hi" ? "Hindi" : "English";
    if (!message) return res.status(400).json({ ok: false, error: "Message is required." });
    usage.chats += 1;
    const reply = await askOpenAI(
      "You are Artist Academy's friendly art teacher. Answer art-learning questions clearly and safely. Keep replies concise and practical. Reply in " + language + ".",
      message
    );
    res.json({ ok: true, reply });
  } catch (error) {
    console.error("Chat error:", error.message);
    res.status(503).json({ ok: false, error: "Chat service is unavailable. Check server AI configuration." });
  }
});

// Return the signed-in user's basic profile to the owner dashboard.
app.get("/api/owner/me", requireSignedIn, requireOwner, (req, res) => {
  res.json({
    ok: true,
    user: {
      id: req.user.id,
      email: req.user.email,
    },
  });
});

// Owner-only API area. Keep owner tools behind both Supabase sign-in
// and the OWNER_EMAIL check.
app.use("/api/owner", requireSignedIn, requireOwner);
app.get("/api/owner/analytics", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ ok: true, ...usage });
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ ok: false, error: "API route not found." });
  }
  res.status(404).send("Page not found.");
});

app.listen(PORT, () => {
  console.log(`MASAKI ART server is running on port ${PORT}`);
});
