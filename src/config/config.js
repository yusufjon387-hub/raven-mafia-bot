require('dotenv').config();

const parseIds = (raw) =>
  String(raw || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

const ownerIds = parseIds(process.env.OWNER_IDS || process.env.OWNER_ID || '');
const ownerId = Number(process.env.OWNER_ID || ownerIds[0] || 0);

function buildBotsList() {
  const list = [];
  const seenTokens = new Set();

  const pushBot = (key, token, title, upper, emoji) => {
    const clean = String(token || '').trim();
    if (!clean || seenTokens.has(clean)) return;
    seenTokens.add(clean);
    list.push({ key, token: clean, title, upper, emoji });
  };

  pushBot(
    'raven',
    process.env.BOT_TOKEN,
    process.env.BOT_TITLE || 'Raven Mafia',
    process.env.BOT_NAME || 'RAVEN MAFIA',
    '🖤'
  );

  pushBot(
    'almex',
    process.env.ALMEX_BOT_TOKEN || process.env.BOT_TOKEN_2,
    process.env.ALMEX_BOT_TITLE || 'Almex Mafia',
    process.env.ALMEX_BOT_NAME || 'ALMEX MAFIA',
    '👑'
  );

  const extra = String(process.env.BOT_TOKENS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  extra.forEach((tok, idx) => {
    const k = idx === 0 && list.length === 0 ? 'raven' : idx === 1 && !list.some((b) => b.key === 'almex') ? 'almex' : `bot${idx + 1}`;
    const isAlmex = k === 'almex';
    pushBot(k, tok, isAlmex ? 'Almex Mafia' : 'Raven Mafia', isAlmex ? 'ALMEX MAFIA' : 'RAVEN MAFIA', isAlmex ? '👑' : '🖤');
  });

  return list;
}

const bots = buildBotsList();

module.exports = {
  token: bots[0]?.token || '',
  bots,
  ownerId,
  ownerIds: ownerIds.length ? ownerIds : ownerId ? [ownerId] : [],
  appName: 'Raven & Almex Mafia Bot',
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  domain: process.env.APP_DOMAIN || 'suga.app',
  publicUrl: (process.env.PUBLIC_URL || process.env.WEBHOOK_URL || 'https://suga.app').replace(/\/+$/, ''),
  webhookUrl: (process.env.WEBHOOK_URL || '').replace(/\/+$/, ''),
  webhookSecret: process.env.WEBHOOK_SECRET || 'raven-mafia-suga-secret',
};
