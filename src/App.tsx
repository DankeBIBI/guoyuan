import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft, ArrowUpRight, Check, Image as ImageIcon,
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

type CoverImage = {
  id: string;
  url: string;
};

const avatar = "/images/avatar.svg";
const adminName = "农场主";
const tokenKey = "guoyuan-admin-token";
const timeAgo = (date: string) => {
  const then = new Date(date);
  const mins = Math.max(0, Math.floor((Date.now() - then.getTime()) / 60000));
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "昨天";
  if (days < 7) return `${days}天前`;
  const sameYear = then.getFullYear() === new Date().getFullYear();
  return sameYear
    ? `${then.getMonth() + 1}月${then.getDate()}日`
    : `${then.getFullYear()}年${then.getMonth() + 1}月${then.getDate()}日`;
};

export default function App() {
  const path = window.location.pathname;
  if (path.startsWith("/admin") && !path.startsWith("/adminPlus")) {
    window.location.replace("/adminPlus");
    return null;
  }
  return path.startsWith("/adminPlus") ? <AdminApp /> : <FeedApp />;
}

function FeedApp() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [coverImages, setCoverImages] = useState<CoverImage[]>([]);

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

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch("/api/cover-images");
        if (!response.ok) return;
        const body = await response.json() as { images?: CoverImage[] };
        setCoverImages(body.images ?? []);
      } catch {
        /* 加载失败时保留默认封面 */
      }
    })();
  }, []);

  return (
    <div className="moments-page">
      <div className="moments-hero">
        <CoverCarousel images={coverImages} />
      </div>

      <main className="moments-list" aria-label="朋友圈动态">
        {loading && <div className="moments-state"><LoaderCircle className="spin" size={19} />正在加载朋友圈…</div>}
        {!loading && error && <div className="moments-state moments-state-error">{error}<button type="button" onClick={() => void loadPosts()}>重试</button></div>}
        {!loading && !error && posts.length === 0 && <div className="moments-state moments-state-empty"><span>🌱</span>这里还很安静，等第一条动态。</div>}
        {posts.map((post) => (
          <article className="moment-item" key={post.id}>
            <img className="moment-avatar" src={avatar} alt="" />
            <div className="moment-main">
              <strong className="moment-name">{adminName}</strong>
              <p className="moment-text">{post.content}</p>
              {post.mediaUrl && post.mediaType === "image" && <img className="moment-media moment-image" src={post.mediaUrl} alt="分享的图片" loading="lazy" />}
              {post.mediaUrl && post.mediaType === "video" && <video className="moment-media moment-video" src={post.mediaUrl} controls playsInline preload="metadata" />}
              <div className="moment-footer">
                <span className="moment-time">{timeAgo(post.createdAt)}</span>
                <button className="moment-more" type="button" aria-label="更多操作"><MoreHorizontal size={17} /></button>
              </div>
            </div>
          </article>
        ))}
        {!loading && posts.length > 0 && nextCursor && (
          <button className="moments-load-more" type="button" onClick={() => void loadMore()} disabled={loadingMore}>
            {loadingMore ? <><LoaderCircle className="spin" size={14} /> 正在加载…</> : "查看更多"}
          </button>
        )}
        {!loading && posts.length > 0 && !nextCursor && <div className="moments-end">已经到底啦</div>}
      </main>
    </div>
  );
}

function CoverCarousel({ images }: { images: CoverImage[] }) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const count = images.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [count, index]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;

  return (
    <div
      className="moments-hero-media"
      onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null || count < 2) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        if (Math.abs(delta) > 45) setIndex((current) => (current + (delta < 0 ? 1 : count - 1)) % count);
        touchStartX.current = null;
      }}
    >
      {images.map((image, position) => (
        <img
          key={image.id}
          src={image.url}
          alt=""
          className={position === index ? "is-active" : ""}
          loading={position === 0 ? "eager" : "lazy"}
          draggable={false}
        />
      ))}
      {count > 1 && (
        <div className="moments-hero-dots">
          {images.map((image, position) => (
            <button
              key={image.id}
              type="button"
              className={position === index ? "is-active" : ""}
              aria-label={`切换到第 ${position + 1} 张封面`}
              aria-current={position === index}
              onClick={() => setIndex(position)}
            />
          ))}
        </div>
      )}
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
  const [coverImages, setCoverImages] = useState<CoverImage[]>([]);
  const [coverMessage, setCoverMessage] = useState("");
  const [coverError, setCoverError] = useState(false);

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

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch("/api/cover-images");
        if (!response.ok) return;
        const body = await response.json() as { images?: CoverImage[] };
        setCoverImages(body.images ?? []);
      } catch {
        /* 轮播图加载失败时保持空列表 */
      }
    })();
  }, [token]);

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

  async function uploadCoverImage(file?: File) {
    if (!file) return;
    if (coverImages.length >= 5) {
      setCoverMessage("轮播图最多上传 5 张。");
      setCoverError(true);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setCoverMessage("轮播图仅支持图片文件。");
      setCoverError(true);
      return;
    }
    setBusy(true);
    setCoverMessage("");
    try {
      const data = new FormData();
      data.append("file", file);
      const media = await api("/api/admin/media", { method: "POST", body: data }) as { url: string };
      const result = await api("/api/admin/cover-images", { method: "POST", body: JSON.stringify({ url: media.url }) }) as { image: CoverImage };
      setCoverImages((current) => [...current, result.image]);
      setCoverMessage("轮播图已上传。");
      setCoverError(false);
    } catch (e) {
      setCoverMessage(e instanceof Error ? e.message : "轮播图上传失败");
      setCoverError(true);
    } finally {
      setBusy(false);
    }
  }

  async function removeCoverImage(image: CoverImage) {
    if (!window.confirm("确定移除这张轮播图吗？")) return;
    setBusy(true);
    setCoverMessage("");
    try {
      await api(`/api/admin/cover-images/${image.id}`, { method: "DELETE" });
      setCoverImages((current) => current.filter((item) => item.id !== image.id));
      setCoverMessage("轮播图已移除。");
      setCoverError(false);
    } catch (e) {
      setCoverMessage(e instanceof Error ? e.message : "移除失败");
      setCoverError(true);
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
        <a className="back-home" href="/"><ArrowLeft size={17} /> 回到果园</a>
        <form className="login-card" onSubmit={(event) => void login(event)}>
          <div className="login-emblem"><LockKeyhole size={23} /></div>
          <span className="section-kicker">GUOYUAN STUDIO</span>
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
      <header className="admin-topbar"><a className="brand" href="/"><span className="brand-mark"><Sparkles size={17} /></span><span>果园<span className="brand-dot">.</span></span></a><div className="admin-top-actions"><span className="admin-mode"><span className="live-dot" /> 管理后台</span><button className="text-button" onClick={signOut}><LogOut size={16} /><span>退出</span></button></div></header>
      <main className="admin-content">
        <div className="admin-title-row"><div><span className="section-kicker">YOUR LITTLE MOMENTS</span><h1>文章管理</h1><p>把想分享的瞬间，好好整理在这里。</p></div><a className="back-feed" href="/"><ArrowLeft size={16} /> 返回信息流</a></div>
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
        <section className="manage-section cover-section">
          <div className="manage-heading">
            <div><span className="section-kicker">TOP CAROUSEL</span><h2>顶部轮播图 <span>{coverImages.length} / 5</span></h2></div>
            <label className={`upload-button${coverImages.length >= 5 ? " is-disabled" : ""}`}>
              <ImageIcon size={16} /> 上传轮播图
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={coverImages.length >= 5 || busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadCoverImage(file); }} />
            </label>
          </div>
          {coverImages.length === 0 ? <div className="admin-empty"><ImageIcon size={23} /><strong>还没有轮播图</strong><span>上传 1–5 张图片，信息流顶部会按顺序自动轮播。</span></div> : (
            <div className="cover-grid">
              {coverImages.map((image, index) => <div className="cover-item" key={image.id}><img src={image.url} alt={`轮播图 ${index + 1}`} /><span className="cover-item-index">{index + 1}</span><button type="button" aria-label={`移除第 ${index + 1} 张轮播图`} onClick={() => void removeCoverImage(image)}><X size={14} /></button></div>)}
            </div>
          )}
          {coverMessage && <div className={`form-message${coverError ? " is-error" : ""}`}>{coverMessage}</div>}
          <p className="cover-hint">最多 5 张，按上传顺序自动轮播；未上传时显示默认封面。</p>
        </section>
        <section className="manage-section">
          <div className="manage-heading"><div><span className="section-kicker">YOUR ARCHIVE</span><h2>已发布的文章 <span>{posts.length}</span></h2></div><button className="refresh-button" onClick={() => void loadAdminPosts()}><LoaderCircle size={15} /> 刷新列表</button></div>
          {posts.length === 0 ? <div className="admin-empty"><Upload size={23} /><strong>还没有分享内容</strong><span>发布后的内容会在这里出现。</span></div> : <div className="admin-post-list">
            {posts.map((post) => <article className="admin-post-row" key={post.id}><div className="admin-post-thumb">{post.mediaUrl ? post.mediaType === "video" ? <Video size={20} /> : <img src={post.mediaUrl} alt="" /> : <span>✦</span>}</div><div className="admin-post-info"><p>{post.content}</p><div className="admin-post-meta"><span className={`status-pill ${post.status}`}>{post.status === "published" ? "已公开" : "草稿"}</span><span>{timeAgo(post.createdAt)}</span>{post.mediaUrl && <span>{post.mediaType === "video" ? "视频" : "图片"}</span>}</div></div><div className="admin-row-actions"><button title="编辑" onClick={() => startEdit(post)}><Pencil size={16} /></button><button title="删除" className="delete-action" onClick={() => void removePost(post)}><Trash2 size={16} /></button></div></article>)}
          </div>}
        </section>
      </main>
    </div>
  );
}
