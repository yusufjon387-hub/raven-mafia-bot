const http = require('http');
const { webhookCallback } = require('grammy');
const config = require('./config/config');
const { getData } = require('./database/database');
const ROLES = require('./game/roles/roles');
const E = require('./game/engine/gameManager');

function renderWebAppHtml(botStatuses = []) {
  const data = getData();
  const users = Object.keys(data.users).length;
  const groups = Object.keys(data.groups).length;
  const active = E.getAllActiveGames().length;
  const top = Object.entries(data.stats)
    .sort((a, b) => (b[1].wins || 0) - (a[1].wins || 0))
    .slice(0, 10)
    .map(([uid, st], i) => {
      const u = data.users[uid];
      const name = String(u?.name || uid).replace(/[<>&"]/g, '');
      return `<tr><td>#${i + 1}</td><td>${name}</td><td>${st.wins || 0}</td><td>${st.games || 0}</td></tr>`;
    })
    .join('');

  const botsBadge = botStatuses.length
    ? botStatuses
        .map((b) => `<span style="display:inline-block;margin:4px 6px 0 0;padding:4px 10px;border-radius:999px;background:#1e293b;font-size:12px;">${b.emoji || '🤖'} @${String(b.username || b.key).replace(/[<>&"]/g, '')}</span>`)
        .join('')
    : '';

  const roleCards = ROLES.map(
    (r) =>
      `<div class="role ${r.team}"><b>${r.emoji} ${r.name}</b><span>${r.team.toUpperCase()}</span><p>${r.desc}</p></div>`
  ).join('');

  return `<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Raven & Almex Mafia — suga.app</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0b0f17; color:#e6edf3; padding:20px; }
  .wrap { max-width:860px; margin:0 auto; }
  .hero { background:linear-gradient(135deg,#161f33,#0f172a); border:1px solid #26324d; border-radius:16px; padding:24px; margin-bottom:20px; }
  .hero h1 { margin:0 0 8px; font-size:26px; }
  .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-top:16px; }
  .stat { background:#111827; border:1px solid #1f2937; border-radius:12px; padding:14px; }
  .stat b { font-size:22px; display:block; color:#60a5fa; }
  .card { background:#111827; border:1px solid #1f2937; border-radius:14px; padding:18px; margin-bottom:20px; }
  table { width:100%; border-collapse:collapse; }
  th,td { text-align:left; padding:8px 10px; border-bottom:1px solid #1f2937; font-size:14px; }
  .roles { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:10px; }
  .role { background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:12px; font-size:13px; }
  .role span { float:right; font-size:10px; padding:2px 6px; border-radius:6px; background:#1e293b; color:#93c5fd; }
  .role.mafia span { color:#fca5a5; }
  .role.neutral span { color:#fcd34d; }
  .role p { margin:6px 0 0; color:#94a3b8; }
</style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <h1>🖤 Raven & 👑 Almex Mafia</h1>
    <div>suga.app serverida barqaror ishlayotgan tezkor Mafia ekotizimi.</div>
    ${botsBadge ? `<div style="margin-top:8px;">${botsBadge}</div>` : ''}
    <div class="stats">
      <div class="stat"><b>${users}</b>Foydalanuvchilar</div>
      <div class="stat"><b>${groups}</b>Guruhlar</div>
      <div class="stat"><b>${active}</b>Faol o‘yinlar</div>
      <div class="stat"><b>${ROLES.length}</b>Rollar</div>
    </div>
  </div>
  <div class="card">
    <h3>🏆 Top O‘yinchilar</h3>
    <table><thead><tr><th>#</th><th>Ism</th><th>G‘alaba</th><th>O‘yin</th></tr></thead><tbody>${top || '<tr><td colspan="4">Hozircha ma’lumot yo‘q</td></tr>'}</tbody></table>
  </div>
  <div class="card">
    <h3>🎭 O‘yin Rollari</h3>
    <div class="roles">${roleCards}</div>
  </div>
</div>
</body>
</html>`;
}

function startServer(botsInput = null, botStatuses = []) {
  const webhookHandlers = new Map();

  if (config.webhookUrl && botsInput) {
    if (botsInput instanceof Map) {
      for (const [key, botInst] of botsInput.entries()) {
        const handler = webhookCallback(botInst, 'http', { secretToken: config.webhookSecret });
        webhookHandlers.set(`/webhook/${key}`, handler);
        if (!webhookHandlers.has('/webhook')) webhookHandlers.set('/webhook', handler);
      }
    } else {
      webhookHandlers.set('/webhook', webhookCallback(botsInput, 'http', { secretToken: config.webhookSecret }));
    }
  }

  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (req.method === 'POST' && webhookHandlers.has(urlPath)) {
      try {
        await webhookHandlers.get(urlPath)(req, res);
      } catch (err) {
        console.error('Webhook error:', err.message);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false }));
        }
      }
      return;
    }

    if (urlPath === '/health' || urlPath === '/') {
      const data = getData();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          app: config.appName,
          domain: config.domain,
          uptimeSec: Math.floor(process.uptime()),
          bots: botStatuses,
          users: Object.keys(data.users).length,
          groups: Object.keys(data.groups).length,
          activeGames: E.getAllActiveGames().length,
          maintenance: Boolean(data.settings.maintenance),
        })
      );
      return;
    }

    if (urlPath === '/app') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderWebAppHtml(botStatuses));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  return new Promise((resolve) => {
    server.listen(config.port, config.host, () => {
      console.log(`🌐 HTTP server (${config.domain}) listening on http://${config.host}:${config.port}`);
      resolve(server);
    });
  });
}

module.exports = { startServer };
