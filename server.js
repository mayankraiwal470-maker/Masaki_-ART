
          
const express = require("express");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "12mb" }));

// Frontend files
app.use(express.static(__dirname));

app.get("/", (_req, res) =>
  res.sendFile(path.join(__dirname, "index.html"))
);

app.get("/index.html", (_req, res) =>
  res.sendFile(path.join(__dirname, "index.html"))
);

const prompts = {
  en: {
    system: "You are a patient, encouraging art teacher. Analyze only visible art-relevant content. Give safe, age-appropriate art instruction. Return concise JSON with title, observation, palette, steps, practice and tips. Do not identify people.",
    feedback: "You are a kind art teacher. Give constructive feedback on technique, composition, values, color and one manageable next step."
  },
  hi: {
    system: "आप एक धैर्यवान आर्ट टीचर हैं। दी गई इमेज में केवल कला से संबंधित चीजों का विश्लेषण करें। हिंदी में JSON लौटाएँ: title, observation, palette, steps, practice और tips।",
    feedback: "आप एक मददगार आर्ट टीचर हैं। विद्यार्थी की कला पर तकनीक, रंग, प्रकाश, छाया और सुधार के व्यावहारिक सुझाव दें।"
  }
};

function getToken(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : "";
}

async function getUser(req) {
  const token = getToken(req);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  if (!token || !url || !key) return null;

  const response = await fetch(
    url.replace(/\/$/, "") + "/auth/v1/user",
    {
      headers: {
        apikey: key,
        Authorization: "Bearer " + token
      }
    }
  );

  if (!response.ok) return null;
  return response.json();
}

async function requireLogin(req, res, next) {
  try {
    const user = await getUser(req);

    if (!user || !user.id) {
      return res.status(401).json({
        ok: false,
        error: "Please login first."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: "Authentication service error."
    });
  }
}

// Owner session helpers
function signOwnerSession(email) {
  const payload = Buffer.from(JSON.stringify({
    email,
    expires: Date.now() + 8 * 60 * 60 * 1000
  })).toString("base64url");

  const signature = crypto
    .createHmac("sha256", process.env.OWNER_SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  return payload + "." + signature;
}

function verifyOwnerSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)masaki_owner=([^;]+)/);

  if (!match || !process.env.OWNER_SESSION_SECRET) return false;

  try {
    const [payload, signature] = decodeURIComponent(match[1]).split(".");
    if (!payload || !signature) return false;

    const expected = crypto
      .createHmac("sha256", process.env.OWNER_SESSION_SECRET)
      .update(payload)
      .digest("base64url");

    const a = Buffer.from(signature);
    const b = Buffer.from(expected);

    if (a.length !== b.length ||
        !crypto.timingSafeEqual(a, b)) return false;

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    );

    return data.email ===
      (process.env.OWNER_EMAIL || "").toLowerCase() &&
      data.expires > Date.now();

  } catch {
    return false;
  }
}

function requireOwner(req, res, next) {
  if (!verifyOwnerSession(req)) {
    return res.status(403).json({
      ok: false,
      error: "Owner access denied."
    });
  }
  next();
}

// Health
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    app: "MASAKI ART",
    status: "running"
  });
});

// Logged-in user
app.get("/api/auth/me", requireLogin, (req, res) => {
  res.json({
    ok: true,
    user: {
      id: req.user.id,
      email: req.user.email
    }
  });
});

// Owner login verification
app.post("/api/owner/verify",
  requireLogin,
  (req, res) => {
    const ownerEmail =
      (process.env.OWNER_EMAIL || "").trim().toLowerCase();

    const email = (req.user.email || "").toLowerCase();
    const code = String(req.body.securityCode || "");
    const expectedCode = String(
      process.env.OWNER_SECURITY_CODE || ""
    );

    if (!ownerEmail || !expectedCode ||
        !process.env.OWNER_SESSION_SECRET) {
      return res.status(500).json({
        ok: false,
        error: "Owner security settings are missing."
      });
    }

    const a = Buffer.from(code);
    const b = Buffer.from(expectedCode);

    if (email !== ownerEmail ||
        a.length !== b.length ||
        !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({
        ok: false,
        error: "Incorrect owner credentials."
      });
    }

    const session = signOwnerSession(ownerEmail);

    res.setHeader(
      "Set-Cookie",
      "masaki_owner=" + encodeURIComponent(session) +
      "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800"
    );

    res.json({
      ok: true,
      message: "Owner login successful."
    });
  }
);

// Owner dashboard
app.get("/api/owner/me", requireOwner, (req, res) => {
  res.json({
    ok: true,
    owner: process.env.OWNER_EMAIL
  });
});

// Owner logout
app.post("/api/owner/logout", (_req, res) => {
  res.setHeader(
    "Set-Cookie",
    "masaki_owner=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
  );

  res.json({ ok: true, message: "Owner logged out." });
});

// AI Art Lesson
app.post("/api/lesson", async (req, res) => {
  const {
    image,
    language = "en",
    medium = "watercolor",
    level = "Beginner",
    goal = ""
  } = req.body || {};

  if (!image || typeof image !== "string" ||
      !image.startsWith("data:image/")) {
    return res.status(400).json({
      error: "Please upload an image first."
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.json({
      ai: false,
      message: "Please configure OPENAI_API_KEY on Render."
    });
  }

  try {
    const lang = language === "hi" ? "hi" : "en";

    const prompt =
      prompts[lang].system +
      ` Create a ${medium} lesson for a ${level} learner. Focus: ${goal || "general practice"}.`;

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.OPENAI_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          input: [{
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              { type: "input_image", image_url: image }
            ]
          }],
          max_output_tokens: 1200
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "AI lesson failed."
      });
    }

    const output = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    const cleaned = output
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    try {
      return res.json({
        ai: true,
        lesson: JSON.parse(cleaned)
      });
    } catch {
      return res.json({
        ai: true,
        text: output
      });
    }

  } catch (error) {
    console.error("Lesson error:", error.message);
    res.status(500).json({
      error: "AI lesson service unavailable."
    });
  }
});

// Artwork Feedback
app.post("/api/feedback", async (req, res) => {
  const {
    image,
    language = "en",
    medium = "watercolor",
    note = ""
  } = req.body || {};

  if (!image || typeof image !== "string" ||
      !image.startsWith("data:image/")) {
    return res.status(400).json({
      error: "Please upload your artwork first."
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.json({
      ai: false,
      message: "Please configure OPENAI_API_KEY."
    });
  }

  try {
    const lang = language === "hi" ? "hi" : "en";

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.OPENAI_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          input: [{
            role: "user",
            content: [
              {
                type: "input_text",
                text: prompts[lang].feedback +
                  ` Medium: ${medium}. Note: ${note}. Reply in ${lang === "hi" ? "Hindi" : "English"}.`
              },
              { type: "input_image", image_url: image }
            ]
          }],
          max_output_tokens: 800
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "Feedback failed."
      });
    }

    const output = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    res.json({
      ai: true,
      feedback: output
    });

  } catch (error) {
    console.error("Feedback error:", error.message);
    res.status(500).json({
      error: "Feedback service unavailable."
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log("MASAKI ART running on port " + PORT);
});
