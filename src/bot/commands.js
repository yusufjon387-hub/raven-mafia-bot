const { InlineKeyboard } = require('grammy');
const E = require('../game/engine/gameManager');
const ROLES = require('../game/roles/roles');
const { getRole } = ROLES;
const { lobbyKeyboard, targetKeyboard } = require('../keyboards/gameKeyboard');
const { lobbyText, MODE_LABELS } = require('../utils/lobby');
const { pe, btn, urlBtn, webBtn } = require('../config/emojis');
const {
  getData,
  save,
  ensureUser,
  ensureGroup,
  isAdmin,
  isProGroup,
} = require('../database/database');
const {
  esc,
  mention,
  sendHtml,
  editHtml,
  answerCb,
  runConcurrent,
  scheduleLobbyEdit,
  clearLobbyEdit,
  checkRequiredChannels,
  isGroupAdmin,
  fmtNum,
  fmtDate,
} = require('../utils/tg');
const { registerAdminPanel } = require('./adminPanel');
const { registerEconomyCommands } = require('./economyCommands');

const BOT_COMMANDS = [
  { command: 'start', description: 'O‘yinni boshlash' },
  { command: 'game', description: 'Yangi o‘yin yaratish' },
  { command: 'vsgame', description: 'Jamoaviy o‘yin yaratish' },
  { command: 'sgame', description: 'Almashuvchi rollar o‘yinini yaratish' },
  { command: 'ngame', description: 'Bitta nik bilan o‘yin yaratish' },
  { command: 'roles', description: 'O‘yin rollarini ko‘rish' },
  { command: 'stop', description: 'O‘yinni to‘xtatish' },
  { command: 'leave', description: 'O‘yindan chiqish' },
  { command: 'extend', description: 'Vaqtni uzaytirish' },
  { command: 'profile', description: 'Profilingizni ko‘rish' },
  { command: 'shop', description: 'Do‘kon (buyumlar)' },
  { command: 'top', description: 'Guruh reytingi' },
  { command: 'give', description: 'Olmos yuborish' },
  { command: 'money', description: 'Dollar yuborish' },
  { command: 'send', description: 'Olmos sovg‘asi yaratish' },
  { command: 'psend', description: 'O‘yinchilarga olmos tarqatish' },
  { command: 'gsend', description: 'Guruh hisobiga olmos' },
  { command: 'change', description: 'Omad o‘yini (1 g‘olib hammasini oladi)' },
  { command: 'para', description: 'Para taklif qilish' },
  { command: 'mypara', description: 'Mening param' },
  { command: 'dpara', description: 'Parangizni bekor qilish' },
  { command: 'settings', description: 'Guruh o‘yin sozlamalari' },
  { command: 'grouplang', description: 'Guruh tilini o‘zgartirish' },
  { command: 'reload', description: 'Guruh ma’lumotlarini yangilash' },
  { command: 'ginfo', description: 'Guruh ma’lumoti (admin)' },
  { command: 'g', description: 'Buyum giveaway: /g <buyum> <jami> <g‘olib>' },
  { command: 'mgive', description: 'Dollar tarqatish: /mgive 10 5' },
  { command: 'ghimoya', description: 'Buyum giveaway: /ghimoya 10 5' },
  { command: 'gmaska', description: 'Maska giveaway' },
  { command: 'golmos', description: 'Olmos giveaway' },
  { command: 'gdollar', description: 'Dollar giveaway' },
  { command: 'gdollor', description: 'Dollar giveaway (muqobil yozilishi)' },
  { command: 'govoz', description: 'Ovoz himoyasi giveaway' },
  { command: 'gosish', description: 'Osish himoyasi giveaway' },
  { command: 'gmiltiq', description: 'Miltiq giveaway' },
  { command: 'ghujjat', description: 'Soxta hujjat giveaway' },
  { command: 'gqotil', description: 'Qotil himoyasi giveaway' },
  { command: 'resetgw', description: 'Faol tarqatmalarni bekor qilish (admin)' },
  { command: 'strokerinfo', description: 'Stroker ma’lumoti (reply, admin)' },
  { command: 'tstroker', description: 'Strokerni o‘tkazish (reply)' },
  { command: 'promo', description: 'Promo kod ishlatish' },
  { command: 'ping', description: 'Bot tezligini tekshirish' },
  { command: 'help', description: 'Yordam va buyruqlar' },
];

const ROLE_ACTIONS = {
  don: ['kill'],
  mafia: ['kill'],
  mercenary: ['kill'],
  commissioner: ['observe', 'kill'],
  sergeant: ['observe'],
  doctor: ['heal'],
  healer: ['heal'],
  guard: ['protect'],
  hunter: ['kill', 'observe'],
  poisoner: ['poison'],
  killer: ['kill'],
  true_vampire: ['bite'],
  vampire: ['bite'],
  wolf: ['kill'],
  hybrid: ['kill'],
  journalist: ['observe'],
  wanderer: ['observe'],
  magician: ['protect', 'observe'],
  witch: ['heal', 'poison'],
};

const ACTION_META = {
  kill: { label: 'O‘ldirish', emoji: '🔪' },
  observe: { label: 'Tekshirish', emoji: '🕵️‍♂️' },
  heal: { label: 'Davolash', emoji: '👨‍⚕️' },
  protect: { label: 'Himoya qilish', emoji: '🥷' },
  poison: { label: 'Zaharlarsh', emoji: '💣' },
  bite: { label: 'Tishlash', emoji: '🧛' },
};

function startMenuKeyboard(botUsername) {
  const data = getData();
  const ownerUser = (data.settings.ownerUsername || 'uzs_orginal').replace(/^@/, '');
  const newsUrl = data.settings.newsChannel || 'https://t.me/RavenMafiaNews';
  const webAppUrl = data.settings.webAppUrl || 'https://suga.app/app';

  return new InlineKeyboard()
    .add(urlBtn('O‘yinni guruhingizga qo‘shing', `https://t.me/${botUsername}?startgroup=true`, '🚀', 'primary'))
    .row()
    .add(btn('Pro Guruhlar', 'raven_pro', '👑'))
    .add(webBtn('Web ilova', webAppUrl, '🌐'))
    .row()
    .add(urlBtn('Bot egasi', `https://t.me/${ownerUser}`, '👮'))
    .add(urlBtn('Yangiliklar', newsUrl, '📰'))
    .row()
    .add(btn('Tilni o‘zgartirish', 'raven_language', '🌐'))
    .add(btn('Rollar', 'raven_roles', '🎭'))
    .row()
    .add(btn('Mening Profilim', 'raven_profile', '👤', 'success'))
    .add(btn('Do‘kon', 'open_shop', '🎁'));
}

module.exports = function registerCommands(
  bot,
  brand = { key: 'raven', title: 'Raven Mafia', upper: 'RAVEN MAFIA', emoji: '🖤' },
  botRegistry = null
) {
  const G = E.scope(brand.key);
  // Global lightweight guard middleware (anti-ban, maintenance, tracking)
  bot.use(async (ctx, next) => {
    if (ctx.from && !ctx.from.is_bot) {
      const u = ensureUser(ctx.from);
      const data = getData();
      if (u && u.banned && !isAdmin(ctx.from.id)) {
        if (ctx.callbackQuery) return answerCb(ctx, 'Siz botdan bloklangansiz.', true);
        return;
      }
      if (data.settings.maintenance && !isAdmin(ctx.from.id)) {
        if (ctx.callbackQuery) return answerCb(ctx, 'Texnik ishlar olib borilmoqda!', true);
        if (ctx.chat?.type === 'private') {
          return sendHtml(ctx.api, ctx.chat.id, `${pe('🔧')} <b>Texnik ishlar olib borilmoqda.</b>\nTez orada qaytamiz!`);
        }
        return;
      }
      if (ctx.chat && ['group', 'supergroup'].includes(ctx.chat.type)) {
        ensureGroup(ctx.chat);
      }
    }
    return next();
  });

  async function cleanupOldLobby(chatId, extraMsgId = null) {
    const grp = getData().groups[String(chatId)];
    const storedId = grp?.lastLobbyMsgIds?.[brand.key];
    let livePinnedId = null;
    try {
      const chatInfo = await bot.api.getChat(chatId);
      if (chatInfo?.pinned_message?.from?.id === bot.botInfo?.id) {
        livePinnedId = chatInfo.pinned_message.message_id;
      }
    } catch {}
    const ids = [...new Set([extraMsgId, storedId, livePinnedId].filter(Boolean))];
    for (const mid of ids) {
      try { await bot.api.unpinChatMessage(chatId, mid); } catch {}
      try { await bot.api.deleteMessage(chatId, mid); } catch {}
    }
    if (grp?.lastLobbyMsgIds?.[brand.key]) {
      delete grp.lastLobbyMsgIds[brand.key];
      save();
    }
  }

  async function pinAndRememberLobby(chatId, msgId) {
    if (!msgId) return;
    G.setLobbyMsg(chatId, msgId);
    const grp = getData().groups[String(chatId)];
    if (grp) {
      if (!grp.lastLobbyMsgIds) grp.lastLobbyMsgIds = {};
      grp.lastLobbyMsgIds[brand.key] = msgId;
      save();
    }
    if (grp?.settings?.pinLobby !== false) {
      try { await bot.api.pinChatMessage(chatId, msgId, { disable_notification: true }); } catch {}
    }
  }

  async function refreshLobby(chatId) {
    const g = G.getGame(chatId);
    if (!g || g.status !== 'waiting' || !g.lobbyMsgId) return;
    await editHtml(bot.api, chatId, g.lobbyMsgId, lobbyText(g), {
      reply_markup: lobbyKeyboard(bot.botInfo.username, chatId),
    });
  }

  function activeGameText(g) {
    const players = Object.values(g.players);
    const aliveCount = players.filter((p) => p.alive).length;
    const phaseLabel =
      g.status === 'night'
        ? `${pe('🌙')} <b>${g.day}-tun</b>`
        : `${pe('☀️')} <b>${g.day}-kun (Muhokama)</b>`;
    const modeName = MODE_LABELS[g.mode] || MODE_LABELS.classic;
    const list = players
      .map((p, i) => `${i + 1}. ${mention(p.id, G.displayName(g, p))} ${p.alive ? pe('🟢') : pe('💣')}`)
      .join('\n');

    return (
      `${pe('🎯')} <b>Boshlangan o‘yin davom etmoqda!</b>\n\n` +
      `Holat: ${phaseLabel}\n` +
      `Rejim: <b>${esc(modeName)}</b>\n` +
      `Tiriklar: <b>${aliveCount} / ${players.length}</b>\n\n` +
      `${pe('👥')} <b>O‘yinchilar:</b>\n${list}\n\n` +
      `To‘xtatish uchun: /stop`
    );
  }

  async function startGameFlow(chatId, actorCtx = null, fromTimer = false) {
    const g = G.getGame(chatId);
    if (!g || g.status !== 'waiting') return false;
    const data = getData();
    const minPlayers = data.groups[String(chatId)]?.settings?.minPlayers || data.settings.minPlayers || 4;
    const count = Object.keys(g.players).length;

    if (count < minPlayers) {
      if (fromTimer) {
        await cleanupOldLobby(chatId, g.lobbyMsgId);
        G.finish(chatId);
        clearLobbyEdit(chatId, brand.key);
        await sendHtml(
          bot.api,
          chatId,
          `${pe('🛑')} O‘yinchilar yetarli emas (<b>${count}/${minPlayers}</b>). O‘yin bekor qilindi.`
        );
      } else {
        await sendHtml(
          bot.api,
          chatId,
          `${pe('🛑')} O‘yinchilar yetarli emas (<b>${count}/${minPlayers}</b>). Kamida <b>${minPlayers}</b> ta o‘yinchi qo‘shilishi kerak!`
        );
      }
      return false;
    }

    if (!G.startGame(chatId)) return false;
    clearLobbyEdit(chatId, brand.key);
    await cleanupOldLobby(chatId, g.lobbyMsgId);

    const alivePlayers = G.alive(g);
    const failed = [];
    await runConcurrent(alivePlayers, 15, async (p) => {
      const r = getRole(p.role);
      const sent = await sendHtml(
        bot.api,
        p.id,
        `${pe(r.emoji)} <b>Sizning rolingiz: ${esc(r.name)}</b>\n` +
          `${pe('🏷')} Jamoa: <b>${r.team === 'mafia' ? 'Mafiya' : r.team === 'neutral' ? 'Neytral' : 'Shahar aholisi'}</b>\n` +
          `${pe('📜')} ${esc(r.desc)}`
      );
      if (!sent) failed.push(p.name);
    });

    if (failed.length) {
      await cleanupOldLobby(chatId, g.lobbyMsgId);
      G.finish(chatId);
      await sendHtml(
        bot.api,
        chatId,
        `${pe('🛑')} Quyidagi o‘yinchilar botga shaxsiy chatda /start bosishi kerak:\n<b>${esc(failed.join(', '))}</b>\n\nO‘yin bekor qilindi.`
      );
      return false;
    }

    await sendHtml(
      bot.api,
      chatId,
      `${pe('🎭')} <b>O‘yin boshlandi!</b> Rollar shaxsiy xabarlarga yuborildi.\n${pe('👥')} O‘yinchilar: <b>${alivePlayers.length}</b>`
    );
    await beginNight(chatId);
    return true;
  }

  async function beginNight(chatId) {
    const g = G.getGame(chatId);
    if (!g || g.status !== 'night') return;
    const token = g.phaseToken;
    const data = getData();
    const nightSec = data.groups[String(chatId)]?.settings?.nightSec || data.settings.defaultNightSec || 45;

    const dmTargets = G.alive(g).filter((p) => ROLE_ACTIONS[p.role]);
    await runConcurrent(dmTargets, 15, async (p) => {
      const modes = ROLE_ACTIONS[p.role];
      const kb = new InlineKeyboard();
      for (const mode of modes) {
        const m = ACTION_META[mode] || { label: mode, emoji: '🎯' };
        kb.add(btn(m.label, `pick:${chatId}:${mode}`, m.emoji)).row();
      }
      await sendHtml(
        bot.api,
        p.id,
        `${pe('🌙')} <b>${g.day}-tun boshlandi!</b>\nHarakatingizni tanlang (${nightSec} soniya):`,
        { reply_markup: kb }
      );
    });

    await sendHtml(
      bot.api,
      chatId,
      `${pe('🌙')} <b>${g.day}-tun boshlandi!</b>\nShahar uyquga ketdi... Faol rollar o‘z tanlovini qilmoqda (${nightSec}s).`
    );

    G.setTimer(
      chatId,
      () => {
        const cur = G.getGame(chatId);
        if (cur && cur.status === 'night' && cur.phaseToken === token) endNight(chatId);
      },
      nightSec * 1000
    );
  }

  async function endNight(chatId) {
    const g = G.getGame(chatId);
    if (!g || g.status !== 'night') return;
    const result = G.resolveNight(chatId);
    if (!result) return;

    await runConcurrent(result.events, 15, async (ev) => {
      await sendHtml(bot.api, ev.privateTo, ev.text);
    });

    await sendHtml(
      bot.api,
      chatId,
      result.dead.length
        ? `${pe('☀️')} <b>${g.day}-tong otdi!</b>\n${pe('💣')} Tun qurbonlari:\n• ${result.dead.map(esc).join('\n• ')}`
        : `${pe('☀️')} <b>${g.day}-tong otdi!</b>\n${pe('✅')} Bu tun hech kim halok bo‘lmadi.`
    );

    if (result.winner) {
      await announceWinner(chatId, g, result.winner);
      return;
    }

    const data = getData();
    const daySec = data.groups[String(chatId)]?.settings?.daySec || data.settings.defaultDaySec || 45;
    const token = g.phaseToken;
    const kb = new InlineKeyboard().add(btn('Ovoz berish', `show_vote:${chatId}`, '📜', 'primary'));

    await sendHtml(
      bot.api,
      chatId,
      `${pe('☀️')} <b>Kunduzgi muhokama boshlandi (${daySec}s).</b>\nKim shubhali? Ovoz bering:`,
      { reply_markup: kb }
    );

    G.setTimer(
      chatId,
      () => {
        const cur = G.getGame(chatId);
        if (cur && cur.status === 'day' && cur.phaseToken === token) endDay(chatId);
      },
      daySec * 1000
    );
  }

  async function endDay(chatId) {
    const g = G.getGame(chatId);
    if (!g || g.status !== 'day') return;
    const result = G.resolveVote(chatId);
    if (!result) return;

    if (result.savedByItem) {
      await sendHtml(
        bot.api,
        chatId,
        `${pe('📜')} <b>${esc(result.savedByItem)}</b> ovozdan himoya buyumi tufayli osilishdan qutulib qoldi!`
      );
    } else if (result.executed) {
      await sendHtml(
        bot.api,
        chatId,
        `${pe('⚔️')} <b>Ovoz berish natijasi:</b> ${esc(result.executed)} o‘yindan chiqarildi!`
      );
    } else {
      await sendHtml(bot.api, chatId, `${pe('⚔️')} Ovozlar teng keldi. Hech kim chiqarilmadi.`);
    }

    if (result.winner) {
      await announceWinner(chatId, g, result.winner);
      return;
    }

    const next = G.beginNextNight(chatId);
    if (typeof next === 'string' && next !== 'swapped') {
      await announceWinner(chatId, g, next);
      return;
    }
    if (next === 'swapped') {
      await sendHtml(bot.api, chatId, `${pe('🔁')} <b>Almashuvchi rollar!</b> O‘yinchilar rollari yangilandi!`);
      await runConcurrent(G.alive(g), 15, async (p) => {
        const r = getRole(p.role);
        await sendHtml(bot.api, p.id, `${pe('🔁')} Yangi rolingiz: ${pe(r.emoji)} <b>${esc(r.name)}</b>`);
      });
    }
    await beginNight(chatId);
  }

  async function announceWinner(chatId, g, winner) {
    await cleanupOldLobby(chatId, g.lobbyMsgId);
    G.finish(chatId);
    G.rewardGameEnd(g, winner);
    const data = getData();
    const summary = Object.values(g.players)
      .map((p) => {
        const r = getRole(p.role);
        return `${p.alive ? pe('✅') : pe('💣')} ${mention(p.id, p.name)} — ${pe(r.emoji)} <b>${esc(r.name)}</b>`;
      })
      .join('\n');

    let adBlock = '';
    if (data.ads?.enabled && data.ads?.text) {
      adBlock = `\n\n${pe('📢')} ${esc(data.ads.text)}`;
    }

    await sendHtml(
      bot.api,
      chatId,
      `${pe('🎖')} <b>O‘YIN TUGADI!</b>\n${pe('👑')} G‘olib: <b>${esc(winner)}</b>\n\n` +
        `${pe('📋')} <b>O‘yinchilar rollari:</b>\n${summary}${adBlock}`
    );
  }

  // /start
  bot.command('start', async (ctx) => {
    const payload = String(ctx.match || '').trim();

    if (payload.startsWith('join_')) {
      const cid = Number(payload.slice(5));
      const res = G.joinGame(cid, ctx.from);
      const messages = {
        no_game: `${pe('🛑')} O‘yin topilmadi yoki ro‘yxatga olish yopilgan.`,
        joined: `${pe('✨')} Siz allaqachon bu o‘yinga qo‘shilgansiz.`,
        success: `${pe('✅')} <b>Siz o‘yinga muvaffaqiyatli qo‘shildingiz!</b> Guruhga qaytib o‘yin boshlanishini kuting.`,
      };
      let backMarkup;
      try {
        const g = G.getGame(cid);
        const grp = getData().groups[String(cid)];
        const url = grp?.username
          ? `https://t.me/${grp.username}${g?.lobbyMsgId ? '/' + g.lobbyMsgId : ''}`
          : `https://t.me/c/${String(cid).replace('-100', '')}${g?.lobbyMsgId ? '/' + g.lobbyMsgId : ''}`;
        backMarkup = new InlineKeyboard().add(urlBtn('Guruhga qaytish', url, '🚪', 'primary'));
      } catch {}

      await sendHtml(ctx.api, ctx.chat.id, messages[res] || messages.no_game, backMarkup ? { reply_markup: backMarkup } : {});
      if (res === 'success') {
        scheduleLobbyEdit(bot.api, cid, () => refreshLobby(cid), 600, brand.key);
      }
      return;
    }

    if (payload === 'admin' && isAdmin(ctx.from.id)) {
      return bot.handleUpdate({
        update_id: Date.now(),
        message: { ...ctx.message, text: '/admin', entities: [{ offset: 0, length: 6, type: 'bot_command' }] },
      });
    }

    if (ctx.chat.type !== 'private') {
      const g = G.getGame(ctx.chat.id);
      if (g && g.status === 'waiting') {
        const canStart =
          g.host === ctx.from.id ||
          isAdmin(ctx.from.id) ||
          ctx.senderChat?.id === ctx.chat.id ||
          (await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id));
        if (!canStart) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat tashkilotchi yoki admin boshlashi mumkin.`);
        return startGameFlow(ctx.chat.id, ctx, false);
      }
      if (g && (g.status === 'night' || g.status === 'day')) {
        return sendHtml(ctx.api, ctx.chat.id, activeGameText(g));
      }
      return sendHtml(
        ctx.api,
        ctx.chat.id,
        `${pe('🎭')} Yangi o‘yin ochish uchun <code>/game</code> buyrug‘ini bering!`,
        { reply_markup: new InlineKeyboard().add(btn('O‘yin yaratish', `quick_game:${ctx.chat.id}`, '🚀', 'success')) }
      );
    }

    // Check required channels in private chat
    const channels = getData().channels || [];
    if (channels.length && !isAdmin(ctx.from.id)) {
      const missing = await checkRequiredChannels(ctx.api, ctx.from.id, channels);
      if (missing.length) {
        const kb = new InlineKeyboard();
        for (const ch of missing) kb.add(urlBtn(ch.title, ch.url, '📺')).row();
        kb.add(btn('Tekshirish', 'check_sub', '✅', 'success'));
        return sendHtml(
          ctx.api,
          ctx.chat.id,
          `${pe('📺')} <b>Botdan foydalanish uchun quyidagi kanallarga obuna bo‘ling:</b>`,
          { reply_markup: kb }
        );
      }
    }

    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('👋')} <b>Salom! ${esc(brand.title)} olamiga xush kelibsan!</b>\n` +
        `Men ${pe(brand.emoji)} <b>${esc(brand.upper)}</b> botining rasmiy yordamchisiman.\n\n` +
        `${pe('✨')} <b>Bu oddiy o‘yin emas — sirli jamoalar va hayajonli tunlar!</b>\n` +
        `O‘yinga kir, rolingni ol, g‘alaba qozon! ${pe('🎯')}\n\n` +
        `${pe('🎭')} <b>Seni roling kutmoqda...</b>`,
      { reply_markup: startMenuKeyboard(ctx.me.username) }
    );
  });

  bot.callbackQuery('check_sub', async (ctx) => {
    const missing = await checkRequiredChannels(ctx.api, ctx.from.id, getData().channels || []);
    if (missing.length) return answerCb(ctx, 'Hali barcha kanallarga obuna bo‘lmadingiz!', true);
    await answerCb(ctx, 'Rahmat! Endi botdan foydalanishingiz mumkin.');
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('✅')} Obuna tasdiqlandi!`,
      { reply_markup: startMenuKeyboard(ctx.me.username) }
    );
  });

  // Game creation modes: /game, /mafia, /vsgame, /sgame, /ngame
  async function handleCreateGame(ctx, mode = 'classic') {
    if (ctx.chat.type === 'private') {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} O‘yinni guruhda yarating!`);
    }
    const res = G.createGame(ctx.chat, ctx.from, mode);
    if (!res.ok) {
      const g = res.game;
      if (g.status === 'waiting') {
        const grp = getData().groups[String(ctx.chat.id)];
        const players = Object.values(g.players);
        const list = players
          .map((p) => mention(p.id, G.displayName(g, p)))
          .join(', ');
        const kb = new InlineKeyboard();
        if (g.lobbyMsgId) {
          const msgUrl = grp?.username
            ? `https://t.me/${grp.username}/${g.lobbyMsgId}`
            : `https://t.me/c/${String(ctx.chat.id).replace('-100', '')}/${g.lobbyMsgId}`;
          kb.add(urlBtn('Boshlangan o‘yinga o‘tish', msgUrl, '🎲')).row();
        }
        kb.add(urlBtn('O‘yinga qo‘shilish', `https://t.me/${ctx.me.username}?start=join_${ctx.chat.id}`, '🎮'));
        return sendHtml(
          ctx.api,
          ctx.chat.id,
          `${pe('🎯')} <b>Ro‘yxatga olish allaqachon boshlangan!</b>\n\n` +
            `Ro‘yxatdan o‘tgan o‘yinchilar (${players.length}):\n${list}\n\n` +
            `${pe('🚀')} Boshlash uchun /start yozing.`,
          {
            reply_markup: kb,
            ...(g.lobbyMsgId
              ? { reply_parameters: { message_id: g.lobbyMsgId, allow_sending_without_reply: true } }
              : {}),
          }
        );
      }
      return sendHtml(ctx.api, ctx.chat.id, activeGameText(g));
    }

    const g = res.game;
    await cleanupOldLobby(ctx.chat.id);
    const m = await sendHtml(ctx.api, ctx.chat.id, lobbyText(g), {
      reply_markup: lobbyKeyboard(ctx.me.username, ctx.chat.id),
    });
    if (m) await pinAndRememberLobby(ctx.chat.id, m.message_id);

    const regMs = Math.max(15000, (g.regEndsAt || Date.now() + 90000) - Date.now());
    G.setTimer(ctx.chat.id, () => startGameFlow(ctx.chat.id, null, true), regMs);
  }

  bot.command(['game', 'mafia'], (ctx) => handleCreateGame(ctx, 'classic'));
  bot.command('vsgame', (ctx) => handleCreateGame(ctx, 'vs'));
  bot.command('sgame', (ctx) => handleCreateGame(ctx, 'swap'));
  bot.command('ngame', (ctx) => handleCreateGame(ctx, 'nick'));

  bot.callbackQuery(/^quick_game:(-?\d+)$/, async (ctx) => {
    await answerCb(ctx);
    return handleCreateGame(ctx, 'classic');
  });

  bot.callbackQuery(/^start_game_btn:(-?\d+)$/, async (ctx) => {
    const cid = Number(ctx.match[1]);
    const g = G.getGame(cid);
    if (!g || g.status !== 'waiting') return answerCb(ctx, 'O‘yin topilmadi.', true);
    const can = g.host === ctx.from.id || isAdmin(ctx.from.id) || (await isGroupAdmin(ctx.api, cid, ctx.from.id));
    if (!can) return answerCb(ctx, 'Faqat tashkilotchi yoki admin boshlashi mumkin!', true);
    await answerCb(ctx, 'O‘yin boshlanmoqda...');
    await startGameFlow(cid, ctx);
  });

  bot.callbackQuery(/^leave_game:(-?\d+)$/, async (ctx) => {
    const cid = Number(ctx.match[1]);
    const ok = G.leaveGame(cid, ctx.from.id);
    await answerCb(ctx, ok ? 'O‘yindan chiqdingiz.' : 'Chiqib bo‘lmadi.');
    if (ok) scheduleLobbyEdit(bot.api, cid, () => refreshLobby(cid), 500, brand.key);
  });

  bot.command('join', async (ctx) => {
    const r = G.joinGame(ctx.chat.id, ctx.from);
    const msgs = {
      no_game: `${pe('🛑')} Faol ro‘yxat topilmadi.`,
      joined: `${pe('✨')} Siz allaqachon ro‘yxatdasiz.`,
      success: `${pe('✅')} O‘yinga qo‘shildingiz!`,
    };
    await sendHtml(ctx.api, ctx.chat.id, msgs[r] || msgs.no_game);
    if (r === 'success') scheduleLobbyEdit(bot.api, ctx.chat.id, () => refreshLobby(ctx.chat.id), 500, brand.key);
  });

  bot.command('leave', async (ctx) => {
    const ok = G.leaveGame(ctx.chat.id, ctx.from.id);
    await sendHtml(ctx.api, ctx.chat.id, ok ? `${pe('🚪')} O‘yindan chiqdingiz.` : `${pe('😕')} Siz ro‘yxatda emassiz.`);
    if (ok) scheduleLobbyEdit(bot.api, ctx.chat.id, () => refreshLobby(ctx.chat.id), 500, brand.key);
  });

  bot.command('extend', async (ctx) => {
    const g = G.getGame(ctx.chat.id);
    if (!g || g.status !== 'waiting') return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Faol ro‘yxat topilmadi.`);
    const addSec = Math.min(120, Math.max(15, Number(String(ctx.match || '').trim() || 30)));
    const newEnd = G.extendRegistration(ctx.chat.id, addSec);
    if (newEnd) {
      G.setTimer(ctx.chat.id, () => startGameFlow(ctx.chat.id, null, true), Math.max(5000, newEnd - Date.now()));
      scheduleLobbyEdit(bot.api, ctx.chat.id, () => refreshLobby(ctx.chat.id), 200, brand.key);
      await sendHtml(ctx.api, ctx.chat.id, `${pe('📅')} Ro‘yxat vaqti <b>+${addSec} soniya</b>ga uzaytirildi!`);
    }
  });

  bot.command('players', async (ctx) => {
    const g = G.getGame(ctx.chat.id);
    if (!g) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} O‘yin topilmadi.`);
    const lines = Object.values(g.players).map(
      (p, i) => `${i + 1}. ${esc(G.displayName(g, p))} ${p.alive ? pe('🟢') : pe('💣')}`
    );
    await sendHtml(ctx.api, ctx.chat.id, `${pe('👥')} <b>O‘YINCHILAR (${lines.length})</b>\n\n${lines.join('\n')}`);
  });

  bot.command('startgame', async (ctx) => {
    const g = G.getGame(ctx.chat.id);
    if (!g || g.status !== 'waiting') return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Kutilayotgan o‘yin yo‘q.`);
    const can =
      g.host === ctx.from.id ||
      isAdmin(ctx.from.id) ||
      ctx.senderChat?.id === ctx.chat.id ||
      (await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id));
    if (!can) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat tashkilotchi yoki guruh admini boshlaydi.`);
    await startGameFlow(ctx.chat.id, ctx, false);
  });

  bot.command(['stop', 'endgame'], async (ctx) => {
    const g = G.getGame(ctx.chat.id);
    if (!g || g.status === 'finished') return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Faol o‘yin topilmadi.`);
    const can =
      g.host === ctx.from.id ||
      isAdmin(ctx.from.id) ||
      ctx.senderChat?.id === ctx.chat.id ||
      (await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id));
    if (!can) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat tashkilotchi yoki admin to‘xtata oladi.`);
    await cleanupOldLobby(ctx.chat.id, g.lobbyMsgId);
    G.finish(ctx.chat.id);
    clearLobbyEdit(ctx.chat.id, brand.key);
    await sendHtml(ctx.api, ctx.chat.id, `${pe('🏁')} O‘yin to‘xtatildi.`);
  });

  // Night & Day Callbacks
  bot.callbackQuery(/^pick:(-?\d+):(kill|observe|heal|protect|poison|bite)$/, async (ctx) => {
    const chatId = Number(ctx.match[1]);
    const mode = ctx.match[2];
    const g = G.getGame(chatId);
    const p = g?.players[String(ctx.from.id)];
    if (!p || !p.alive || g.status !== 'night') return answerCb(ctx, 'Harakat mavjud emas.', true);
    if (!ROLE_ACTIONS[p.role]?.includes(mode)) return answerCb(ctx, 'Bu harakat sizga tegishli emas.', true);
    if (g.actions[String(p.id)]) return answerCb(ctx, 'Bu tunda harakatingizni tanlab bo‘lgansiz.', true);
    await answerCb(ctx);
    await sendHtml(ctx.api, ctx.chat.id, `${pe('🎯')} <b>Nishonni tanlang:</b>`, {
      reply_markup: targetKeyboard(g, `target_${mode}`),
    });
  });

  bot.callbackQuery(/^target_(kill|observe|heal|protect|poison|bite):(-?\d+):(\d+)$/, async (ctx) => {
    const mode = ctx.match[1];
    const chatId = Number(ctx.match[2]);
    const targetId = Number(ctx.match[3]);
    const g = G.getGame(chatId);
    const p = g?.players[String(ctx.from.id)];
    if (!p || !p.alive) return answerCb(ctx, 'O‘yinchi topilmadi.', true);
    if (!ROLE_ACTIONS[p.role]?.includes(mode)) return answerCb(ctx, 'Ruxsat yo‘q.', true);

    const res = G.action(chatId, p.id, targetId, mode);
    const msgMap = {
      ok: 'Harakat qabul qilindi ✅',
      phase: 'Tun tugagan.',
      player: 'Nishon topilmadi.',
      self: 'O‘zingizni tanlay olmaysiz!',
      already: 'Siz allaqachon harakat qildingiz.',
    };
    await answerCb(ctx, msgMap[res] || 'Xatolik', res !== 'ok');

    if (res === 'ok') {
      const r = getRole(p.role);
      await editHtml(
        ctx,
        ctx.chat.id,
        ctx.callbackQuery.message.message_id,
        `${pe('✅')} Tanlovingiz qabul qilindi!`
      );
      await sendHtml(bot.api, chatId, `${pe(r.emoji)} <b>${esc(r.name)}</b> tungi harakatini bajardi.`);
    }
  });

  bot.callbackQuery(/^show_vote:(-?\d+)$/, async (ctx) => {
    const chatId = Number(ctx.match[1]);
    const g = G.getGame(chatId);
    if (!g || g.status !== 'day') return answerCb(ctx, 'Ovoz berish vaqti emas.', true);
    const p = g.players[String(ctx.from.id)];
    if (!p || !p.alive) return answerCb(ctx, 'Faqat tirik o‘yinchilar ovoz berishi mumkin.', true);
    await answerCb(ctx);
    await sendHtml(bot.api, ctx.from.id, `${pe('📜')} <b>Kimni o‘yindan chiqaramiz?</b>`, {
      reply_markup: targetKeyboard(g, 'vote'),
    });
  });

  bot.callbackQuery(/^vote:(-?\d+):(\d+)$/, async (ctx) => {
    const chatId = Number(ctx.match[1]);
    const targetId = Number(ctx.match[2]);
    const r = G.vote(chatId, ctx.from.id, targetId);
    await answerCb(ctx, r === 'ok' ? 'Ovozingiz qabul qilindi ✅' : 'Ovoz berib bo‘lmadi.', r !== 'ok');
    if (r === 'ok') {
      const g = G.getGame(chatId);
      const t = g?.players[String(targetId)];
      await editHtml(
        ctx,
        ctx.chat.id,
        ctx.callbackQuery.message.message_id,
        `${pe('✅')} Siz <b>${esc(t ? G.displayName(g, t) : targetId)}</b> ga ovoz berdingiz.`
      );
    }
  });

  // /roles & menu roles
  function buildRolesPage(team = 'all') {
    const list = team === 'all' ? ROLES : ROLES.filter((r) => r.team === team);
    const text =
      `${pe('🎭')} <b>${esc(brand.upper)} — ROLLAR (${list.length} ta)</b>\n\n` +
      list.map((r) => `${pe(r.emoji)} <b>${esc(r.name)}</b> — ${esc(r.desc)}`).join('\n');
    const kb = new InlineKeyboard()
      .add(btn('Barchasi', 'roles_tab:all', '🎭'))
      .add(btn('Shahar', 'roles_tab:town', '☀️'))
      .row()
      .add(btn('Mafiya', 'roles_tab:mafia', '🤵'))
      .add(btn('Neytral', 'roles_tab:neutral', '🔪'));
    return { text, kb };
  }

  bot.command('roles', async (ctx) => {
    const { text, kb } = buildRolesPage('all');
    await sendHtml(ctx.api, ctx.chat.id, text, { reply_markup: kb });
  });

  bot.callbackQuery('raven_roles', async (ctx) => {
    await answerCb(ctx);
    const { text, kb } = buildRolesPage('all');
    await sendHtml(ctx.api, ctx.chat.id, text, { reply_markup: kb });
  });

  bot.callbackQuery(/^roles_tab:(all|town|mafia|neutral)$/, async (ctx) => {
    await answerCb(ctx);
    const { text, kb } = buildRolesPage(ctx.match[1]);
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, text, { reply_markup: kb });
  });

  // Start menu callbacks
  bot.callbackQuery('raven_pro', async (ctx) => {
    await answerCb(ctx);
    const owner = (getData().settings.ownerUsername || 'uzs_orginal').replace(/^@/, '');
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('👑')} <b>${esc(brand.upper)} PRO GURUH</b>\n\n` +
        `${pe('✨')} Guruhingiz uchun maxsus imkoniyatlar:\n` +
        `• Kengaytirilgan o‘yin sozlamalari\n` +
        `• Reklamasiz o‘yinlar\n` +
        `• Pro guruh statistikasi va sovg‘alar\n\n` +
        `${pe('📩')} Ulanish uchun bot egasiga murojaat qiling:`,
      { reply_markup: new InlineKeyboard().add(urlBtn('Bot egasi', `https://t.me/${owner}`, '👑')) }
    );
  });

  bot.callbackQuery('raven_language', async (ctx) => {
    await answerCb(ctx);
    const kb = new InlineKeyboard()
      .add(btn('O‘zbekcha (Lotin)', 'set_user_lang:uz', '🇺🇿'))
      .add(btn('O‘zbekcha (Kirill)', 'set_user_lang:oz', '🌐'))
      .row()
      .add(btn('Русский', 'set_user_lang:ru', '🌐'))
      .add(btn('English', 'set_user_lang:en', '🌐'));
    await sendHtml(ctx.api, ctx.chat.id, `${pe('🌐')} <b>Tilni tanlang:</b>`, { reply_markup: kb });
  });

  bot.callbackQuery(/^set_user_lang:(.+)$/, async (ctx) => {
    const u = ensureUser(ctx.from);
    u.lang = ctx.match[1];
    save();
    await answerCb(ctx, `Til saqlandi: ${u.lang.toUpperCase()} ✅`, true);
  });

  // Group management: /settings, /grouplang, /reload, /ginfo
  function buildGroupSettings(chat) {
    const grp = ensureGroup(chat);
    const s = grp.settings;
    const text =
      `${pe('⚙️')} <b>GURUH SOZLAMALARI</b>\n` +
      `${pe('🏷')} Guruh: <b>${esc(grp.title)}</b>\n` +
      `${pe('👑')} Pro holat: ${isProGroup(grp) ? `${pe('🟢')} Faol (${fmtDate(grp.proUntil)})` : `${pe('🔴')} Oddiy`}\n` +
      `${pe('🌐')} Til: <b>${esc(grp.lang.toUpperCase())}</b>\n` +
      `${pe('👥')} Min o‘yinchi: <b>${s.minPlayers}</b>\n` +
      `${pe('📅')} Ro‘yxat vaqti: <b>${s.regSec}s</b>\n` +
      `${pe('🌙')} Tun / ${pe('☀️')} Kun: <b>${s.nightSec}s / ${s.daySec}s</b>\n` +
      `${pe('🎁')} Buyumlar: <b>${s.allowItems ? 'Yoqiq ✅' : 'O‘chiq ❌'}</b>`;

    const kb = new InlineKeyboard()
      .add(btn(`Min o‘yinchi: ${s.minPlayers}`, `gset:min:${grp.chatId}`, '👥'))
      .add(btn(`Ro‘yxat: ${s.regSec}s`, `gset:reg:${grp.chatId}`, '📅'))
      .row()
      .add(btn(`Tun: ${s.nightSec}s`, `gset:night:${grp.chatId}`, '🌙'))
      .add(btn(`Kun: ${s.daySec}s`, `gset:day:${grp.chatId}`, '☀️'))
      .row()
      .add(btn(`Buyumlar: ${s.allowItems ? 'Yoqiq' : 'O‘chiq'}`, `gset:items:${grp.chatId}`, '🎁'))
      .add(btn(`Pin: ${s.pinLobby !== false ? 'Ha' : 'Yo‘q'}`, `gset:pin:${grp.chatId}`, '🏷'));
    return { text, kb };
  }

  bot.command('settings', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    if (!isAdmin(ctx.from.id) && !(await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id))) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat guruh adminlari sozlamalarni o‘zgartira oladi.`);
    }
    const { text, kb } = buildGroupSettings(ctx.chat);
    await sendHtml(ctx.api, ctx.chat.id, text, { reply_markup: kb });
  });

  bot.callbackQuery(/^gset:(min|reg|night|day|items|pin):(-?\d+)$/, async (ctx) => {
    const [, field, cidStr] = ctx.match;
    const cid = Number(cidStr);
    if (!isAdmin(ctx.from.id) && !(await isGroupAdmin(ctx.api, cid, ctx.from.id))) {
      return answerCb(ctx, 'Faqat guruh admini uchun!', true);
    }
    const grp = getData().groups[cidStr];
    if (!grp) return answerCb(ctx, 'Guruh topilmadi.');
    const s = grp.settings;
    if (field === 'min') s.minPlayers = s.minPlayers >= 8 ? 4 : s.minPlayers + 1;
    if (field === 'reg') s.regSec = s.regSec >= 180 ? 30 : s.regSec + 30;
    if (field === 'night') s.nightSec = s.nightSec >= 90 ? 30 : s.nightSec + 15;
    if (field === 'day') s.daySec = s.daySec >= 90 ? 30 : s.daySec + 15;
    if (field === 'items') s.allowItems = !s.allowItems;
    if (field === 'pin') s.pinLobby = s.pinLobby === false;
    save();
    await answerCb(ctx, 'Yangilandi ✅');
    const { text, kb } = buildGroupSettings({ id: cid, title: grp.title });
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, text, { reply_markup: kb });
  });

  bot.command('grouplang', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    if (!isAdmin(ctx.from.id) && !(await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id))) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat guruh adminlari o‘zgartira oladi.`);
    }
    const kb = new InlineKeyboard()
      .add(btn('O‘zbekcha', `glang:uz:${ctx.chat.id}`, '🌐'))
      .add(btn('Русский', `glang:ru:${ctx.chat.id}`, '🌐'))
      .add(btn('English', `glang:en:${ctx.chat.id}`, '🌐'));
    await sendHtml(ctx.api, ctx.chat.id, `${pe('🌐')} <b>Guruh tilini tanlang:</b>`, { reply_markup: kb });
  });

  bot.callbackQuery(/^glang:(uz|ru|en):(-?\d+)$/, async (ctx) => {
    const [, lang, cidStr] = ctx.match;
    const cid = Number(cidStr);
    if (!isAdmin(ctx.from.id) && !(await isGroupAdmin(ctx.api, cid, ctx.from.id))) {
      return answerCb(ctx, 'Faqat guruh admini uchun!', true);
    }
    const grp = getData().groups[cidStr];
    if (grp) {
      grp.lang = lang;
      save();
    }
    await answerCb(ctx, `Guruh tili: ${lang.toUpperCase()} ✅`);
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, `${pe('✅')} Guruh tili <b>${lang.toUpperCase()}</b> ga o‘zgartirildi.`);
  });

  bot.command('reload', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    const grp = ensureGroup(ctx.chat);
    try {
      const admins = await ctx.api.getChatAdministrators(ctx.chat.id);
      grp.admins = admins.map((a) => a.user.id);
      save();
      await sendHtml(ctx.api, ctx.chat.id, `${pe('🔄')} Guruh ma’lumotlari va <b>${grp.admins.length}</b> ta admin yangilandi!`);
    } catch {
      await sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Adminlar ro‘yxatini olib bo‘lmadi.`);
    }
  });

  bot.command('ginfo', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    if (!isAdmin(ctx.from.id) && !(await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id))) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat guruh adminlari ko‘ra oladi.`);
    }
    const grp = ensureGroup(ctx.chat);
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('📊')} <b>GURUH MA’LUMOTI</b>\n\n` +
        `${pe('🏷')} ID: <code>${grp.chatId}</code>\n` +
        `${pe('👥')} Nomi: <b>${esc(grp.title)}</b>\n` +
        `${pe('👑')} Pro holat: ${isProGroup(grp) ? `Faol (${fmtDate(grp.proUntil)})` : 'Oddiy'}\n` +
        `${pe('💎')} Guruh hisobi: <b>${fmtNum(grp.diamondPool)}</b> ${pe('💎')}\n` +
        `${pe('🎯')} O‘ynalgan o‘yinlar: <b>${fmtNum(grp.gamesPlayed)}</b>`
    );
  });

  bot.command('ping', async (ctx) => {
    const start = Date.now();
    const m = await sendHtml(ctx.api, ctx.chat.id, `${pe('🏓')} Tekshirilmoqda...`);
    const ms = Date.now() - start;
    if (m) {
      await editHtml(ctx, ctx.chat.id, m.message_id, `${pe('🏓')} <b>Pong!</b> Javob tezligi: <b>${ms} ms</b>`);
    }
  });

  bot.command('help', async (ctx) => {
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('📜')} <b>${esc(brand.upper)} BUYRUQLARI</b>\n\n` +
        `${pe('🎯')} <b>O‘yin:</b>\n` +
        `/game — Yangi o‘yin\n/vsgame — Jamoaviy o‘yin\n/sgame — Almashuvchi rollar\n/ngame — Bitta nik bilan\n/startgame — Boshlash\n/extend — Vaqtni uzaytirish\n/stop — To‘xtatish\n/roles — Rollar ro‘yxati\n\n` +
        `${pe('💎')} <b>Profil va Iqtisodiyot:</b>\n` +
        `/profile — Profil\n/shop — Do‘kon\n/top — Reyting\n/give, /money — Yuborish\n/send, /psend, /gsend — Sovg‘alar\n/change — Omad o‘yini\n/promo — Promo kod\n/para, /mypara, /dpara — Para\n\n` +
        `${pe('⚙️')} <b>Guruh:</b>\n/settings — Sozlamalar\n/grouplang — Til\n/reload — Yangilash\n/ginfo — Guruh ma’lumoti`
    );
  });

  // Register Economy, Giveaways & Admin Panel modules
  registerEconomyCommands(bot, brand);
  registerAdminPanel(bot, brand, botRegistry);
};

module.exports.BOT_COMMANDS = BOT_COMMANDS;
