const { getData, save, ensureUser, ensureGroup } = require('../../database/database');
const ROLES = require('../roles/roles');

const timers = new Map();

const CODENAMES = [
  'Qora Qarg‘a', 'Tungi Bo‘ri', 'Sirli Soya', 'Kumush O‘q', 'Yashirin Shifokor',
  'Oltin Maska', 'Shamol Ruhi', 'Qizil Atirgul', 'Temir Qalqon', 'Tuman Ovchisi',
  'Yulduz Kuzatuvchi', 'Sirli Muhbir', 'Zulmat Qo‘riqchisi', 'Oq Lo‘chin',
  'Buzilgan Soat', 'Muzli Shamol', 'Xazina Izlovchi', 'Tungi Qo‘ng‘iroq',
];

function resolveGameKey(chatId, botKey = null) {
  const raw = String(chatId);
  if (raw.includes(':')) return raw;
  const games = getData().games;
  if (botKey) {
    const scoped = `${botKey}:${raw}`;
    if (games[scoped] || !games[raw]) return scoped;
  }
  return raw;
}

function getGame(id, botKey = null) {
  const games = getData().games;
  if (botKey) {
    const scoped = games[`${botKey}:${id}`];
    if (scoped) return scoped;
  }
  return games[String(id)] || null;
}

function getAllActiveGames() {
  return Object.values(getData().games).filter((g) => g && g.status !== 'finished');
}

function createGame(chat, user, mode = 'classic', botKey = 'raven') {
  const data = getData();
  const gameKey = `${botKey}:${chat.id}`;
  const existing = data.games[gameKey];
  if (existing && existing.status !== 'finished') {
    return { ok: false, reason: 'exists', game: existing };
  }
  ensureGroup(chat);
  ensureUser(user);
  const grp = data.groups[String(chat.id)];
  const regSec = grp?.settings?.regSec || data.settings.defaultRegSec || 90;

  data.games[gameKey] = {
    gameKey,
    botKey,
    chatId: Number(chat.id),
    chatTitle: chat.title || 'Guruh',
    host: Number(user.id),
    hostName: user.first_name || 'Host',
    status: 'waiting',
    mode, // classic | vs | swap | nick
    players: {},
    day: 0,
    phaseToken: 1,
    actions: {},
    votes: {},
    createdAt: Date.now(),
    regEndsAt: Date.now() + regSec * 1000,
    lobbyMsgId: null,
    log: [],
  };

  addPlayer(gameKey, user);
  save();
  return { ok: true, game: data.games[gameKey] };
}

function addPlayer(idOrKey, user, botKey = null) {
  const g = getGame(idOrKey, botKey);
  if (!g || g.status !== 'waiting') return 'no_game';
  const uid = String(user.id);
  if (g.players[uid]) return 'joined';
  ensureUser(user);
  const usedNicks = new Set(Object.values(g.players).map((p) => p.codename));
  const freeNick = CODENAMES.find((c) => !usedNicks.has(c)) || `O‘yinchi #${Object.keys(g.players).length + 1}`;
  g.players[uid] = {
    id: Number(user.id),
    name: user.first_name || 'O‘yinchi',
    username: user.username || null,
    codename: freeNick,
    alive: true,
    role: null,
    luckyUsed: false,
    masked: false,
    protected: false,
    blocked: false,
  };
  save();
  return 'success';
}

function joinGame(id, user, botKey = null) {
  return addPlayer(id, user, botKey);
}

function leaveGame(id, userId, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'waiting' || !g.players[String(userId)]) return false;
  delete g.players[String(userId)];
  save();
  return true;
}

function extendRegistration(id, addSec = 30, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'waiting') return null;
  g.regEndsAt = Math.max(Date.now(), g.regEndsAt || Date.now()) + addSec * 1000;
  save();
  return g.regEndsAt;
}

function alive(g) {
  return Object.values(g.players).filter((p) => p.alive);
}

function player(g, id) {
  return g.players[String(id)];
}

function displayName(g, p) {
  if (!p) return 'Noma’lum';
  return g.mode === 'nick' ? (p.codename || p.name) : p.name;
}

const MAX_TIMEOUT_MS = 2147483647;

function setTimer(id, fn, ms, botKey = null) {
  const key = resolveGameKey(id, botKey);
  clearTimer(key);
  const targetAt = Date.now() + Math.max(0, Number(ms) || 0);

  const scheduleStep = () => {
    const remaining = targetAt - Date.now();
    if (remaining <= 0) {
      timers.delete(key);
      try {
        fn();
      } catch (e) {
        console.error('Timer error:', e);
      }
      return;
    }
    const chunk = Math.min(remaining, MAX_TIMEOUT_MS);
    const t = setTimeout(() => {
      if (targetAt - Date.now() > 0) {
        scheduleStep();
        return;
      }
      timers.delete(key);
      try {
        fn();
      } catch (e) {
        console.error('Timer error:', e);
      }
    }, chunk);
    if (t.unref) t.unref();
    timers.set(key, t);
  };

  scheduleStep();
}

function clearTimer(id, botKey = null) {
  const key = resolveGameKey(id, botKey);
  const t = timers.get(key);
  if (t) clearTimeout(t);
  timers.delete(key);
}

function shuffle(a) {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildRolePool(n, mode, disabledRoles = []) {
  const disabled = new Set(disabledRoles);
  const ok = (id) => !disabled.has(id);

  if (mode === 'vs') {
    const mafiaCount = Math.max(1, Math.floor(n / 3));
    const pool = ['don', ...Array(Math.max(0, mafiaCount - 1)).fill('mafia')];
    const townSpecials = ['commissioner', 'doctor', 'guard', 'hunter', 'sergeant', 'healer', 'king'].filter(ok);
    while (pool.length < n) {
      if (townSpecials.length) pool.push(townSpecials.shift());
      else pool.push('citizen');
    }
    return shuffle(pool.slice(0, n));
  }

  const mafiaCount = Math.max(1, Math.floor(n / 4));
  const pool = [ok('don') ? 'don' : 'mafia'];
  for (let i = 1; i < mafiaCount; i++) {
    if (i === 1 && n >= 7 && ok('lawyer')) pool.push('lawyer');
    else if (i === 2 && n >= 10 && ok('poisoner')) pool.push('poisoner');
    else pool.push('mafia');
  }

  const neutrals = n >= 7 ? ['killer', 'suicide', 'vampire', 'witch'].filter(ok) : [];
  if (neutrals.length && n >= 7) {
    pool.push(neutrals[Math.floor(Math.random() * neutrals.length)]);
  }

  const townPool = [
    'commissioner',
    'doctor',
    'guard',
    'hunter',
    'healer',
    'journalist',
    'lucky',
    'sergeant',
    'wanderer',
    'gentleman',
    'santa',
  ].filter(ok);

  for (const r of townPool) {
    if (pool.length >= n) break;
    pool.push(r);
  }
  while (pool.length < n) pool.push('citizen');
  return shuffle(pool.slice(0, n));
}

function assignRoles(g) {
  const data = getData();
  const ps = shuffle(alive(g));
  const roles = buildRolePool(ps.length, g.mode, data.disabledRoles || []);
  ps.forEach((p, i) => {
    p.role = roles[i];
    if (!data.stats[String(p.id)]) {
      data.stats[String(p.id)] = { games: 0, wins: 0, kills: 0, weeklyScore: 0, lastRole: null };
    }
    data.stats[String(p.id)].lastRole = ROLES.getRole(roles[i]).name;
  });
}

function swapRolesIfNeeded(g) {
  if (g.mode !== 'swap') return false;
  const ps = alive(g);
  if (ps.length < 3) return false;
  const roles = shuffle(ps.map((p) => p.role));
  ps.forEach((p, i) => {
    p.role = roles[i];
  });
  return true;
}

function startGame(id, botKey = null) {
  const g = getGame(id, botKey);
  if (!g) return false;
  const data = getData();
  const minPlayers = data.groups[String(g.chatId)]?.settings?.minPlayers || data.settings.minPlayers || 4;
  if (g.status !== 'waiting' || alive(g).length < minPlayers) return false;
  assignRoles(g);
  g.status = 'night';
  g.day = 1;
  g.phaseToken = (g.phaseToken || 1) + 1;
  g.actions = {};
  g.votes = {};
  save();
  return true;
}

function action(id, actorId, targetId, mode, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'night') return 'phase';
  const a = player(g, actorId);
  const t = player(g, targetId);
  if (!a || !a.alive || !t || !t.alive) return 'player';
  if (a.id === t.id && !['heal', 'protect', 'observe'].includes(mode)) return 'self';
  if (g.actions[String(actorId)]) return 'already';
  g.actions[String(actorId)] = { actor: Number(actorId), target: Number(targetId), mode, role: a.role };
  save();
  return 'ok';
}

function vote(id, actorId, targetId, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'day') return 'phase';
  const a = player(g, actorId);
  const t = player(g, targetId);
  if (!a || !a.alive || !t || !t.alive) return 'player';
  g.votes[String(actorId)] = Number(targetId);
  save();
  return 'ok';
}

function resolveNight(id, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'night') return null;
  const data = getData();
  const allowItems = data.groups[String(g.chatId)]?.settings?.allowItems !== false;
  const actions = Object.values(g.actions);
  const dead = new Set();
  const protectedSet = new Set();
  const events = [];

  for (const a of actions) {
    if (['heal', 'protect'].includes(a.mode)) protectedSet.add(String(a.target));
  }

  for (const a of actions) {
    if (['kill', 'poison', 'bite'].includes(a.mode)) {
      const target = player(g, a.target);
      const actor = player(g, a.actor);
      if (!target || !target.alive) continue;
      if (protectedSet.has(String(a.target))) {
        events.push({ privateTo: target.id, text: '🛡 Siz bu tun hujumdan qutqarildingiz!' });
        continue;
      }
      if (target.role === 'lucky' && !target.luckyUsed) {
        target.luckyUsed = true;
        events.push({ privateTo: target.id, text: '🤞 Omadingiz chopdi! Birinchi hujumdan omon qoldingiz.' });
        continue;
      }
      const uTarget = data.users[String(target.id)];
      if (allowItems && uTarget?.inventory) {
        if ((uTarget.inventory.ironShield || 0) > 0) {
          uTarget.inventory.ironShield--;
          events.push({ privateTo: target.id, text: '⚔️ Temir qalqon sizni tungi hujumdan saqlab qoldi!' });
          continue;
        }
        if (a.mode === 'kill' && (uTarget.inventory.bulletproof || 0) > 0) {
          uTarget.inventory.bulletproof--;
          events.push({ privateTo: target.id, text: '💣 Qotildan himoya buyumingiz ishga tushdi!' });
          continue;
        }
        if (a.mode === 'bite' && (uTarget.inventory.verbena || 0) > 0) {
          uTarget.inventory.verbena--;
          events.push({ privateTo: target.id, text: '✨ Verbena giyohi sizni vampirdan saqladi!' });
          continue;
        }
        if ((uTarget.inventory.protection || 0) > 0) {
          uTarget.inventory.protection--;
          events.push({ privateTo: target.id, text: '🥷 Himoya buyumingiz hayotingizni saqlab qoldi!' });
          continue;
        }
      }
      dead.add(String(a.target));
      if (actor && data.stats[String(actor.id)]) {
        data.stats[String(actor.id)].kills = (data.stats[String(actor.id)].kills || 0) + 1;
      }
    }
  }

  for (const deadId of dead) {
    const p = player(g, deadId);
    if (p) p.alive = false;
  }

  for (const a of actions) {
    if (a.mode === 'observe') {
      const t = player(g, a.target);
      const actor = player(g, a.actor);
      if (t && actor) {
        const uTarget = data.users[String(t.id)];
        let shownRole = ROLES.getRole(t.role).name;
        if (allowItems && uTarget?.inventory && (uTarget.inventory.mask || 0) > 0) {
          uTarget.inventory.mask--;
          shownRole = 'Tinch aholi (Maska)';
        } else if (allowItems && uTarget?.inventory && (uTarget.inventory.fakeDocument || 0) > 0) {
          uTarget.inventory.fakeDocument--;
          shownRole = 'Tinch aholi (Soxta hujjat)';
        }
        events.push({
          privateTo: actor.id,
          text: `🕵️‍♂️ Tekshiruv natijasi: <b>${displayName(g, t)}</b> — <b>${shownRole}</b>`,
        });
      }
    }
  }

  g.actions = {};
  g.votes = {};
  g.status = 'day';
  g.phaseToken = (g.phaseToken || 1) + 1;

  const winner = checkWinner(g);
  if (winner) g.status = 'finished';

  save();
  return {
    dead: [...dead].map((x) => {
      const p = player(g, x);
      return p ? `${displayName(g, p)} (${ROLES.getRole(p.role).name})` : null;
    }).filter(Boolean),
    events,
    winner,
  };
}

function resolveVote(id, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'day') return null;
  const data = getData();
  const allowItems = data.groups[String(g.chatId)]?.settings?.allowItems !== false;
  const counts = {};
  for (const [voterId, target] of Object.entries(g.votes)) {
    const voter = player(g, voterId);
    const weight = voter && ['king', 'gentleman'].includes(voter.role) ? 2 : 1;
    counts[target] = (counts[target] || 0) + weight;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  let executed = null;
  let savedByItem = false;
  let suicideWinner = null;

  if (sorted.length && (!sorted[1] || sorted[0][1] > sorted[1][1])) {
    const candidate = player(g, sorted[0][0]);
    if (candidate) {
      const uTarget = data.users[String(candidate.id)];
      if (allowItems && uTarget?.inventory && (uTarget.inventory.voteProtection || 0) > 0) {
        uTarget.inventory.voteProtection--;
        savedByItem = displayName(g, candidate);
      } else {
        executed = candidate;
        executed.alive = false;
        if (executed.role === 'suicide') {
          suicideWinner = `${displayName(g, executed)} (Suitsid)`;
        }
      }
    }
  }

  g.votes = {};
  const result = suicideWinner || checkWinner(g);
  if (result) g.status = 'finished';
  save();
  return {
    executed: executed ? `${displayName(g, executed)} (${ROLES.getRole(executed.role).name})` : null,
    savedByItem,
    winner: result,
  };
}

function checkWinner(g) {
  const alivePlayers = alive(g);
  const mafia = alivePlayers.filter((p) => ROLES.getRole(p.role).team === 'mafia').length;
  const town = alivePlayers.filter((p) => ROLES.getRole(p.role).team === 'town').length;
  const killers = alivePlayers.filter((p) =>
    ['killer', 'true_vampire', 'vampire', 'wolf', 'hybrid'].includes(p.role)
  ).length;
  if (!alivePlayers.length) return 'Hech kim';
  if (!mafia && !killers) return 'Shahar aholisi';
  if (mafia >= town + killers && killers === 0) return 'Mafiya';
  if (alivePlayers.length === 1) return `${displayName(g, alivePlayers[0])} (${ROLES.getRole(alivePlayers[0].role).name})`;
  return null;
}

function rewardGameEnd(g, winnerText) {
  const data = getData();
  const winDollars = Number(data.settings.winRewardDollars || 150);
  const winCoins = Number(data.settings.winRewardCoins || 25);
  const playDollars = Number(data.settings.playRewardDollars || 40);

  const isMafiaWin = String(winnerText).includes('Mafiya');
  const isTownWin = String(winnerText).includes('Shahar');

  for (const p of Object.values(g.players)) {
    const uid = String(p.id);
    if (!data.users[uid]) continue;
    if (!data.stats[uid]) data.stats[uid] = { games: 0, wins: 0, kills: 0, weeklyScore: 0, lastRole: null };
    data.stats[uid].games = (data.stats[uid].games || 0) + 1;
    const team = ROLES.getRole(p.role).team;
    const won =
      (isMafiaWin && team === 'mafia') ||
      (isTownWin && team === 'town') ||
      String(winnerText).includes(displayName(g, p));
    if (won) {
      data.stats[uid].wins = (data.stats[uid].wins || 0) + 1;
      data.stats[uid].weeklyScore = (data.stats[uid].weeklyScore || 0) + 10;
      data.users[uid].dollars = (data.users[uid].dollars || 0) + winDollars;
      data.users[uid].coins = (data.users[uid].coins || 0) + winCoins;
    } else {
      data.stats[uid].weeklyScore = (data.stats[uid].weeklyScore || 0) + 2;
      data.users[uid].dollars = (data.users[uid].dollars || 0) + playDollars;
    }
  }
  const grp = data.groups[String(g.chatId)];
  if (grp) grp.gamesPlayed = (grp.gamesPlayed || 0) + 1;
  save();
}

function beginNextNight(id, botKey = null) {
  const g = getGame(id, botKey);
  if (!g || g.status !== 'day') return false;
  const winner = checkWinner(g);
  if (winner) {
    g.status = 'finished';
    save();
    return winner;
  }
  g.day++;
  g.status = 'night';
  g.phaseToken = (g.phaseToken || 1) + 1;
  g.actions = {};
  g.votes = {};
  const swapped = swapRolesIfNeeded(g);
  save();
  return swapped ? 'swapped' : true;
}

function finish(id, botKey = null) {
  const g = getGame(id, botKey);
  if (!g) return false;
  g.status = 'finished';
  g.phaseToken = (g.phaseToken || 1) + 1;
  clearTimer(g.gameKey || id, botKey);
  save();
  return true;
}

function setLobbyMsg(id, mid, botKey = null) {
  const g = getGame(id, botKey);
  if (!g) return false;
  g.lobbyMsgId = mid;
  save();
  return true;
}

function scope(botKey) {
  return {
    getGame: (id) => getGame(id, botKey),
    createGame: (chat, user, mode) => createGame(chat, user, mode, botKey),
    joinGame: (id, user) => joinGame(id, user, botKey),
    leaveGame: (id, userId) => leaveGame(id, userId, botKey),
    extendRegistration: (id, addSec) => extendRegistration(id, addSec, botKey),
    alive,
    player,
    displayName,
    startGame: (id) => startGame(id, botKey),
    action: (id, actorId, targetId, mode) => action(id, actorId, targetId, mode, botKey),
    vote: (id, actorId, targetId) => vote(id, actorId, targetId, botKey),
    resolveNight: (id) => resolveNight(id, botKey),
    resolveVote: (id) => resolveVote(id, botKey),
    beginNextNight: (id) => beginNextNight(id, botKey),
    checkWinner,
    rewardGameEnd,
    finish: (id) => finish(id, botKey),
    setTimer: (id, fn, ms) => setTimer(id, fn, ms, botKey),
    clearTimer: (id) => clearTimer(id, botKey),
    setLobbyMsg: (id, mid) => setLobbyMsg(id, mid, botKey),
  };
}

module.exports = {
  getGame,
  getAllActiveGames,
  createGame,
  joinGame,
  leaveGame,
  extendRegistration,
  alive,
  player,
  displayName,
  startGame,
  action,
  vote,
  resolveNight,
  resolveVote,
  beginNextNight,
  checkWinner,
  rewardGameEnd,
  finish,
  setTimer,
  clearTimer,
  setLobbyMsg,
  scope,
};
