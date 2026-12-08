# 果园 · 手机优先的生活信息流

轻量、可维护的内容分享项目：React + TypeScript 手机 H5、Express API、PostgreSQL。管理员可登录后台，创建、编辑、删除动态，并上传图片或视频。

## Docker 一键启动

需要 Docker Compose。首次启动前配置环境变量：

```bash
cp .env.example .env
```

编辑 `.env`，设置 `JWT_SECRET`、`ADMIN_PASSWORD` 和 `POSTGRES_PASSWORD`。可用 `openssl rand -hex 32` 生成 JWT 密钥、`openssl rand -hex 24` 生成数据库密码（此格式也能安全用于连接 URL）；管理员密码至少 12 个字符。随后：

```bash
docker compose up --build -d
```

访问 `http://localhost:3000` 查看信息流，打开 `http://localhost:3000/admin` 登录管理后台。容器启动时自动执行数据库迁移。上传文件和 PostgreSQL 数据分别保存在 Docker named volume 中；停止服务使用 `docker compose down`，数据会保留。

需要演示内容时，可在启动后运行 `docker compose exec app node dist/server/seed.js`。

## 本地开发

需要 Node.js 22+、PostgreSQL。先安装依赖并配置 `.env` 中的数据库连接和管理员账号：

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

`db:seed` 可选，用于插入几条演示动态。Vite 默认运行在 `http://localhost:5173`，API 代理至 `http://localhost:3000`。构建检查：

```bash
npm run build
```

## 功能与 API

- 手机优先的动态流，展示文字、图片和视频。
- 顶部封面支持最多 5 张图片自动轮播，可在管理后台上传、移除。
- 后台账号来自环境变量，登录接口有速率限制；后台 API 需要 JWT。
- 内容可创建、编辑、删除，支持公开和草稿状态。
- 文件上传限制为 50 MB，仅接受 JPEG、PNG、WebP、GIF、MP4、WebM，并校验文件签名。
- `GET /api/posts` 支持 `limit`、`cursor` 分页；`GET /api/cover-images` 返回顶部轮播图；`GET /api/health` 为健康检查。
- 管理 API：`POST /api/admin/login`、`GET /api/admin/posts`、`POST /api/admin/posts`、`PATCH /api/admin/posts/:id`、`DELETE /api/admin/posts/:id`、`POST /api/admin/media`、`POST /api/admin/cover-images`、`DELETE /api/admin/cover-images/:id`。

默认只提供单管理员和内容管理；点赞、评论、用户注册及对象存储可按产品需求继续扩展。
