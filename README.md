# watch-ai-shortcut

一个跑在 Apple Watch 上的轻量 AI 快捷指令方案。

今天尝试了常规的方法：使用Data Jar 和本地文件存上下文，结果手表的老bug导致一直在转圈，于是把对话记录和模型状态全搬到 Cloudflare Worker + KV 里，现在手表端只管发请求收回复，很简单的一个原理，直连也能用:D

用 Cloudflare Worker + KV 托管对话记录和当前模型，避开了 watchOS 上读写本地文件或 Data Jar 经常卡死转圈的问题。支持接任意 OpenAI 兼容 API，也可以顺手挂一个免费的 Tavily 接口做联网搜索。

## 功能

- 手表端零依赖：历史记录和模型状态都存在 Cloudflare KV，不碰 Data Jar 和本地文件。
- 切模型不丢上下文：切换模型只改 `curModel`，历史对话保留；`New Chat` 只清历史，不重置模型。
- 兼容 OpenAI 格式：DeepSeek、硅基流动、OpenRouter、Kimi 等支持 `/v1/chat/completions` 的接口都能用。
- 可选联网搜索：填了 `TAVILY_API_KEY` 后，提问里带“搜 / 查一下 / 新闻 / 天气 / 最新”等词才会触发搜索，平时闲聊不扣额度。
- 报错可见：接口报错时直接弹窗把原因打出来，方便排查。

## 准备

1. iPhone 和 Apple Watch（自带 Shortcuts / 快捷指令）。
2. 一个免费的 Cloudflare 账号。想在国内手表不挂代理直连的话，需要绑一个自己的域名；平时走代理或海外网络直接用默认的 `*.workers.dev` 就行。
3. 任意 OpenAI 兼容平台的 API Key、Base URL 和模型 ID（比如 `deepseek-chat`）。
4. （可选）[Tavily](https://tavily.com/) 免费 API Key，每月 1,000 次搜索，不用绑卡。

## 部署

### 1. 建一个 KV 命名空间
1. 进 Cloudflare 控制台 → 左侧 **Storage & Databases（存储和数据库）→ KV**。
2. 点 **Create a namespace（创建命名空间）**，名字随便起，比如 `CHAT_KV`。

### 2. 部署 Worker
1. 左侧 **Compute（计算）→ Workers & Pages → Create（创建）→ Create Worker**。
2. 点 **Edit code（编辑代码）**，清空默认代码，把本仓库的 `worker.js` 贴进去，点 **Deploy（部署）**。
3. 进 Worker 的 **Settings（设置）→ Bindings（绑定）**，加一个 **KV Namespace** 绑定：
   - **Variable name（变量名）**：严格填 `CHAT_KV`
   - **KV namespace**：选刚才建好的那个
4. 进 **Settings（设置）→ Variables and Secrets（变量和机密）**，加上环境变量：
   - `OPENAI_BASE_URL`（Text）：比如 `https://api.deepseek.com/v1` 或 `https://api.siliconflow.cn/v1`
   - `OPENAI_API_KEY`（Secret / 机密）：你的 API Key
   - `DEFAULT_MODEL`（Text，可选）：默认模型 ID，比如 `deepseek-chat`
   - `TAVILY_API_KEY`（Secret / 机密，可选）：Tavily Key，不填就不联网
5. 国内直连用户可以在 **Domains & Routes（域和路由）** 里绑一个自己的子域名，比如 `ai.yourdomain.com`。

### 3. 导入快捷指令
1. 在 iPhone 点这里导入：[WatchAI 快捷指令（iCloud）](https://www.icloud.com/shortcuts/0e0abd13c05f4be38120f41f55e64d0a)
2. 打开 `WatchAI` 编辑页，把里面 **3 处 `YOUR_DOMAIN`** 全换成自己的 Worker 域名（后面的 `/set-model`、`/new-chat`、`/v1beta/interactions` 路径别删）：
   - `Choose Model` 分支下的 `/set-model`
   - `New Chat` 分支下的 `/new-chat`
   - 主流程里的 `/v1beta/interactions`
3. 在 `Choose Model` 分支的 **List（列表）** 里，把占位词 `model names` 改成你平台支持的真实模型 ID（比如 `deepseek-chat`、`deepseek-reasoner`）。
4. 点底部详情按钮（`i`），确认打开 **Show on Apple Watch（在 Apple Watch 上显示）**。

## 常见问题

- **手表上没刷新出新快捷指令**：先确认手表连上 Wi-Fi（iCloud 同步比蓝牙快不少）；在手表上连按两下数码表冠（Digital Crown），把 Shortcuts 左滑关掉再重开，还不行就重启一次手表。
- **怎么看 Worker 部署成功没**：浏览器直接打开 Worker 根地址，看到 `Watch AI Worker is running.` 就正常。
- **当前状态说明**：这套架构（Cloudflare Worker + KV + Tavily）已在 Apple Watch Series 10 真机跑通（原自用 Gemini 版）；现在放出来的 OpenAI 兼容版核心逻辑跑过模拟测试，还没用真实第三方 Key 联调过，有问题欢迎开 Issue 反馈。

## License

[MIT License](./LICENSE)
