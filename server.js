'use strict';
const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const startedAt = Date.now();
const metrics = { authenticatedRequests: 0, chatRequests: 0, lessonRequests: 0, feedbackRequests: 0 };
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));
app.use(express.static(__dirname, { dotfiles: 'ignore', etag: true, maxAge: '1h' }));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/api/config', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ ok: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY), supabaseUrl: process.env.SUPABASE_URL || '', supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '' });
});
app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'MUSAKI Artist Academy', uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000) }));
function bearer(req) { const m = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i); return m ? m[1].trim() : ''; }
async function supabaseUser(token) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) throw new Error('Supabase is not configured.');
  const r = await fetch(process.env.SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  return r.json();
}
async function requireSignedIn(req, res, next) {
  try {
    const token = bearer(req);
    if (!token) return res.status(401).json({ ok: false, error: 'Please sign in first.' });
    const user = await supabaseUser(token);
    if (!user?.id) return res.status(401).json({ ok: false, error: 'Your session has expired. Please sign in again.' });
    req.user = user; req.accessToken = token; metrics.authenticatedRequests++;
    next();
  } catch (e) { console.error('Auth verification:', e.message); res.status(503).json({ ok: false, error: 'Authentication service is temporarily unavailable.' }); }
}
function requireOwner(req, res, next) {
  const owner = (process.env.OWNER_EMAIL || '').trim().toLowerCase();
  const email = (req.user?.email || '').trim().toLowerCase();
  if (!owner) return res.status(503).json({ ok: false, error: 'OWNER_EMAIL is not configured on the server.' });
  if (!email || email !== owner) return res.status(403).json({ ok: false, error: 'Owner access only.' });
  next();
}
async function openAI(input, instructions, options = {}) {
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not configured on Render.');
  const payload = { model: 'gpt-4.1-mini', instructions, input, max_output_tokens: options.max_output_tokens || 1100 };
  const r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('OpenAI error:', data.error?.message || r.status); throw new Error(data.error?.message || 'AI service request failed.'); }
  const text = data.output_text || (data.output || []).flatMap(x => x.content || []).filter(x => x.type === 'output_text').map(x => x.text).join('\n');
  if (!text) throw new Error('The AI service returned an empty response.');
  return text;
}
function imageContent(image) { return typeof image === 'string' && /^data:image\/(png|jpeg|jpg|webp);base64,/.test(image) ? [{ type: 'input_image', image_url: image }] : []; }
async function supabaseAdmin(pathname, options = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured on the server.');
  const base = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  if (!base) throw new Error('SUPABASE_URL is not configured.');
  const response = await fetch(base + pathname, { ...options, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || data.hint || 'Supabase data request failed.');
  return data;
}
app.get('/api/owner/me', requireSignedIn, requireOwner, (req, res) => res.json({ ok: true, user: { id: req.user.id, email: req.user.email } }));
app.post('/api/chat', requireSignedIn, async (req, res) => {
  try {
    metrics.chatRequests++;
    const message = String(req.body?.message || '').trim();
    if (!message || message.length > 6000) return res.status(400).json({ ok: false, error: 'Enter a message under 6,000 characters.' });
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-12).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 3000) })) : [];
    const reply = await openAI(history.length ? history : message, 'You are MUSAKI Artist Academy, a patient and encouraging art teacher. Help with drawing, painting, composition, color theory, materials and creative practice. Give clear, practical answers. Reply in the language used by the learner. Do not claim to see an image unless one is provided.', { max_output_tokens: 900 });
    // Best-effort persistent transcript. The AI reply still works if optional DB sync is not configured.
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try { await supabaseAdmin('/rest/v1/chat_messages', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ user_id: req.user.id, user_email: req.user.email || null, role: 'user', content: message }, { user_id: req.user.id, user_email: req.user.email || null, role: 'assistant', content: reply }]) }); }
      catch (dbError) { console.error('Chat transcript persistence:', dbError.message); }
    }
    res.json({ ok: true, reply });
  } catch (e) { res.status(503).json({ ok: false, error: e.message }); }
});
app.post('/api/lesson', requireSignedIn, async (req, res) => {
  try {
    metrics.lessonRequests++;
    const b = req.body || {};
    const medium = String(b.medium || 'drawing').slice(0, 80), level = String(b.level || 'Beginner').slice(0, 50), goal = String(b.goal || 'general practice').slice(0, 500);
    const language = b.language === 'hi' ? 'Hindi' : 'English';
    const content = [{ type: 'input_text', text: `Create a personalized art lesson. Medium: ${medium}. Level: ${level}. Focus: ${goal}. Language: ${language}. Return valid JSON only with keys title, observation, steps (array of 5-8 short strings), practice, tips (array of 2-4 strings).` }, ...imageContent(b.image)];
    const raw = await openAI([{ role: 'user', content }], 'You are an expert, supportive art teacher. If a reference image is supplied, describe only visible art-relevant features. Never invent unseen details. Return valid JSON only.', { max_output_tokens: 1300 });
    let lesson; try { lesson = JSON.parse(raw.replace(/^```json\s*|```$/g, '').trim()); } catch { lesson = { title: `${medium} practice lesson`, steps: raw.split(/\n+/).filter(Boolean).slice(0, 8), practice: 'Practice one small section for 10 minutes.' }; }
    res.json({ ok: true, ai: true, lesson });
  } catch (e) { res.status(503).json({ ok: false, error: e.message }); }
});
app.post('/api/feedback', requireSignedIn, async (req, res) => {
  try {
    metrics.feedbackRequests++;
    const b = req.body || {};
    const content = [{ type: 'input_text', text: `Give kind, specific feedback on this artwork. Medium: ${String(b.medium || 'art').slice(0, 80)}. Artist note: ${String(b.note || '').slice(0, 600)}. Reply in ${b.language === 'hi' ? 'Hindi' : 'English'}. Include strengths, one improvement, and a next practice step.` }, ...imageContent(b.image)];
    const feedback = await openAI([{ role: 'user', content }], 'You are a constructive art teacher. Be respectful, specific, and encouraging. Do not judge the artist; discuss only the artwork.', { max_output_tokens: 800 });
    res.json({ ok: true, ai: true, feedback });
  } catch (e) { res.status(503).json({ ok: false, error: e.message }); }
});
app.get('/api/owner/analytics', requireSignedIn, requireOwner, (_req, res) => res.json({ ok: true, uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000), metrics: { ...metrics } }));
app.get('/api/owner/users', requireSignedIn, requireOwner, async (_req, res) => {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(503).json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not configured.' });
    const r = await fetch(process.env.SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/admin/users?page=1&per_page=100', { headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` } });
    const d = await r.json(); if (!r.ok) throw new Error(d.msg || d.message || 'Could not load users.');
    res.json({ ok: true, users: (d.users || []).map(u => ({ id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })) });
  } catch (e) { res.status(503).json({ ok: false, error: e.message }); }
});
app.get('/api/owner/chats', requireSignedIn, requireOwner, async (_req, res) => {
  try {
    const messages = await supabaseAdmin('/rest/v1/chat_messages?select=user_email,role,content,created_at&order=created_at.desc&limit=100');
    res.json({ ok: true, messages });
  } catch (e) { res.status(503).json({ ok: false, error: e.message }); }
});
app.use((req, res) => req.path.startsWith('/api/') ? res.status(404).json({ ok: false, error: 'API route not found.' }) : res.status(404).send('Page not found.'));
app.listen(PORT, () => console.log(`MUSAKI Artist Academy running on port ${PORT}`));
