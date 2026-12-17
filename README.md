# 个人博客

前后端分离的个人博客网站，样式遵循苹果官方设计规范（毛玻璃导航栏、系统蓝 `#0071e3`、`#f5f5f7` 浅灰底、大标题排版、圆角卡片、自动深色模式）。

- **前端**：React 18 + Vite，纯 CSS（无 UI 框架）
- **后端**：Node.js + Express，JSON 文件存储（`backend/data/db.json`，无需装数据库）

## 功能

- 写文章：标题 / 分类 / 标签 / 摘要 / 正文 / 封面颜色 / 置顶
- 草稿与发布、编辑、删除
- 分类与标签筛选、全文搜索
- 阅读页简单 Markdown 排版（`##` 标题、`>` 引用、`-` 列表、`**加粗**`、`` `代码` ``、代码块）
- 关于页与博客设置（博客名 / 作者 / 简介）

## 本地运行

需要 Node.js 18+。开两个终端：

```bash
# 终端 1：后端（端口 3001）
cd backend
npm install
npm start

# 终端 2：前端（端口 5173）
cd frontend
npm install
npm run dev
```

浏览器打开 http://localhost:5173 即可。开发模式下前端通过 Vite 代理把 `/api` 转发到后端 3001 端口。

## 目录结构

```
blog-source/
├── backend/
│   ├── server.js        # Express 服务 + 全部 REST API
│   ├── package.json
│   └── data/db.json     # 数据文件（文章 + 设置，自动创建/更新）
├── frontend/
│   ├── index.html
│   ├── vite.config.js   # 开发代理 /api → localhost:3001
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx      # 首页 / 阅读页 / 编辑器 / 草稿箱 / 关于页
│       ├── api.js       # 前端 API 封装
│       └── styles.css   # 苹果风样式
└── README.md
```

## API 列表

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/posts?status=published\|draft\|all&category=&tag=&q=` | 文章列表（筛选 + 搜索，置顶优先） |
| GET | `/api/posts/:id` | 文章详情 |
| POST | `/api/posts` | 新建文章（`status` 为 `draft` 存草稿，默认发布） |
| PUT | `/api/posts/:id` | 编辑文章（可改状态实现草稿↔发布） |
| DELETE | `/api/posts/:id` | 删除文章 |
| GET | `/api/categories` | 全部分类 |
| GET | `/api/tags` | 全部标签 |
| GET | `/api/settings` | 博客设置 |
| PUT | `/api/settings` | 保存博客设置 |
| GET | `/api/health` | 健康检查 |

文章字段：`id, title, category, tags[], summary, content, coverColor, pinned, status, createdAt, updatedAt`

## 部署说明

**单机部署（最简单）**：构建前端后由后端一并托管，只跑一个 Node 进程。

```bash
cd frontend && npm install && npm run build   # 生成 frontend/dist
cd ../backend && npm install && npm start     # 自动托管 dist，访问 http://服务器IP:3001
```

- 端口可用环境变量改：`PORT=8080 npm start`
- 长期运行建议用 pm2：`npm i -g pm2 && pm2 start server.js --name blog`
- 数据都在 `backend/data/db.json`，备份就是复制这个文件
- 上公网建议前面加 Nginx 反向代理 + HTTPS（Let's Encrypt 免费证书）

**前后端分开部署**：前端 `npm run build` 后把 `frontend/dist` 放到任意静态托管（Nginx / Vercel / Netlify），并把 `/api` 反向代理到后端地址；后端单独部署到云服务器即可（后端已开启 CORS）。

注意：本博客没有登录鉴权，任何人都能写/删文章。公网部署前请自行加一层保护（如 Nginx Basic Auth，或给写接口加 token 校验）。
