/**
 * 个人博客后端
 * Node.js + Express + JSON 文件存储（data/db.json）
 * REST API 见根目录 README.md
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3001;
const DB_FILE = path.join(__dirname, 'data', 'db.json');

app.use(express.json({ limit: '2mb' }));

// CORS（前后端分离开发时前端在 5173 端口）
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ---------- 数据层 ----------
function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    const init = { posts: [], settings: { blogName: '我的博客', author: '作者', bio: '记录生活与思考。' } };
    fs.writeFileSync(DB_FILE, JSON.stringify(init, null, 2));
    return init;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}
function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const now = () => new Date().toISOString();
const normalizeTags = (t) =>
  Array.isArray(t) ? t.map((s) => String(s).trim()).filter(Boolean)
    : String(t || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean);

// ---------- 文章 API ----------
// GET /api/posts?status=published|draft|all&category=xx&tag=xx&q=关键词
app.get('/api/posts', (req, res) => {
  const { status = 'published', category, tag, q } = req.query;
  let posts = loadDB().posts.slice();
  if (status !== 'all') posts = posts.filter((p) => p.status === status);
  if (category) posts = posts.filter((p) => p.category === category);
  if (tag) posts = posts.filter((p) => (p.tags || []).includes(tag));
  if (q) {
    const kw = String(q).toLowerCase();
    posts = posts.filter((p) =>
      [p.title, p.summary, p.content, p.category, ...(p.tags || [])]
        .join(' ').toLowerCase().includes(kw));
  }
  posts.sort((a, b) =>
    (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
    new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json(posts);
});

app.get('/api/posts/:id', (req, res) => {
  const post = loadDB().posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: '文章不存在' });
  res.json(post);
});

app.post('/api/posts', (req, res) => {
  const b = req.body || {};
  if (!b.title || !String(b.title).trim())
    return res.status(400).json({ error: '标题不能为空' });
  const db = loadDB();
  const post = {
    id: crypto.randomUUID(),
    title: String(b.title).trim(),
    category: b.category || '未分类',
    tags: normalizeTags(b.tags),
    summary: b.summary || '',
    content: b.content || '',
    coverColor: b.coverColor || '#0071e3',
    pinned: !!b.pinned,
    status: b.status === 'draft' ? 'draft' : 'published',
    createdAt: now(),
    updatedAt: now(),
  };
  db.posts.unshift(post);
  saveDB(db);
  res.status(201).json(post);
});

app.put('/api/posts/:id', (req, res) => {
  const db = loadDB();
  const i = db.posts.findIndex((p) => p.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: '文章不存在' });
  const b = req.body || {};
  const post = db.posts[i];
  for (const k of ['title', 'category', 'summary', 'content', 'coverColor'])
    if (b[k] !== undefined) post[k] = b[k];
  if (b.tags !== undefined) post.tags = normalizeTags(b.tags);
  if (b.pinned !== undefined) post.pinned = !!b.pinned;
  if (b.status !== undefined) post.status = b.status === 'draft' ? 'draft' : 'published';
  post.updatedAt = now();
  saveDB(db);
  res.json(post);
});

app.delete('/api/posts/:id', (req, res) => {
  const db = loadDB();
  const before = db.posts.length;
  db.posts = db.posts.filter((p) => p.id !== req.params.id);
  if (db.posts.length === before) return res.status(404).json({ error: '文章不存在' });
  saveDB(db);
  res.json({ ok: true });
});

// ---------- 分类 / 标签 ----------
app.get('/api/categories', (req, res) => {
  const set = new Set(loadDB().posts.map((p) => p.category).filter(Boolean));
  res.json([...set]);
});
app.get('/api/tags', (req, res) => {
  const set = new Set(loadDB().posts.flatMap((p) => p.tags || []));
  res.json([...set]);
});

// ---------- 博客设置 ----------
app.get('/api/settings', (req, res) => res.json(loadDB().settings));
app.put('/api/settings', (req, res) => {
  const db = loadDB();
  const b = req.body || {};
  for (const k of ['blogName', 'author', 'bio'])
    if (b[k] !== undefined) db.settings[k] = String(b[k]);
  saveDB(db);
  res.json(db.settings);
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

// 生产部署：若前端已构建（frontend/dist 存在），后端直接托管静态文件
const dist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => console.log(`博客后端已启动：http://localhost:${PORT}`));
