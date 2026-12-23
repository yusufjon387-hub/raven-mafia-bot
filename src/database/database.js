const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const config = require('../config/config');
const { setEmojiOverrides } = require('../config/emojis');

const FILE_PATH = path.join(__dirname, 'data.json');

const DEFAULT_SHOP = {
  protection: { name: 'Himoya', emoji: '🥷', currency: 'dollars', price: 250, enabled: true, desc: 'Tungi hujumdan 1 marta himoyalaydi' },
  bulletproof: { name: 'Qotildan himoya', emoji: '💣', currency: 'dollars', price: 350, enabled: true, desc: 'Qotil va mafiya o‘qidan asraydi' },
  voteProtection: { name: 'Ovozdan himoya', emoji: '📜', currency: 'dollars', price: 300, enabled: true, desc: 'Kunduzgi osish ovozidan qutqaradi' },
  voiceProtection: { name: 'Ovoz berishdan himoya', emoji: '🔒', currency: 'dollars', price: 200, enabled: true, desc: 'Ovoz blokidan himoya' },
  weapon: { name: 'Miltiq', emoji: '🏹', currency: 'diamonds', price: 15, enabled: true, desc: 'Kuchli hujum quroli' },
  mask: { name: 'Maska', emoji: '🎭', currency: 'diamonds', price: 10, enabled: true, desc: 'Komissar tekshiruvida tinch aholi bo‘lib ko‘rinish' },
  fakeDocument: { name: 'Soxta hujjat', emoji: '📋', currency: 'dollars', price: 400, enabled: true, desc: 'Rol tekshiruvini chalg‘itadi' },
  verbena: { name: 'Verbena giyohi', emoji: '✨', currency: 'dollars', price: 300, enabled: true, desc: 'Vampir tishlashidan himoya' },
  ironShield: { name: 'Temir qalqon', emoji: '⚔️', currency: 'diamonds', price: 20, enabled: true, desc: 'Har qanday tungi hujumga qarshi qalqon' },
  stroker: { name: 'Stroker', emoji: '⚡', currency: 'diamonds', price: 25, enabled: true, desc: 'Maxsus tezkor ustunlik belgisi' },
};

const DEFAULT_SETTINGS = {
  maintenance: false,
  webAppUrl: config.publicUrl ? `${config.publicUrl}/app` : 'https://suga.app/app',
  newsChannel: 'https://t.me/RavenMafiaNews',
  ownerUsername: String(process.env.OWNER_USERNAME || 'uzs_orginal').replace(/^@/, ''),
  minPlayers: 4,
  defaultRegSec: 90,
  defaultNightSec: 45,
  defaultDaySec: 45,
  defaultVoteSec: 35,
  weeklyPrizeDiamonds: 50,
  winRewardDollars: 150,
  winRewardCoins: 25,
  playRewardDollars: 40,
};

const data = {
  games: {},
  users: {},
  stats: {},
  groups: {},
  giveaways: {},
  promos: {},
  admins: [...config.ownerIds],
  channels: [],
  shop: JSON.parse(JSON.stringify(DEFAULT_SHOP)),
  videos: { start: '', night: '', day: '', win: '' },
  ads: { enabled: false, text: '', url: '' },
  emojis: {},
  disabledRoles: [],
  settings: { ...DEFAULT_SETTINGS },
};

function loadDatabase() {
  try {
    if (fs.existsSync(FILE_PATH)) {
      const raw = fs.readFileSync(FILE_PATH, 'utf8');
      if (raw.trim()) {
        const parsed = JSON.parse(raw);
        if (parsed.games) data.games = parsed.games;
        if (parsed.users) data.users = parsed.users;
        if (parsed.stats) data.stats = parsed.stats;
        if (parsed.groups) data.groups = parsed.groups;
        if (parsed.giveaways) data.giveaways = parsed.giveaways;
        if (parsed.promos) data.promos = parsed.promos;
        if (Array.isArray(parsed.admins)) {
          const set = new Set([...config.ownerIds, ...parsed.admins.map(Number).filter(Boolean)]);
          data.admins = [...set];
        }
        if (Array.isArray(parsed.channels)) data.channels = parsed.channels;
        if (parsed.shop) data.shop = { ...JSON.parse(JSON.stringify(DEFAULT_SHOP)), ...parsed.shop };
        if (parsed.videos) data.videos = { ...data.videos, ...parsed.videos };
        if (parsed.ads) data.ads = { ...data.ads, ...parsed.ads };
        if (parsed.emojis) {
          data.emojis = parsed.emojis;
          setEmojiOverrides(data.emojis);
        }
        if (Array.isArray(parsed.disabledRoles)) data.disabledRoles = parsed.disabledRoles;
        if (parsed.settings) data.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
      }
    }
  } catch (err) {
    console.error('Database load error:', err.message);
  }
}

loadDatabase();

let dirty = false;
let saveTimer = null;
let maxWaitTimer = null;
let writeChain = Promise.resolve();

async function performWrite() {
  if (!dirty) return;
  dirty = false;
  const snapshot = JSON.stringify(data);
  const tempPath = FILE_PATH + '.tmp';
  await fsp.writeFile(tempPath, snapshot, 'utf8');
  await fsp.rename(tempPath, FILE_PATH);
}

function scheduleFlush() {
  writeChain = writeChain
    .then(() => performWrite())
    .catch((err) => console.error('Async DB save error:', err.message));
  return writeChain;
}

function save() {
  dirty = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (maxWaitTimer) {
      clearTimeout(maxWaitTimer);
      maxWaitTimer = null;
    }
    scheduleFlush();
  }, 350);
  if (saveTimer.unref) saveTimer.unref();

  if (!maxWaitTimer) {
    maxWaitTimer = setTimeout(() => {
      maxWaitTimer = null;
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      scheduleFlush();
    }, 2000);
    if (maxWaitTimer.unref) maxWaitTimer.unref();
  }
}

function saveSync() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (maxWaitTimer) {
    clearTimeout(maxWaitTimer);
    maxWaitTimer = null;
  }
  dirty = false;
  try {
    const tempPath = FILE_PATH + '.tmp';
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, FILE_PATH);
  } catch (err) {
    console.error('Sync DB save error:', err.message);
  }
}

function getData() {
  return data;
}

function ensureUser(user) {
  if (!user || !user.id) return null;
  const id = String(user.id);
  if (!data.users[id]) {
    data.users[id] = {
      id: Number(user.id),
      name: user.first_name || user.name || 'Player',
      username: user.username || null,
      dollars: 100,
      coins: 10,
      eternalCoins: 0,
      diamonds: 0,
      inventory: {},
      vipUntil: 0,
      banned: false,
      lang: 'uz',
      partnerId: null,
      partnerName: null,
      partnerSince: 0,
      stroker: 0,
      createdAt: Date.now(),
      lastSeen: Date.now(),
    };
    save();
  } else {
    const u = data.users[id];
    let changed = false;
    if (user.first_name && u.name !== user.first_name) {
      u.name = user.first_name;
      changed = true;
    }
    if (user.username !== undefined && u.username !== (user.username || null)) {
      u.username = user.username || null;
      changed = true;
    }
    if (!u.inventory) {
      u.inventory = {};
      changed = true;
    }
    if (u.eternalCoins === undefined) {
      u.eternalCoins = 0;
      changed = true;
    }
    if (u.stroker === undefined) {
      u.stroker = 0;
      changed = true;
    }
    u.lastSeen = Date.now();
    if (changed) save();
  }
  if (!data.stats[id]) {
    data.stats[id] = { games: 0, wins: 0, kills: 0, weeklyScore: 0, lastRole: null };
  }
  return data.users[id];
}

function ensureGroup(chat) {
  if (!chat || !chat.id) return null;
  const id = String(chat.id);
  if (!data.groups[id]) {
    data.groups[id] = {
      chatId: Number(chat.id),
      title: chat.title || 'Guruh',
      username: chat.username || null,
      lang: 'uz',
      proUntil: 0,
      diamondPool: 0,
      admins: [],
      settings: {
        minPlayers: data.settings.minPlayers || 4,
        regSec: data.settings.defaultRegSec || 90,
        nightSec: data.settings.defaultNightSec || 45,
        daySec: data.settings.defaultDaySec || 45,
        voteSec: data.settings.defaultVoteSec || 35,
        allowItems: true,
        protectNewbies: false,
        pinLobby: true,
      },
      gamesPlayed: 0,
      createdAt: Date.now(),
    };
    save();
  } else {
    const g = data.groups[id];
    let changed = false;
    if (chat.title && g.title !== chat.title) {
      g.title = chat.title;
      changed = true;
    }
    if (chat.username !== undefined && g.username !== (chat.username || null)) {
      g.username = chat.username || null;
      changed = true;
    }
    if (!g.settings) {
      g.settings = {
        minPlayers: data.settings.minPlayers || 4,
        regSec: data.settings.defaultRegSec || 90,
        nightSec: data.settings.defaultNightSec || 45,
        daySec: data.settings.defaultDaySec || 45,
        voteSec: data.settings.defaultVoteSec || 35,
        allowItems: true,
        protectNewbies: false,
        pinLobby: true,
      };
      changed = true;
    }
    if (changed) save();
  }
  return data.groups[id];
}

function isAdmin(userId) {
  const n = Number(userId);
  if (!n) return false;
  if (config.ownerIds.includes(n)) return true;
  return data.admins.includes(n);
}

function isOwner(userId) {
  return config.ownerIds.includes(Number(userId));
}

function isVip(user) {
  return Boolean(user && Number(user.vipUntil || 0) > Date.now());
}

function isProGroup(group) {
  return Boolean(group && Number(group.proUntil || 0) > Date.now());
}

function findUserByQuery(query) {
  const q = String(query || '').trim().replace(/^@/, '').toLowerCase();
  if (!q) return null;
  if (data.users[q]) return data.users[q];
  for (const u of Object.values(data.users)) {
    if (u.username && u.username.toLowerCase() === q) return u;
    if (String(u.id) === q) return u;
    if (u.name && u.name.toLowerCase().includes(q)) return u;
  }
  return null;
}

module.exports = {
  FILE_PATH,
  DEFAULT_SHOP,
  DEFAULT_SETTINGS,
  getData,
  save,
  saveSync,
  scheduleFlush,
  ensureUser,
  ensureGroup,
  isAdmin,
  isOwner,
  isVip,
  isProGroup,
  findUserByQuery,
};
