require('dotenv').config();

const parseIds = (raw) =>
  String(raw || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

const ownerIds = parseIds(process.env.OWNER_IDS || process.env.OWNER_ID || '');
const ownerId = Number(process.env.OWNER_ID || ownerIds[0] || 0);

module.exports = {
  token: process.env.BOT_TOKEN || '',
  ownerId,
  ownerIds: ownerIds.length ? ownerIds : ownerId ? [ownerId] : [],
  appName: 'Raven Mafia Bot',
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  domain: process.env.APP_DOMAIN || 'suga.app',
  publicUrl: (process.env.PUBLIC_URL || process.env.WEBHOOK_URL || 'https://suga.app').replace(/\/+$/, ''),
  webhookUrl: (process.env.WEBHOOK_URL || '').replace(/\/+$/, ''),
  webhookSecret: process.env.WEBHOOK_SECRET || 'raven-mafia-suga-secret',
};
