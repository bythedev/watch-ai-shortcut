export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check endpoint
    if (request.method === "GET" && url.pathname === "/") {
      return new Response("Watch AI Worker is running.", { status: 200 });
    }

    // Require ACCESS_TOKEN for all protected routes
    if (!env.ACCESS_TOKEN || request.headers.get("x-access-token") !== env.ACCESS_TOKEN) {
      return new Response("Unauthorized", { status: 401 });
    }

    // 1. New Chat: Clear cloud chat history only, keep the current model
    if (url.pathname === "/new-chat" && request.method === "POST") {
      await env.CHAT_KV.delete("history");
      return Response.json({ ok: true, message: "New chat started" });
    }

    // 2. Choose Model: Switch the model only, preserving conversation context
    if (url.pathname === "/set-model" && request.method === "POST") {
      const { model } = await request.json();
      if (model) await env.CHAT_KV.put("curModel", model);
      return Response.json({ ok: true, model });
    }

    // 3. Chat endpoint: Compatible with both /chat and /v1beta/interactions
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
          reply: "[Config Notice] Please set your API Key in the Shortcut or Cloudflare environment variables first.",
          steps: [{ content: [{ text: "[Config Notice] Please set your API Key in the Shortcut or Cloudflare environment variables first." }] }],
        });
      }

      const rawInput = typeof body.input === "string" ? body.input : (body.message || "");
      let userContent = rawInput;

      // Optional: Trigger Tavily free web search based on keywords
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
              userContent = `User question: ${rawInput}\n\n[Web Search Results (${today})]\n${snippets}\n\nPlease answer directly and concisely based on the real-time search results above.`;
            }
          }
        } catch (_) {}
      }

      // Load the last 10 rounds of chat history from KV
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
        "You are a pocket AI assistant running on Apple Watch. Reply concisely and conversationally in 2 to 4 sentences so it is easy to read on a small screen.";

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
          const text = `[${curModel} Error] ${errMsg}`;
          return Response.json({
            reply: text,
            steps: [{ content: [{ text }] }],
          });
        }

        const reply = data?.choices?.[0]?.message?.content?.trim() || "(No content returned by model)";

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
        const text = `[Network Error] ${err.message}`;
        return Response.json({
          reply: text,
          steps: [{ content: [{ text }] }],
        });
      }
    }

    return new Response("Watch AI Worker is running.", { status: 200 });
  },
};
