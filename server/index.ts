import "dotenv/config";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import multer from "multer";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { fileTypeFromFile } from "file-type";
import { Pool } from "pg";
import { z } from "zod";
import { coverImageSchema, postSchema } from "./validation.js";

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 30_000 });
const port = Number(process.env.PORT ?? 3000);
const jwtSecret = process.env.JWT_SECRET;
const adminUsername = process.env.ADMIN_USERNAME;
const adminPassword = process.env.ADMIN_PASSWORD;
const uploadDir = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");

if (!jwtSecret || jwtSecret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters.");
if (!adminUsername || !adminPassword || adminPassword.length < 12) {
  throw new Error("Set ADMIN_USERNAME and an ADMIN_PASSWORD of at least 12 characters.");
}

const passwordHash = bcrypt.hashSync(adminPassword, 12);
const sessionVersion = crypto.createHash("sha256").update(`${jwtSecret}:${adminPassword}`).digest("hex");
fs.mkdirSync(uploadDir, { recursive: true });

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-origin" } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
app.use((_req, res, next) => {
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use("/api", rateLimit({ windowMs: 60_000, limit: 240, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "请求过于频繁，请稍后再试" } }));
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "32kb" }));
app.use("/uploads", express.static(uploadDir, { immutable: true, maxAge: "1y", dotfiles: "deny" }));

type AuthRequest = Request & { admin?: true };
const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.replace(/^Bearer /i, "");
  if (!token) return res.status(401).json({ error: "需要管理员登录" });
  try {
    const payload = jwt.verify(token, jwtSecret!, { algorithms: ["HS256"], issuer: "guoyuan" }) as { role?: string; ver?: string };
    if (payload.role !== "admin" || payload.ver !== sessionVersion) throw new Error("Invalid token");
    req.admin = true;
    next();
  } catch {
    return res.status(401).json({ error: "登录已失效，请重新登录" });
  }
};

const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "登录尝试过于频繁，请稍后再试" } });
const adminLimit = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "管理操作过于频繁，请稍后再试" } });
app.use("/api/admin", adminLimit);
app.post("/api/admin/login", loginLimit, (req, res) => {
  const schema = z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(200) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "请输入账号和密码" });
  const passwordMatches = bcrypt.compareSync(parsed.data.password, passwordHash);
  const valid = parsed.data.username === adminUsername && passwordMatches;
  if (!valid) return res.status(401).json({ error: "账号或密码错误" });
  const token = jwt.sign({ role: "admin", ver: sessionVersion }, jwtSecret!, { expiresIn: "8h", issuer: "guoyuan" });
  return res.json({ token });
});

app.get("/api/posts", async (req, res, next) => {
  try {
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
    if (cursor && cursor.length > 100) return res.status(400).json({ error: "分页参数无效" });
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 30);
    const result = await pool.query(
      `SELECT id, content, "mediaUrl", "mediaType", status, "createdAt", "updatedAt"
       FROM "Post"
       WHERE status = 'published'
         AND ($1::text IS NULL OR ("createdAt", id) < (SELECT "createdAt", id FROM "Post" WHERE id = $1))
       ORDER BY "createdAt" DESC, id DESC
       LIMIT $2`,
      [cursor ?? null, limit + 1],
    );
    const posts = result.rows;
    const hasMore = posts.length > limit;
    const data = hasMore ? posts.slice(0, limit) : posts;
    return res.json({ posts: data, nextCursor: hasMore ? data.at(-1)?.id : null });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/posts", authenticate, async (_req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, content, "mediaUrl", "mediaType", status, "createdAt", "updatedAt" FROM "Post" ORDER BY "createdAt" DESC LIMIT 200',
    );
    return res.json({ posts: result.rows });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/posts", authenticate, async (req, res, next) => {
  try {
    const parsed = postSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "内容格式错误" });
    const { content, mediaUrl = null, mediaType = null, status = "published" } = parsed.data;
    const result = await pool.query(
      `INSERT INTO "Post" (id, content, "mediaUrl", "mediaType", status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, content, "mediaUrl", "mediaType", status, "createdAt", "updatedAt"`,
      [crypto.randomUUID(), content, mediaUrl, mediaType, status],
    );
    return res.status(201).json({ post: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/admin/posts/:id", authenticate, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string") return res.status(400).json({ error: "内容编号格式错误" });
    const parsed = postSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "内容格式错误" });
    const { content, mediaUrl = null, mediaType = null, status = "published" } = parsed.data;
    const updated = await pool.query(
      `UPDATE "Post" SET content = $2, "mediaUrl" = $3, "mediaType" = $4, status = $5, "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, content, "mediaUrl", "mediaType", status, "createdAt", "updatedAt"`,
      [id, content, mediaUrl, mediaType, status],
    );
    if (!updated.rowCount) return res.status(404).json({ error: "内容不存在" });
    return res.json({ post: updated.rows[0] });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/posts/:id", authenticate, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string") return res.status(400).json({ error: "内容编号格式错误" });
    const deleted = await pool.query('DELETE FROM "Post" WHERE id = $1', [id]);
    if (!deleted.rowCount) return res.status(404).json({ error: "内容不存在" });
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
});

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDir),
  filename: (_req, file, callback) => callback(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"]);
    if (allowed.has(file.mimetype)) callback(null, true);
    else callback(new Error("仅支持 JPG、PNG、WebP、GIF、MP4 和 WebM 文件"));
  },
});
const uploadLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "上传过于频繁，请稍后再试" } });

app.post("/api/admin/media", authenticate, uploadLimit, upload.single("file"), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: "请选择图片或视频" });
  try {
    const detected = await fileTypeFromFile(req.file.path);
    if (!detected || detected.mime !== req.file.mimetype) {
      await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: "文件内容与类型不匹配，请重新选择文件" });
    }
  } catch (error) {
    await fs.promises.unlink(req.file.path).catch((cleanupError) => console.error("Could not remove invalid upload", cleanupError));
    return next(error);
  }
  return res.status(201).json({
    url: `/uploads/${encodeURIComponent(req.file.filename)}`,
    type: req.file.mimetype.startsWith("video/") ? "video" : "image",
  });
});

app.get("/api/cover-images", async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT id, url FROM "CoverImage" ORDER BY "sortOrder" ASC, "createdAt" ASC');
    return res.json({ images: result.rows });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/cover-images", authenticate, uploadLimit, async (req, res, next) => {
  try {
    const parsed = coverImageSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "轮播图格式错误" });
    const inserted = await pool.query(
      `INSERT INTO "CoverImage" ("id", "url", "sortOrder")
       SELECT $1::text, $2::text, COALESCE(MAX("sortOrder") + 1, 0)
       FROM "CoverImage"
       HAVING COUNT(*) < 5
       RETURNING id, url`,
      [crypto.randomUUID(), parsed.data.url],
    );
    if (!inserted.rowCount) return res.status(400).json({ error: "轮播图最多上传 5 张" });
    return res.status(201).json({ image: inserted.rows[0] });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/cover-images/:id", authenticate, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string") return res.status(400).json({ error: "轮播图编号格式错误" });
    const deleted = await pool.query('DELETE FROM "CoverImage" WHERE id = $1', [id]);
    if (!deleted.rowCount) return res.status(404).json({ error: "轮播图不存在" });
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/health", async (_req, res, next) => {
  try {
    await pool.query("SELECT 1");
    return res.json({ status: "ok" });
  } catch (error) {
    return next(error);
  }
});

if (process.env.NODE_ENV === "production") {
  const dist = path.resolve("dist");
  app.use(express.static(path.join(dist, "client"), {
    maxAge: "1y",
    immutable: true,
    setHeaders: (res, filePath) => {
      if (path.basename(filePath) === "index.html") res.setHeader("Cache-Control", "no-cache");
    },
  }));
  app.get("/{*splat}", (_req, res) => res.sendFile(path.join(dist, "client", "index.html")));
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: "文件上传失败或超过大小限制" });
  }
  if (err.message.startsWith("仅支持")) return res.status(400).json({ error: err.message });
  console.error(err);
  return res.status(500).json({ error: "服务器暂时不可用" });
});

const server = app.listen(port, "0.0.0.0", () => console.log(`果园 API ready on :${port}`));
server.headersTimeout = 20_000;
server.keepAliveTimeout = 5_000;
server.maxHeadersCount = 100;
process.on("SIGTERM", () => server.close(() => void pool.end()));
