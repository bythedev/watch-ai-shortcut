export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. New Chat：只清空云端对话历史，保留当前模型
    if (url.pathname === "/new-chat" && request.method === "POST") {
      await env.CHAT_KV.delete("history");
      return Response.json({ ok: true, message: "已开启新对话" });
    }

    // 2. Choose Model：只切换模型，保留上下文不丢失
    if (url.pathname === "/set-model" && request.method === "POST") {
      const { model } = await request.json();
      if (model) await env.CHAT_KV.put("curModel", model);
      return Response.json({ ok: true, model });
    }

    // 3. 聊天接口：同时兼容 /chat 与 /v1beta/interactions
    if (
      (url.pathname === "/chat" || url.pathname === "/v1beta/interactions") &&
      request.method === "POST"
    ) {
      const body = await request.json();
      const defaultModel = env.DEFAULT_MODEL || "deepseek-chat";
      const curModel = (await env.CHAT_KV.get("curModel")) || defaultModel;

      const authHeader = request.headers.get("authorization") || "";
      const apiKey =
        authHeader.replace(/^Bearer\s+/i, "").trim() ||
        request.headers.get("x-api-key") ||
        request.headers.get("x-goog-api-key") ||
        env.OPENAI_API_KEY ||
        "";

      const baseUrl = (env.OPENAI_BASE_URL || "https://api.deepseek.com/v1").replace(/\/+$/, "");

      if (!apiKey || apiKey === "YOUR_API_KEY") {
        return Response.json({
          reply: "[配置提示] 请先在快捷指令或 Cloudflare 环境变量中填写你的 API Key。",
          steps: [{ content: [{ text: "[配置提示] 请先在快捷指令或 Cloudflare 环境变量中填写你的 API Key。" }] }],
        });
      }

      const rawInput = typeof body.input === "string" ? body.input : (body.message || "");
      let userContent = rawInput;

      // 可选：关键词触发 Tavily 免费联网搜索
      const needSearch = /搜|查一下|查查|新闻|天气|热搜|今天|最新|实时|比分|股价|价格|汇率|search/i.test(rawInput);
      if (needSearch && env.TAVILY_API_KEY) {
        try {
          const searchRes = await fetch("https://api.tavily.com/search", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${env.TAVILY_API_KEY}`,
            },
            body: JSON.stringify({
              query: rawInput,
              search_depth: "fast",
              max_results: 3,
            }),
          });
          if (searchRes.ok) {
            const searchData = await searchRes.json();
            const snippets = (searchData.results || [])
              .map((r, i) => `${i + 1}. ${r.title}: ${(r.content || "").slice(0, 300)}`)
              .join("\n");
            if (snippets) {
              const today = new Date().toISOString().slice(0, 10);
              userContent = `用户问题：${rawInput}\n\n[联网搜索结果（${today}）]\n${snippets}\n\n请结合以上实时搜索结果直接简洁回答。`;
            }
          }
        } catch (_) {}
      }

      // 从 KV 读取最近 10 轮历史对话
      let history = [];
      try {
        const saved = await env.CHAT_KV.get("history");
        if (saved) history = JSON.parse(saved);
      } catch (_) {
        history = [];
      }

      const systemPrompt =
        body.system_instruction ||
        env.SYSTEM_PROMPT ||
        "你是运行在 Apple Watch 上的随身 AI 助手。请用简洁、口语化的中文回复，每次控制在 2 到 4 句话以内，方便在小屏幕上快速阅读。";

      const messages = [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: userContent },
      ];

      try {
        const upstream = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: curModel,
            messages,
          }),
        });

        const data = await upstream.json();

        if (!upstream.ok) {
          const errMsg = data?.error?.message || JSON.stringify(data);
          const text = `[${curModel} 报错] ${errMsg}`;
          return Response.json({
            reply: text,
            steps: [{ content: [{ text }] }],
          });
        }

        const reply = data?.choices?.[0]?.message?.content?.trim() || "(模型未返回内容)";

        const updatedHistory = [
          ...history,
          { role: "user", content: rawInput },
          { role: "assistant", content: reply },
        ].slice(-20);
        await env.CHAT_KV.put("history", JSON.stringify(updatedHistory));

        return Response.json({
          reply,
          model: curModel,
          steps: [{ content: [{ text: reply }] }],
          outputs: [{ text: reply }],
        });
      } catch (err) {
        const text = `[网络异常] ${err.message}`;
        return Response.json({
          reply: text,
          steps: [{ content: [{ text }] }],
        });
      }
    }

    return new Response("Watch AI Worker is running.", { status: 200 });
  },
};
