# 🎮 ShenCaiYiYi 像素电子相册

> 基于 Cloudflare Pages + R2 + KV 的 Minecraft 像素风格电子相册

**域名:** [ShenCaiYiYi.com](https://shencaiyiyi.com)

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 🏠 **照片墙** | 响应式网格布局，自动适配手机/平板/桌面 |
| ❤️ **点赞** | 无需登录，IP 限速防刷，本地记录点赞状态 |
| 💬 **留言板** | 无需登录，输入昵称即可留言，10秒防刷 |
| 🔍 **搜索** | 按照片名称、描述、标签搜索 |
| 🎲 **随机浏览** | 「随便看看」随机跳转照片 |
| 🌐 **响应式** | 完美适配各种屏幕尺寸 |
| 🎮 **Minecraft 主题** | 像素字体、草块/泥土/石头的 UI 风格 |
| ⚡ **轻量高速** | Cloudflare 全球 CDN，毫秒级加载 |

## 🏗️ 技术架构

```
┌─────────────────────────────────────┐
│       🌐 ShenCaiYiYi.com           │
│         Cloudflare Pages            │
│  ┌───────────────┐ ┌────────────┐   │
│  │  静态前端       │ │ Pages Func │   │
│  │  HTML/CSS/JS   │ │ API 接口   │   │
│  └──────┬────────┘ └─────┬──────┘   │
│         │                │          │
│  ┌──────▼────────────────▼──────┐   │
│  │   Cloudflare R2 (图片存储)   │   │
│  └──────────────────────────────┘   │
│  ┌──────────────────────────────┐   │
│  │  Cloudflare KV (点赞/留言)   │   │
│  └──────────────────────────────┘   │
└─────────────────────────────────────┘
```

## 🚀 快速开始

### 1️⃣ 部署 Cloudflare 资源

```bash
# 安装依赖
npm install

# 创建 R2 存储桶
npx wrangler r2 bucket create shencaiyiyi-photos

# 创建 KV 命名空间
npx wrangler kv:namespace create SHENCAIYIYI_KV

# 更新 wrangler.toml 中的 KV id
# 将输出的 id 填入 wrangler.toml 的 id 字段

# 预览
npm run dev

# 部署到 Pages
npm run deploy
```

### 2️⃣ 设置 R2 公开访问

在 Cloudflare Dashboard 中：
1. 进入 **R2 → shencaiyiyi-photos → Settings**
2. 启用 **Public Access**
3. 复制公开 URL, 更新 `public/js/app.js` 和 `public/js/photo-detail.js` 中的 `R2_BASE`

### 3️⃣ 上传照片

```bash
# 方式一：使用上传脚本（推荐）
# 先设置环境变量:
#   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
#   CF_API_TOKEN, R2_PUBLIC_URL
npm run upload-images F:/Webimg/shencaiyiyi

# 方式二：手动上传并生成清单
npm run generate-photo-list
# 然后将 photo_manifest.json 上传到 KV
```

### 4️⃣ 配置自定义域名

在 Cloudflare Pages 项目中添加你的自定义域名 `shencaiyiyi.com`。

## 📁 项目结构

```
shencaiyiyi-photo-album/
├── public/                    # 静态前端文件
│   ├── index.html             # 主页面（照片墙）
│   ├── photo.html             # 照片详情页
│   ├── css/
│   │   └── pixel-style.css    # Minecraft 像素风格主题
│   └── js/
│       ├── app.js             # 主应用逻辑
│       └── photo-detail.js    # 详情页逻辑
├── functions/                 # API Functions (Workers)
│   └── api/
│       ├── photos.js          # 照片列表/详情
│       ├── like.js            # 点赞/取消点赞
│       ├── comments.js        # 留言 CRUD
│       └── stats.js           # 站点统计
├── scripts/
│   ├── upload-images.mjs      # 图片上传到 R2
│   └── generate-photo-list.mjs # 生成照片清单
├── wrangler.toml              # Cloudflare 配置
├── _routes.json               # Pages 路由配置
├── package.json
└── README.md
```

## 🎨 主题风格

整个相册采用 Minecraft 像素风格设计：

- **字体**: `Press Start 2P` (像素感标题) + `VT323` (正文)
- **配色**: 草块绿、泥土棕、石头灰、金块黄
- **UI 元素**: 块状边框、像素阴影、合成台动画
- **背景**: 天空渐变 → 草地 → 泥土
- **云朵**: CSS 动画漂浮

## 🔧 环境变量

| 变量 | 说明 |
|------|------|
| `R2_ACCOUNT_ID` | Cloudflare 账户 ID |
| `R2_ACCESS_KEY_ID` | R2 API 访问 Key |
| `R2_SECRET_ACCESS_KEY` | R2 API 访问 Secret |
| `R2_BUCKET_NAME` | R2 存储桶名称 |
| `R2_PUBLIC_URL` | R2 公开访问 URL |
| `CF_API_TOKEN` | Cloudflare API Token |

## 📝 许可

MIT License © 2026 ShenCaiYiYi.com
