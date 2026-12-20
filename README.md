# watch-ai-shortcut ⌚️

一个专为 **Apple Watch** 设计的轻量化随身 AI 快捷指令方案。  
基于 **Cloudflare Worker + KV 云端记忆**，彻底告别 watchOS 上读写本地文件 / Data Jar 无限转圈卡死的问题，并支持接入任意 **OpenAI 兼容 API** 与可选的免费 **Tavily 联网搜索**。

## ✨ 核心亮点

- **手表端零依赖不卡死**：对话历史与当前模型全部托管在 Cloudflare KV，不依赖 Data Jar 或 iCloud 本地文件读写。
- **切模型不丢上下文**：切换模型只更新 `curModel`，历史对话完整保留；点击 `New Chat` 只清空历史，不重置模型。
- **通用 OpenAI 兼容**：支持 DeepSeek、硅基流动（SiliconFlow）、OpenRouter、Kimi 等任意兼容 `/v1/chat/completions` 的平台。
- **可选免费联网搜索**：配置 `TAVILY_API_KEY` 后，提问含“搜 / 查一下 / 新闻 / 天气 / 最新”等关键词时自动触发联网搜索，日常闲聊不消耗额度。
- **友好报错提示**：上游返回报错时直接弹窗显示具体原因，方便排查。

## 📋 前置准备

1. iPhone + Apple Watch（系统自带 **Shortcuts / 快捷指令**）。
2. 一个免费的 **Cloudflare** 账号（若需国内手表免代理直连，建议绑定自己的域名到 Cloudflare；若日常走代理或海外网络，直接用免费 `*.workers.dev` 即可）。
3. 任意一家 **OpenAI 兼容平台**的 API Key、Base URL 与模型 ID（如 `deepseek-chat`）。
4. （可选）免费 [Tavily](https://tavily.com/) API Key（每月 1,000 次免费搜索，免绑卡）。

## 🚀 部署步骤

### 1. 创建 Cloudflare KV
1. 登录 Cloudflare 控制台 → 左侧 **Storage & Databases（存储和数据库）→ KV**。
2. 点击 **Create a namespace（创建命名空间）**，名称填 `CHAT_KV`（或任意名称）。

### 2. 部署 Worker
1. 左侧 **Compute（计算）→ Workers & Pages → Create（创建）→ Create Worker**。
2. 点击 **Edit code（编辑代码）**，清空默认内容，粘贴本仓库的 `worker.js`，点击 **Deploy（部署）**。
3. 进入 Worker 的 **Settings（设置）→ Bindings（绑定）**，添加一个 **KV Namespace** 绑定：
   - **Variable name（变量名）**：严格填 **`CHAT_KV`**
   - **KV namespace**：选择第 1 步创建的命名空间
4. 进入 **Settings（设置）→ Variables and Secrets（变量和机密）**，添加以下变量：
   - `OPENAI_BASE_URL`（Text）：例如 `https://api.deepseek.com/v1` 或 `https://api.siliconflow.cn/v1`
   - `OPENAI_API_KEY`（**Secret / 机密**）：你的 API Key
   - `DEFAULT_MODEL`（Text，可选）：默认模型 ID，如 `deepseek-chat`
   - `TAVILY_API_KEY`（**Secret / 机密**，可选）：你的 Tavily Key（不填则跳过联网搜索）
5. （推荐国内直连用户）在 Worker 的 **Domains & Routes（域和路由）** 里绑定一个自定义子域名，例如 `ai.yourdomain.com`。

### 3. 导入并配置快捷指令
1. 在 iPhone 点击导入：[WatchAI 快捷指令（iCloud）](https://www.icloud.com/shortcuts/0e0abd13c05f4be38120f41f55e64d0a)
2. 打开 `WatchAI` 编辑页，将 **3 处 `YOUR_DOMAIN`** 全部替换为你自己的 Worker 域名（保留后面的 `/set-model`、`/new-chat`、`/v1beta/interactions` 路径）：
   - `Choose Model` 分支下的 `/set-model`
   - `New Chat` 分支下的 `/new-chat`
   - 主流程中的 `/v1beta/interactions`
3. 在 **`Choose Model`** 分支的 **List（列表）** 中，把占位词 **`model names`** 替换成你平台支持的真实模型 ID（例如 `deepseek-chat`、`deepseek-reasoner`）。
4. 点底部 **`ⓘ`（详情 / Details）**，确认打开 **Show on Apple Watch（在 Apple Watch 上显示）**。

## 🩺 常见问题排查

- **手表上没刷新出新快捷指令**：确认 Apple Watch 已连接 **Wi-Fi**（iCloud 同步比蓝牙快得多）；在手表上**连按两下数码表冠（Digital Crown）**，把 **Shortcuts（快捷指令）** 左滑关闭后重开，仍未刷新可重启一次手表。
- **浏览器打开 Worker 显示什么算正常**：直接访问 Worker 根地址返回 `Watch AI Worker is running.` 即部署成功。
- **关于本开源版状态**：基础架构（Cloudflare Worker + KV + Tavily）已在 Apple Watch Series 10 真机跑通；本通用 OpenAI 兼容版核心逻辑已通过模拟接口校验，欢迎大家用自家 API 实测并在 Issues 反馈！

## 📄 开源协议

[MIT License](./LICENSE)
