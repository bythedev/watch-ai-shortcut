# watch-ai-shortcut

English | [简体中文](./README_ZH.md)

A lightweight AI shortcut solution built for Apple Watch.

When trying the usual approaches—storing conversation context in Data Jar or local files—a long-standing watchOS bug caused Shortcuts to spin indefinitely. Moving both conversation history and model state to **Cloudflare Worker + KV** solves this completely: the watch only needs to send requests and display replies. Optional web search tool support is included, and it works over direct connections as well. 👍

By offloading chat history and active model state to Cloudflare Worker + KV, this project avoids the frequent hangs and spinning loops of reading/writing local files or Data Jar on watchOS, while supporting any OpenAI-compatible API.

## Features

- **Zero dependencies on Apple Watch**: Chat history and model state are stored in Cloudflare KV—no Data Jar or local files required.
- **Persistent context across model switches**: Switching models only updates `curModel` while preserving chat history; `New Chat` only clears history without resetting the selected model.
- **OpenAI-compatible**: Works with DeepSeek, SiliconFlow, OpenRouter, Kimi, and any provider supporting `/v1/chat/completions`.
- **Visible error messages**: API errors are surfaced directly in a popup alert for quick troubleshooting.

## Prerequisites

1. An iPhone and Apple Watch (with the built-in Shortcuts app).
2. A free Cloudflare account. If you want direct access on your watch in mainland China without a proxy, you will need to bind a custom domain; otherwise, the default `*.workers.dev` URL works fine.
3. An API Key, Base URL, and model ID (e.g., `deepseek-chat`) from any OpenAI-compatible provider.

## Deployment

### 1. Create a KV Namespace
1. Go to the Cloudflare Dashboard → **Storage & Databases → KV** in the left sidebar.
2. Click **Create a namespace** and give it a name, such as `CHAT_KV`.

### 2. Deploy the Worker
1. Go to **Compute → Workers & Pages → Create → Create Worker**.
2. Click **Edit code**, clear the default template, paste the contents of `worker.js` from this repository, and click **Deploy**.
3. Open the Worker's **Settings → Bindings** and add a **KV Namespace** binding:
   - **Variable name**: strictly `CHAT_KV`
   - **KV namespace**: select the namespace you created in step 1
4. Open **Settings → Variables and Secrets** and add the following environment variables:
   - `OPENAI_BASE_URL` (Text): e.g., `https://api.deepseek.com/v1` or `https://api.siliconflow.cn/v1`
   - `OPENAI_API_KEY` (Secret): your API key
   - `DEFAULT_MODEL` (Text, optional): default model ID, e.g., `deepseek-chat`
5. *(Optional for direct connection in mainland China)* Under **Domains & Routes**, bind a custom subdomain such as `ai.yourdomain.com`.

### 3. Import the Shortcut
1. Open this link on your iPhone to import: [WatchAI Shortcut (iCloud)](https://www.icloud.com/shortcuts/0e0abd13c05f4be38120f41f55e64d0a)
2. Open `WatchAI` in the editor and replace all **3 occurrences of `YOUR_DOMAIN`** with your Worker domain (keep the trailing paths `/set-model`, `/new-chat`, and `/v1beta/interactions`):
   - `/set-model` under the `Choose Model` branch
   - `/new-chat` under the `New Chat` branch
   - `/v1beta/interactions` in the main flow
3. In the **List** action inside the `Choose Model` branch, replace the placeholder `model names` with actual model IDs supported by your provider (e.g., `deepseek-chat`, `deepseek-reasoner`).
4. Tap the info button (`i`) at the bottom and make sure **Show on Apple Watch** is enabled.

## FAQ

- **The new shortcut doesn't appear on my Apple Watch**: Make sure your watch is connected to Wi-Fi (iCloud sync is much faster over Wi-Fi than Bluetooth). Double-press the Digital Crown, swipe left to force-close Shortcuts, and reopen it. If it still doesn't sync, restart the watch.
- **How do I check if the Worker deployed successfully?**: Open the Worker's root URL in a browser. If you see `Watch AI Worker is running.`, it is working properly.
- **Current status**: This architecture (Cloudflare Worker + KV) has been verified on an Apple Watch Series 10 (with the original personal Gemini version). The core logic of this public OpenAI-compatible version has passed mock tests, though it has not yet been tested end-to-end with a live third-party API key. Feel free to open an Issue if you run into any problems.

## License

[MIT License](./LICENSE)
