<div align="center">
  <img src="public/icons/icon-128.png" width="64" height="64" alt="ChronoRecall Icon" />
  <h1>ChronoRecall</h1>
  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-136DEC.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Manifest-V3-0D9488.svg" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Storage-Local%20IndexedDB-52525B.svg" alt="Local First" />
  </p>
  <p>
    <a href="./README.md"><img src="https://img.shields.io/badge/Language-English-64748B?style=for-the-badge" alt="English" /></a>
    <a href="./README.zh-CN.md"><img src="https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-136DEC?style=for-the-badge" alt="简体中文" /></a>
    <a href="https://gitee.com/julian-chen/chrono-recall"><img src="https://img.shields.io/badge/%E5%9B%BD%E5%86%85%E9%95%9C%E5%83%8F-Gitee-C71D23?style=for-the-badge" alt="Gitee 国内镜像" /></a>
  </p>
</div>

---

## 功能介绍

ChronoRecall 是一个轻量、简洁、纯本地运行的浏览器自然语言检索小工具。

![ChronoRecall 预览图](./docs/preview.jpg)

## 核心特点

1. **开箱即用，零后端**：所有历史数据仅保存在浏览器本地 `IndexedDB` 中，无需任何后端服务器。
2. **免 Key 离线可用，可选 LLM 增强**：内置离线时间解析与双语分词检索，免配置直接可用；也可按需接入 OpenAI 兼容大模型（DeepSeek、Gemini、通义千问、本地 Ollama）。
3. **双形态入口**：支持 `Ctrl + H` 全屏历史工作台，以及 `Alt + H`（或点击工具栏图标）唤起右侧伴随侧边栏。
4. **简易 UI 与四套配色方案**：简洁克制的界面，支持深浅色切换与四套配色方案（克制蓝、极简石墨黑、松石翡翠青、暖调琥珀橙）。

## 安装使用

### 方式一：直接下载免编译包（推荐）

1. 前往 [**Gitee 国内镜像发行版**](https://gitee.com/julian-chen/chrono-recall/releases)（免翻墙直连）或 [**GitHub Releases**](https://github.com/2921323707/ChronoRecall/releases) 下载最新的 `ChronoRecall-v1.1.0-chrome-edge.zip`，解压到本地固定目录。
2. 打开 Chrome 访问 `chrome://extensions/`（或 Edge 访问 `edge://extensions/`）。
3. 开启**开发者模式**，点击**加载已解压的扩展程序**，选择刚才解压出来的文件夹即可。

### 方式二：从源码本地构建

```bash
# 国内免翻墙克隆：
git clone https://gitee.com/julian-chen/chrono-recall.git
# 或 GitHub 克隆：
# git clone https://github.com/2921323707/ChronoRecall.git

cd chrono-recall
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
