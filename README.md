<div align="center">
  <img src="public/icons/icon-128.png" width="64" height="64" alt="ChronoRecall Icon" />
  <h1>ChronoRecall</h1>
  <p><strong>轻量级 Chrome / Edge 自然语言历史记录检索小工具</strong></p>
  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-136DEC.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Manifest-V3-0D9488.svg" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Storage-Local%20IndexedDB-52525B.svg" alt="Local First" />
  </p>
</div>

---

## 这是什么？

原生 `chrome://history/` 只能对网页标题和网址做死板的字面匹配——一旦忘了准确字眼，就只能靠一页页翻日期。

**ChronoRecall** 是一个定位**轻量、克制、纯本地运行**的浏览器历史检索小工具。你可以直接输入脑海里的模糊印象与大致时间来找回看过的网页，例如：

- `上周三半夜看过的那个画架构图的开源项目`
- `上个月底查过的数据库慢查询索引优化文章`
- `前几天在知乎看过的远程办公人体工学椅帖子`

## 核心特点

- **开箱即用，零后端隐私无忧**：所有历史数据仅存储在浏览器本地 `IndexedDB` 中，不经过任何第三方服务器。
- **免填 Key 离线可用 + 可选大模型增强**：
  - 默认内置轻量的相对时间/跨零点深夜时段解析 + 中英概念扩展 + `MiniSearch` 双语分词引擎，不配 API Key 也能直接用；
  - 支持按需接入任意 OpenAI 兼容接口（DeepSeek、Google Gemini、通义千问、OpenAI 或本地 Ollama）获得更强的长尾语义重排。
- **极速不卡顿**：默认仅加载最近 **7 天**记录实现毫秒级秒开；当你输入“上个月底”等更早时间词时，引擎会自动按需截取对应日期切片回溯，也可随时切换 `7 / 14 / 30 / 90 天 / 全部`。
- **双形态入口**：
  - `Ctrl + H`：全屏历史工作台（同时保留传统「按日期时间流」视图切换）；
  - `Alt + H`（或点击工具栏图标）：右侧伴随式侧边栏，不切走当前标签页随手查资料。
- **突破 90 天限制**：支持一键导入 Google Takeout 导出的 `History.json` 归档，新浏览页面自动通过 `@mozilla/readability` 提取干净正文摘要（支持配置隐私域名黑名单）。
- **清爽外观**：内置 4 套无紫克制配色（克制蓝 / 极简石墨黑 / 松石翡翠青 / 暖调琥珀橙）与深浅色主题切换。

## 安装使用

### 方式一：直接下载免编译包（推荐）

1. 前往 [**Releases**](https://github.com/2921323707/ChronoRecall/releases) 页面下载最新的 `ChronoRecall-v1.1.0-chrome-edge.zip` 并解压到本地任意固定目录。
2. 打开 Chrome 访问 `chrome://extensions/`（或 Edge 访问 `edge://extensions/`）。
3. 开启**开发者模式**，点击**加载已解压的扩展程序**，选择刚才解压出来的文件夹即可。

### 方式二：从源码本地构建

```bash
git clone https://github.com/2921323707/ChronoRecall.git
cd ChronoRecall
npm install
npm run build
```

构建完成后，在浏览器扩展管理页加载项目下的 `dist` 目录即可。

## 技术栈

- **构建与运行时**：Vite + esbuild + TypeScript + Chrome Manifest V3
- **界面组件**：React 18 + Tailwind CSS + `shadcn/ui`（`@radix-ui`、`cmdk`、`lucide-react`）
- **本地存储与检索**：`Dexie.js`（IndexedDB）+ `MiniSearch` + `@mozilla/readability`

## 开源协议

本项目采用最宽松的 [MIT License](./LICENSE) 开源，欢迎自由使用、修改与分发。
