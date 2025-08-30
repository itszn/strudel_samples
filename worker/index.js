export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/samples/submit" && request.method === "POST") {
      try {
        const contentType = request.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          return new Response(JSON.stringify({ error: "expected application/json" }), { status: 400, headers: { "Content-Type": "application/json" } });
        }

        const body = await request.json().catch(() => ({}));
        const submittedUrl = typeof body?.url === "string" ? body.url.trim() : "";
        if (!submittedUrl) {
          return new Response(JSON.stringify({ error: "missing url" }), { status: 400, headers: { "Content-Type": "application/json" } });
        }

        const webhook = env.DISCORD_WEBHOOK;
        if (!webhook) {
          return new Response(JSON.stringify({ error: "server not configured" }), { status: 500, headers: { "Content-Type": "application/json" } });
        }

        const message = {
          content: `New sample pack submitted: ${submittedUrl}`,
          embeds: [
            {
              title: "New Sample Pack URL",
              description: submittedUrl,
            },
          ],
        };

        const discordResp = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(message),
        });

        if (!discordResp.ok) {
          return new Response(JSON.stringify({ error: "webhook failed", status: discordResp.status }), { status: 502, headers: { "Content-Type": "application/json" } });
        }

        return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
      } catch (err) {
        return new Response(JSON.stringify({ error: "unexpected error" }), { status: 500, headers: { "Content-Type": "application/json" } });
      }
    }

    return env.ASSETS.fetch(request);
  },
};