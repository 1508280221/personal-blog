import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';

const COVER_COLORS = ['#0071e3', '#34c759', '#ff9500', '#ff3b30', '#af52de', '#5ac8fa', '#1d1d1f'];

// ---------- 简单 Markdown 渲染：标题/引用/列表/加粗/代码 ----------
function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>;
    return p;
  });
}
function Markdown({ text }) {
  const lines = (text || '').split('\n');
  const out = [];
  let list = null, code = null;
  const flushList = () => { if (list) { out.push(<ul key={out.length}>{list}</ul>); list = null; } };
  lines.forEach((line, i) => {
    if (line.trim().startsWith('```')) {
      if (code) { out.push(<pre key={i}><code>{code.join('\n')}</code></pre>); code = null; }
      else { flushList(); code = []; }
      return;
    }
    if (code) { code.push(line); return; }
    if (line.startsWith('## ')) { flushList(); out.push(<h2 key={i}>{renderInline(line.slice(3))}</h2>); }
    else if (line.startsWith('### ')) { flushList(); out.push(<h3 key={i}>{renderInline(line.slice(4))}</h3>); }
    else if (line.startsWith('> ')) { flushList(); out.push(<blockquote key={i}>{renderInline(line.slice(2))}</blockquote>); }
    else if (/^[-*] /.test(line)) { (list = list || []).push(<li key={i}>{renderInline(line.slice(2))}</li>); }
    else if (line.trim()) { flushList(); out.push(<p key={i}>{renderInline(line)}</p>); }
  });
  flushList();
  if (code) out.push(<pre key="code"><code>{code.join('\n')}</code></pre>);
  return <div className="content">{out}</div>;
}

const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });

export default function App() {
  const [view, setView] = useState({ name: 'home' }); // home | post | editor | about | drafts
  const [settings, setSettings] = useState({ blogName: '我的博客', author: '', bio: '' });
  const [toast, setToast] = useState('');

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2200); };
  const loadSettings = useCallback(() => api.getSettings().then(setSettings).catch(() => {}), []);
  useEffect(() => { loadSettings(); }, [loadSettings]);
  useEffect(() => { document.title = settings.blogName || '我的博客'; }, [settings.blogName]);

  return (
    <>
      <nav className="nav">
        <div className="nav-inner">
          <span className="logo" onClick={() => setView({ name: 'home' })}>{settings.blogName}</span>
          <div className="links">
            <span className={view.name === 'home' ? 'active' : ''} onClick={() => setView({ name: 'home' })}>文章</span>
            <span className={view.name === 'drafts' ? 'active' : ''} onClick={() => setView({ name: 'drafts' })}>草稿</span>
            <span className={view.name === 'about' ? 'active' : ''} onClick={() => setView({ name: 'about' })}>关于</span>
          </div>
          <div className="spacer" />
          <button className="btn" onClick={() => setView({ name: 'editor' })}>写文章</button>
        </div>
      </nav>

      <main className="wrap">
        {view.name === 'home' && (
          <Home settings={settings} onOpen={(id) => setView({ name: 'post', id })} />
        )}
        {view.name === 'drafts' && (
          <Home settings={settings} drafts onOpen={(id) => setView({ name: 'post', id })} />
        )}
        {view.name === 'post' && (
          <Post id={view.id}
            onBack={() => setView({ name: 'home' })}
            onEdit={(post) => setView({ name: 'editor', post })}
            showToast={showToast} />
        )}
        {view.name === 'editor' && (
          <Editor post={view.post}
            onDone={(post) => { showToast(post.status === 'draft' ? '草稿已保存' : '已发布'); setView({ name: 'post', id: post.id }); }}
            onCancel={() => setView({ name: 'home' })} />
        )}
        {view.name === 'about' && (
          <About settings={settings} onSaved={(s) => { setSettings(s); showToast('设置已保存'); }} />
        )}
      </main>

      <footer className="footer">{settings.blogName} · {settings.author}</footer>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

function Home({ settings, drafts, onOpen }) {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.categories().then(setCategories).catch(() => {});
    api.tags().then(setTags).catch(() => {});
  }, []);
  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      api.listPosts({ status: drafts ? 'draft' : 'published', category, tag, q })
        .then(setPosts).catch(() => setPosts([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q, category, tag, drafts]);

  return (
    <>
      <section className="hero">
        <h1>{drafts ? '草稿箱' : settings.blogName}</h1>
        <p>{drafts ? '尚未发布的文章。' : settings.bio}</p>
      </section>
      <div className="search">
        <span>🔍</span>
        <input placeholder="搜索文章" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips">
        <button className={`chip ${!category && !tag ? 'active' : ''}`}
          onClick={() => { setCategory(''); setTag(''); }}>全部</button>
        {categories.map((c) => (
          <button key={c} className={`chip ${category === c ? 'active' : ''}`}
            onClick={() => { setCategory(category === c ? '' : c); setTag(''); }}>{c}</button>
        ))}
        {tags.map((t) => (
          <button key={t} className={`chip ${tag === t ? 'active' : ''}`}
            onClick={() => { setTag(tag === t ? '' : t); setCategory(''); }}>#{t}</button>
        ))}
      </div>
      {loading ? <div className="empty">加载中…</div>
        : posts.length === 0 ? <div className="empty">{drafts ? '没有草稿。' : '还没有文章，点右上角「写文章」写下第一篇。'}</div>
        : (
          <div className="grid">
            {posts.map((p) => (
              <article key={p.id} className="card" onClick={() => onOpen(p.id)}>
                <div className="cover" style={{ background: p.coverColor }} />
                <div className="body">
                  <div className="meta">
                    {p.pinned && <span className="pin">置顶 · </span>}
                    {p.category} · {fmtDate(p.createdAt)}
                  </div>
                  <h2>{p.title}</h2>
                  {p.summary && <p className="summary">{p.summary}</p>}
                  {p.tags?.length > 0 && (
                    <div className="tags">{p.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
    </>
  );
}

function Post({ id, onBack, onEdit, showToast }) {
  const [post, setPost] = useState(null);
  useEffect(() => { api.getPost(id).then(setPost).catch(() => setPost(null)); }, [id]);
  if (!post) return <div className="empty">加载中…</div>;
  const remove = async () => {
    if (!confirm(`确定删除《${post.title}》吗？`)) return;
    await api.deletePost(id);
    showToast('已删除');
    onBack();
  };
  return (
    <article className="article">
      <div className="cover" style={{ background: post.coverColor }} />
      <h1>{post.title}</h1>
      <div className="meta">
        {post.pinned && <span className="pin">置顶 · </span>}
        {post.category} · {fmtDate(post.createdAt)}
        {post.status === 'draft' && ' · 草稿'}
        {post.tags?.map((t) => <span key={t} className="tag"> #{t}</span>)}
      </div>
      <Markdown text={post.content} />
      <div className="actions">
        <button className="btn ghost" onClick={onBack}>返回</button>
        <button className="btn" onClick={() => onEdit(post)}>编辑</button>
        <button className="btn danger" onClick={remove}>删除</button>
      </div>
    </article>
  );
}

function Editor({ post, onDone, onCancel }) {
  const [form, setForm] = useState({
    title: post?.title || '', category: post?.category || '',
    tags: (post?.tags || []).join(', '), summary: post?.summary || '',
    content: post?.content || '', coverColor: post?.coverColor || COVER_COLORS[0],
    pinned: !!post?.pinned,
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (status) => {
    if (!form.title.trim()) { alert('标题不能为空'); return; }
    setSaving(true);
    try {
      const data = { ...form, status };
      const saved = post ? await api.updatePost(post.id, data) : await api.createPost(data);
      onDone(saved);
    } catch (e) { alert(e.message); setSaving(false); }
  };

  return (
    <div className="form">
      <h1>{post ? '编辑文章' : '写文章'}</h1>
      <div>
        <label>标题</label>
        <input type="text" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="文章标题" />
      </div>
      <div className="row">
        <div>
          <label>分类</label>
          <input type="text" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="如：生活" />
        </div>
        <div>
          <label>标签（逗号分隔）</label>
          <input type="text" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="如：随笔, 旅行" />
        </div>
      </div>
      <div>
        <label>摘要</label>
        <input type="text" value={form.summary} onChange={(e) => set('summary', e.target.value)} placeholder="一句话介绍这篇文章" />
      </div>
      <div>
        <label>封面颜色</label>
        <div className="colors">
          {COVER_COLORS.map((c) => (
            <span key={c} className={`swatch ${form.coverColor === c ? 'active' : ''}`}
              style={{ background: c }} onClick={() => set('coverColor', c)} />
          ))}
        </div>
      </div>
      <div>
        <label>正文（支持 ## 标题、&gt; 引用、- 列表、**加粗**、`代码`）</label>
        <textarea value={form.content} onChange={(e) => set('content', e.target.value)} placeholder="开始写作…" />
      </div>
      <label className="check">
        <input type="checkbox" checked={form.pinned} onChange={(e) => set('pinned', e.target.checked)} />
        置顶这篇文章
      </label>
      <div className="actions" style={{ marginTop: 8 }}>
        <button className="btn ghost" onClick={onCancel}>取消</button>
        <button className="btn ghost" disabled={saving} onClick={() => save('draft')}>存草稿</button>
        <button className="btn" disabled={saving} onClick={() => save('published')}>发布</button>
      </div>
    </div>
  );
}

function About({ settings, onSaved }) {
  const [form, setForm] = useState(settings);
  useEffect(() => setForm(settings), [settings]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => onSaved(await api.saveSettings(form));
  return (
    <div className="form">
      <h1>关于</h1>
      <p style={{ fontSize: 19, lineHeight: 1.7 }}>
        你好，我是{settings.author || '作者'}。{settings.bio}
      </p>
      <div>
        <label>博客名称</label>
        <input type="text" value={form.blogName} onChange={(e) => set('blogName', e.target.value)} />
      </div>
      <div>
        <label>作者</label>
        <input type="text" value={form.author} onChange={(e) => set('author', e.target.value)} />
      </div>
      <div>
        <label>简介</label>
        <input type="text" value={form.bio} onChange={(e) => set('bio', e.target.value)} />
      </div>
      <div className="actions" style={{ marginTop: 8 }}>
        <button className="btn" onClick={save}>保存设置</button>
      </div>
    </div>
  );
}
