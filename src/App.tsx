import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft, ArrowUpRight, Camera, Check, ChevronDown, Image as ImageIcon,
  LoaderCircle, LockKeyhole, LogOut, MoreHorizontal, Pencil, Plus, Send,
  ShieldCheck, Sparkles, Trash2, Upload, Video, X,
} from "lucide-react";

type Post = {
  id: string;
  content: string;
  mediaUrl: string | null;
  mediaType: "image" | "video" | null;
  status: "published" | "draft";
  createdAt: string;
};

const avatar = "/images/avatar.svg";
const tokenKey = "shiguang-admin-token";
const timeAgo = (date: string) => {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (mins < 60) return `${mins} 分钟前`;
  if (mins < 1440) return `${Math.floor(mins / 60)} 小时前`;
  return `${Math.floor(mins / 1440)} 天前`;
};

export default function App() {
  const isAdminPath = window.location.pathname.startsWith("/admin");
  return isAdminPath ? <AdminApp /> : <FeedApp />;
}

function FeedApp() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    try {
      const response = await fetch("/api/posts");
      if (!response.ok) throw new Error("内容加载失败，请稍后重试");
      const body = await response.json() as { posts: Post[]; nextCursor: string | null };
      setPosts(body.posts);
      setNextCursor(body.nextCursor);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "内容加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/posts?cursor=${encodeURIComponent(nextCursor)}`);
      if (!response.ok) throw new Error("加载更多内容失败，请重试");
      const body = await response.json() as { posts: Post[]; nextCursor: string | null };
      setPosts((current) => [...current, ...body.posts]);
      setNextCursor(body.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载更多内容失败");
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="拾光首页">
          <span className="brand-mark"><Sparkles size={18} strokeWidth={2.2} /></span>
          <span>拾光<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-right">
          <span className="topbar-caption">把日子过成喜欢的样子</span>
          <a className="avatar-link" href="/admin" title="管理后台"><img src={avatar} alt="用户头像" /></a>
        </div>
      </header>

      <main className="feed-layout">
        <aside className="welcome-panel">
          <div className="welcome-eyebrow"><span className="live-dot" /> 记录正在发生的美好</div>
          <h1>每一刻，<br />都值得被<span>收藏。</span></h1>
          <p>分享今天的小确幸，也看看朋友眼里的世界。</p>
          <div className="welcome-foot">
            <div className="avatar-stack">
              <img src={avatar} alt="" />
              <span className="stack-avatar stack-peach">林</span>
              <span className="stack-avatar stack-blue">周</span>
              <span className="stack-count">+12</span>
            </div>
            <span>加入大家的日常</span>
          </div>
          <div className="welcome-flower">✳</div>
        </aside>

        <section className="feed-column" aria-label="动态信息流">
          <div className="section-heading">
            <div><span className="section-kicker">FRIENDS & MOMENTS</span><h2>朋友动态</h2></div>
            <button className="sort-button" type="button">最新动态 <ChevronDown size={15} /></button>
          </div>
          <div className="story-row" aria-label="最近分享">
            <div className="story-card story-own"><div className="story-avatar own-avatar"><img src={avatar} alt="" /><span className="story-plus"><Plus size={13} /></span></div><span>我的一天</span></div>
            <div className="story-card"><div className="story-avatar ring-peach"><span className="story-emoji">🌻</span></div><span>小林同学</span></div>
            <div className="story-card"><div className="story-avatar ring-green"><span className="story-emoji">🍃</span></div><span>阿周</span></div>
            <div className="story-card"><div className="story-avatar ring-lilac"><span className="story-emoji">☕</span></div><span>一颗栗子</span></div>
          </div>

          <div className="compose-card">
            <img className="compose-avatar" src={avatar} alt="" />
            <a href="/admin" className="compose-prompt">今天有什么新鲜事？</a>
            <a href="/admin" className="compose-action" aria-label="发布动态"><Plus size={20} /></a>
          </div>

          {loading && <div className="state-card"><LoaderCircle className="spin" size={22} />正在收集美好瞬间…</div>}
          {!loading && error && <div className="state-card state-error">{error}<button onClick={() => void loadPosts()}>重试</button></div>}
          {!loading && !error && posts.length === 0 && <div className="state-card empty-state"><span>🌱</span><strong>这里还很安静</strong><span>第一条动态，等你来分享。</span></div>}
          <div className="post-list">
            {posts.map((post, index) => (
              <article className="post-card" key={post.id}>
                <div className="post-head">
                  <div className={`post-avatar post-avatar-${index % 3}`}><img src={avatar} alt="" /></div>
                  <div className="post-author"><strong>拾光朋友</strong><span>{timeAgo(post.createdAt)} <span className="privacy-dot">·</span> <span className="privacy-label">公开</span></span></div>
                  <button className="icon-button" aria-label="更多操作" type="button"><MoreHorizontal size={21} /></button>
                </div>
                <p className="post-copy">{post.content}</p>
                {post.mediaUrl && post.mediaType === "image" && <img className="post-media" src={post.mediaUrl} alt="分享的照片" loading="lazy" />}
                {post.mediaUrl && post.mediaType === "video" && <video className="post-media" src={post.mediaUrl} controls preload="metadata" />}
                <div className="post-note"><span className="tiny-heart">✦</span> 分享于拾光 · 留住日常的点点滴滴</div>
              </article>
            ))}
          </div>
          {!loading && posts.length > 0 && nextCursor && <button className="load-more" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore && <LoaderCircle className="spin" size={15} />}{loadingMore ? "正在加载…" : "加载更多动态"}</button>}
          {!loading && posts.length > 0 && !nextCursor && <div className="feed-end"><span /> 今天的分享就到这里 <span /></div>}
        </section>

        <aside className="right-rail">
          <div className="quote-card"><span className="quote-mark">“</span><p>生活不是等待风暴过去，而是学会在雨中跳舞。</p><span className="quote-by">— Vivian Greene</span><div className="quote-sun">☼</div></div>
          <div className="rail-note"><span className="rail-note-icon"><Camera size={17} /></span><div><strong>留住今天</strong><p>小小的记录，都是以后会想念的时光。</p></div></div>
          <footer className="rail-footer">关于我们　·　隐私　·　帮助<br />© 2025 拾光日常</footer>
        </aside>
      </main>
      <nav className="mobile-nav"><a className="nav-active" href="/"><Sparkles size={19} /><span>动态</span></a><a href="/admin"><Plus size={19} /><span>发布</span></a><a href="/admin"><ShieldCheck size={19} /><span>管理</span></a></nav>
    </div>
  );
}

function AdminApp() {
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) ?? "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<"published" | "draft">("published");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const api = useCallback(async (url: string, init: RequestInit = {}) => {
    const response = await fetch(url, {
      ...init,
      headers: { ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${token}`, ...init.headers },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { error?: string };
      throw new Error(body.error ?? "请求失败");
    }
    return response.status === 204 ? null : response.json();
  }, [token]);

  const loadAdminPosts = useCallback(async () => {
    if (!token) return;
    try {
      const result = await api("/api/admin/posts") as { posts: Post[] };
      setPosts(result.posts);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "加载失败");
      if (e instanceof Error && e.message.includes("登录")) signOut();
    }
  }, [api, token]);

  function signOut() {
    localStorage.removeItem(tokenKey);
    setToken("");
    setPosts([]);
  }

  useEffect(() => { void loadAdminPosts(); }, [loadAdminPosts]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const body = await response.json() as { token?: string; error?: string };
      if (!response.ok || !body.token) throw new Error(body.error ?? "登录失败");
      localStorage.setItem(tokenKey, body.token);
      setToken(body.token);
      setPassword("");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "登录失败");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(post: Post) {
    setEditingId(post.id);
    setContent(post.content);
    setMediaUrl(post.mediaUrl);
    setMediaType(post.mediaType);
    setStatus(post.status);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setContent("");
    setMediaUrl(null);
    setMediaType(null);
    setStatus("published");
  }

  async function uploadMedia(file?: File) {
    if (!file) return;
    const data = new FormData();
    data.append("file", file);
    setBusy(true);
    setMessage("");
    try {
      const result = await api("/api/admin/media", { method: "POST", body: data }) as { url: string; type: "image" | "video" };
      setMediaUrl(result.url);
      setMediaType(result.type);
      setMessage("上传成功，可以发布了。");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "上传失败");
    } finally {
      setBusy(false);
    }
  }

  async function savePost(event: FormEvent) {
    event.preventDefault();
    if (!content.trim()) return setMessage("先写下一段分享吧。");
    setBusy(true);
    setMessage("");
    try {
      const payload = JSON.stringify({ content, mediaUrl, mediaType, status });
      await api(editingId ? `/api/admin/posts/${editingId}` : "/api/admin/posts", {
        method: editingId ? "PATCH" : "POST", body: payload,
      });
      setMessage(editingId ? "修改已保存。" : "分享已发布。");
      resetForm();
      await loadAdminPosts();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function removePost(post: Post) {
    if (!window.confirm("确定删除这条分享吗？此操作无法撤销。")) return;
    try {
      await api(`/api/admin/posts/${post.id}`, { method: "DELETE" });
      setPosts((current) => current.filter((item) => item.id !== post.id));
      setMessage("内容已删除。");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "删除失败");
    }
  }

  if (!token) {
    return (
      <div className="admin-login-page">
        <a className="back-home" href="/"><ArrowLeft size={17} /> 回到拾光</a>
        <form className="login-card" onSubmit={(event) => void login(event)}>
          <div className="login-emblem"><LockKeyhole size={23} /></div>
          <span className="section-kicker">SHIGUANG STUDIO</span>
          <h1>欢迎回来</h1>
          <p className="login-description">登录后管理你的每一份分享。</p>
          <label>管理员账号<input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="请输入账号" required /></label>
          <label>登录密码<input autoComplete="current-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" required /></label>
          {message && <div className="form-message is-error">{message}</div>}
          <button className="primary-button login-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : "安全登录"} <ArrowUpRight size={17} /></button>
          <div className="login-secure"><ShieldCheck size={14} /> 仅限授权管理员访问</div>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-topbar"><a className="brand" href="/"><span className="brand-mark"><Sparkles size={17} /></span><span>拾光<span className="brand-dot">.</span></span></a><div className="admin-top-actions"><span className="admin-mode"><span className="live-dot" /> 管理后台</span><button className="text-button" onClick={signOut}><LogOut size={16} /><span>退出</span></button></div></header>
      <main className="admin-content">
        <div className="admin-title-row"><div><span className="section-kicker">YOUR LITTLE MOMENTS</span><h1>内容管理</h1><p>把想分享的瞬间，好好整理在这里。</p></div><a className="back-feed" href="/"><ArrowLeft size={16} /> 返回信息流</a></div>
        <div className="admin-grid">
          <section className="editor-card">
            <div className="editor-heading"><div><span className="editor-icon"><Plus size={17} /></span><h2>{editingId ? "编辑分享" : "写一条新分享"}</h2></div>{editingId && <button className="text-button" onClick={resetForm}><X size={15} />取消编辑</button>}</div>
            <form onSubmit={(event) => void savePost(event)}>
              <textarea value={content} maxLength={2000} onChange={(e) => setContent(e.target.value)} placeholder="记录今天的小确幸、一次散步，或是刚刚好的日落…" rows={6} />
              <div className="textarea-meta"><span>写下值得记住的事</span><span>{content.length} / 2000</span></div>
              {mediaUrl && <div className="media-preview">{mediaType === "image" ? <img src={mediaUrl} alt="已上传预览" /> : <video src={mediaUrl} controls />}<button type="button" aria-label="移除媒体" onClick={() => { setMediaUrl(null); setMediaType(null); }}><X size={15} /></button></div>}
              <div className="editor-tools">
                <label className="upload-button"><ImageIcon size={17} /> 图片 / 视频<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(e) => void uploadMedia(e.target.files?.[0])} /></label>
                <span className="upload-hint">JPG / PNG / WebP / GIF / MP4 / WebM · 最大 50MB</span>
              </div>
              <div className="editor-bottom"><label className="status-select">发布状态 <select value={status} onChange={(e) => setStatus(e.target.value as "published" | "draft")}><option value="published">公开发布</option><option value="draft">保存草稿</option></select></label><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <>{editingId ? <Check size={17} /> : <Send size={16} />}{editingId ? "保存修改" : "发布分享"}</>}</button></div>
              {message && <div className={`form-message ${message.includes("失败") || message.includes("错误") || message.includes("请输入") ? "is-error" : ""}`}>{message}</div>}
            </form>
          </section>
          <aside className="admin-tip"><span className="tip-icon"><Sparkles size={18} /></span><strong>分享小贴士</strong><p>一张照片、一段文字，都可以是很棒的分享。上传视频时建议控制时长，让朋友们更容易打开。</p><div className="tip-stats"><span><strong>{posts.length}</strong><small>全部内容</small></span><i /><span><strong>{posts.filter((p) => p.status === "published").length}</strong><small>已公开</small></span><i /><span><strong>{posts.filter((p) => p.status === "draft").length}</strong><small>草稿</small></span></div></aside>
        </div>
        <section className="manage-section">
          <div className="manage-heading"><div><span className="section-kicker">YOUR ARCHIVE</span><h2>已发布的内容 <span>{posts.length}</span></h2></div><button className="refresh-button" onClick={() => void loadAdminPosts()}><LoaderCircle size={15} /> 刷新列表</button></div>
          {posts.length === 0 ? <div className="admin-empty"><Upload size={23} /><strong>还没有分享内容</strong><span>发布后的内容会在这里出现。</span></div> : <div className="admin-post-list">
            {posts.map((post) => <article className="admin-post-row" key={post.id}><div className="admin-post-thumb">{post.mediaUrl ? post.mediaType === "video" ? <Video size={20} /> : <img src={post.mediaUrl} alt="" /> : <span>✦</span>}</div><div className="admin-post-info"><p>{post.content}</p><div className="admin-post-meta"><span className={`status-pill ${post.status}`}>{post.status === "published" ? "已公开" : "草稿"}</span><span>{timeAgo(post.createdAt)}</span>{post.mediaUrl && <span>{post.mediaType === "video" ? "视频" : "图片"}</span>}</div></div><div className="admin-row-actions"><button title="编辑" onClick={() => startEdit(post)}><Pencil size={16} /></button><button title="删除" className="delete-action" onClick={() => void removePost(post)}><Trash2 size={16} /></button></div></article>)}
          </div>}
        </section>
      </main>
    </div>
  );
}
