import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const configured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
const supabase = configured
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

async function requireUser(req, res, next) {
  if (!supabase) return res.status(503).json({ error: "Server authentication is not configured." });
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Please sign in." });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: "Your session is invalid. Please sign in again." });
  req.user = data.user;
  next();
}

function requireOwner(req, res, next) {
  const ownerEmail = (process.env.OWNER_EMAIL || "").trim().toLowerCase();
  const email = (req.user.email || "").trim().toLowerCase();
  if (!ownerEmail || !email || email !== ownerEmail) {
    return res.status(403).json({ error: "Owner access only." });
  }
  next();
}

app.get("/api/health", (_req, res) => res.json({ ok: true, authConfigured: configured }));

app.post("/api/presence", requireUser, async (req, res) => {
  const { error } = await supabase.from("user_presence").upsert({
    user_id: req.user.id,
    email: req.user.email,
    last_seen: new Date().toISOString()
  }, { onConflict: "user_id" });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

app.get("/api/owner/check", requireUser, requireOwner, (_req, res) => res.json({ isOwner: true }));

app.get("/api/owner/analytics", requireUser, requireOwner, async (_req, res) => {
  const { data, error } = await supabase.from("user_presence").select("user_id,email,last_seen");
  if (error) return res.status(400).json({ error: error.message });
  const cutoff = Date.now() - 5 * 60 * 1000;
  const active = (data || []).filter(x => new Date(x.last_seen).getTime() >= cutoff).length;
  res.json({ totalSeen: (data || []).length, activeNow: active, users: data || [] });
});

app.get("/api/chat", requireUser, async (req, res) => {
  const { data, error } = await supabase.from("academy_messages")
    .select("id,user_id,email,message,created_at").order("created_at", { ascending: true }).limit(100);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ messages: data || [] });
});

app.post("/api/chat", requireUser, async (req, res) => {
  const message = String(req.body?.message || "").trim().slice(0, 2000);
  if (!message) return res.status(400).json({ error: "Write a message first." });
  const { data, error } = await supabase.from("academy_messages").insert({
    user_id: req.user.id, email: req.user.email, message
  }).select("id,user_id,email,message,created_at").single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ message: data });
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(port, () => console.log(`MUSAKI Artist Academy listening on ${port}`));
