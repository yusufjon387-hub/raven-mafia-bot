const { InlineKeyboard, InputFile } = require('grammy');
const {
  FILE_PATH,
  getData,
  save,
  saveSync,
  isAdmin,
  isOwner,
  isVip,
  isProGroup,
  findUserByQuery,
  DEFAULT_SHOP,
} = require('../database/database');
const {
  pe,
  btn,
  urlBtn,
  setEmojiOverrides,
  getAllEmojis,
  DEFAULT_EMOJIS,
} = require('../config/emojis');
const ROLES = require('../game/roles/roles');
const E = require('../game/engine/gameManager');
const {
  esc,
  mention,
  sendHtml,
  editHtml,
  answerCb,
  runConcurrent,
  fmtNum,
  fmtDate,
  statusDot,
} = require('../utils/tg');

const pendingInput = new Map();

function buildAdminKeyboard() {
  const data = getData();
  const maint = Boolean(data.settings.maintenance);
  const kb = new InlineKeyboard()
    .add(btn('Statistika', 'adm:stats', '📊'))
    .add(btn('Foydalanuvchilar', 'adm:users:0', '📋'))
    .row()
    .add(btn('Olmos + / -', 'adm:bal:diamonds', '💎'))
    .add(btn('Tanga + / -', 'adm:bal:coins', '🪙'))
    .row()
    .add(btn('Eternal Coin + / -', 'adm:bal:eternalCoins', '🖤'))
    .add(btn('Savdo (Tovarlar)', 'adm:shop', '🎁'))
    .row()
    .add(btn('VIP berish / olish', 'adm:vip', '👑'))
    .add(btn('Qidirish', 'adm:search', '👥'))
    .row()
    .add(btn('Hammaga sovg‘a', 'adm:giftall', '🎁'))
    .add(btn('Xabar tarqatish', 'adm:broadcast', '📣'))
    .row()
    .add(btn('Reklama', 'adm:ads', '📢'))
    .add(btn('Yangiliklar', 'adm:news', '📰'))
    .row()
    .add(btn('Pro guruhlar', 'adm:progroups', '👑'))
    .add(btn('Faol o‘yinlar', 'adm:activegames', '🎯'))
    .row()
    .add(btn('Videolar', 'adm:videos', '📺'))
    .add(btn('Sozlamalar', 'adm:settings', '⚙️'))
    .row()
    .add(btn('Rollar', 'adm:roles:0', '🎭'))
    .add(btn('Premium emoji', 'adm:emojis:0', '✨'))
    .row()
    .add(btn('Web ilova', 'adm:webapp', '🌐'))
    .add(btn('Majburiy kanallar', 'adm:channels', '📺'))
    .row()
    .add(btn('Promo kodlar', 'adm:promos', '🎁'))
    .add(btn('Haftalik reyting', 'adm:weekly', '🎖'))
    .row()
    .add(btn('Adminlar', 'adm:admins', '👮'))
    .add(btn('Zaxira nusxa', 'adm:backup', '💾'))
    .row()
    .add(
      btn(
        `Texnik rejim: ${maint ? 'yoqiq' : 'o‘chiq'}`,
        'adm:toggle_maint',
        '🔧',
        maint ? 'danger' : 'success'
      )
    );
  return kb;
}

function adminHomeText() {
  return `${pe('⚙️')} <b>ADMIN PANEL</b>\n\nKerakli bo‘limni tanlang:`;
}

function backBtn(target = 'adm:home') {
  return new InlineKeyboard().add(btn('Orqaga', target, '🚪'));
}

function renderStatsText() {
  const data = getData();
  const users = Object.values(data.users);
  const groups = Object.values(data.groups);
  const activeGames = E.getAllActiveGames();
  let totalDiamonds = 0;
  let totalDollars = 0;
  let totalCoins = 0;
  let vipCount = 0;
  let bannedCount = 0;
  for (const u of users) {
    totalDiamonds += Number(u.diamonds || 0);
    totalDollars += Number(u.dollars || 0);
    totalCoins += Number(u.coins || 0);
    if (isVip(u)) vipCount++;
    if (u.banned) bannedCount++;
  }
  const proGroups = groups.filter((g) => isProGroup(g)).length;
  const totalGames = Object.values(data.stats).reduce((s, st) => s + Number(st.games || 0), 0);

  return (
    `${pe('📊')} <b>BOT STATISTIKASI</b>\n\n` +
    `${pe('👥')} Foydalanuvchilar: <b>${fmtNum(users.length)}</b>\n` +
    `${pe('👑')} VIP foydalanuvchilar: <b>${fmtNum(vipCount)}</b>\n` +
    `${pe('🛑')} Bloklanganlar: <b>${fmtNum(bannedCount)}</b>\n` +
    `${pe('🌐')} Guruhlar: <b>${fmtNum(groups.length)}</b> (Pro: <b>${proGroups}</b>)\n` +
    `${pe('🎯')} Faol o‘yinlar: <b>${activeGames.length}</b>\n` +
    `${pe('🏁')} Jami o‘yin yozuvlari: <b>${fmtNum(totalGames)}</b>\n\n` +
    `${pe('💎')} Jami Olmos: <b>${fmtNum(totalDiamonds)}</b>\n` +
    `${pe('💸')} Jami Dollar: <b>${fmtNum(totalDollars)}</b>\n` +
    `${pe('🪙')} Jami Tanga: <b>${fmtNum(totalCoins)}</b>\n` +
    `${pe('🔧')} Texnik rejim: ${statusDot(data.settings.maintenance)} <b>${data.settings.maintenance ? 'Yoqiq' : 'O‘chiq'}</b>`
  );
}

function renderUserCard(u) {
  const data = getData();
  const st = data.stats[String(u.id)] || {};
  const text =
    `${pe('👤')} <b>FOYDALANUVCHI PROFILI</b>\n\n` +
    `${pe('🏷')} ID: <code>${u.id}</code>\n` +
    `${pe('✍️')} Ism: ${mention(u.id, u.name)}\n` +
    `${pe('🔗')} Username: ${u.username ? '@' + esc(u.username) : '—'}\n` +
    `${pe('👑')} VIP: ${isVip(u) ? `Faol (${fmtDate(u.vipUntil)})` : 'Yo‘q'}\n` +
    `${pe('🛑')} Holat: ${u.banned ? 'Bloklangan' : 'Faol'}\n\n` +
    `${pe('💎')} Olmos: <b>${fmtNum(u.diamonds)}</b>\n` +
    `${pe('💸')} Dollar: <b>${fmtNum(u.dollars)}</b>\n` +
    `${pe('🪙')} Raven Coin: <b>${fmtNum(u.coins)}</b>\n` +
    `${pe('🖤')} Eternal Coin: <b>${fmtNum(u.eternalCoins)}</b>\n\n` +
    `${pe('🎯')} O‘yinlar: <b>${fmtNum(st.games)}</b> | G‘alabalar: <b>${fmtNum(st.wins)}</b>`;

  const kb = new InlineKeyboard()
    .add(btn('+10 Olmos', `adm:uact:${u.id}:d:+10`, '➕'))
    .add(btn('-10 Olmos', `adm:uact:${u.id}:d:-10`, '➖'))
    .row()
    .add(btn('+500 Dollar', `adm:uact:${u.id}:m:+500`, '➕'))
    .add(btn('+50 Tanga', `adm:uact:${u.id}:c:+50`, '🪙'))
    .row()
    .add(btn(isVip(u) ? 'VIP olish' : 'VIP berish (30k)', `adm:uact:${u.id}:vip:0`, '👑'))
    .add(btn(u.banned ? 'Bandan olish' : 'Ban qilish', `adm:uact:${u.id}:ban:0`, '🛑', u.banned ? 'success' : 'danger'))
    .row()
    .add(btn('Orqaga', 'adm:users:0', '🚪'));

  return { text, kb };
}

function registerAdminPanel(bot, brand = { key: 'raven', title: 'Raven Mafia', upper: 'RAVEN MAFIA', emoji: '🖤' }, botRegistry = null) {
  bot.command('admin', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Sizda admin huquqi yo‘q.`);
    }
    if (ctx.chat.type !== 'private') {
      return sendHtml(
        ctx.api,
        ctx.chat.id,
        `${pe('⚙️')} Admin panelga shaxsiy chatdan kiring.`,
        { reply_markup: new InlineKeyboard().add(urlBtn('Admin panelni ochish', `https://t.me/${ctx.me.username}?start=admin`, '⚙️')) }
      );
    }
    pendingInput.delete(ctx.from.id);
    await sendHtml(ctx.api, ctx.chat.id, adminHomeText(), { reply_markup: buildAdminKeyboard() });
  });

  bot.callbackQuery('adm:home', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    pendingInput.delete(ctx.from.id);
    await answerCb(ctx);
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, adminHomeText(), {
      reply_markup: buildAdminKeyboard(),
    });
  });

  bot.callbackQuery('adm:toggle_maint', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const data = getData();
    data.settings.maintenance = !data.settings.maintenance;
    save();
    await answerCb(ctx, `Texnik rejim ${data.settings.maintenance ? 'yoqildi' : 'o‘chirildi'}`);
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, adminHomeText(), {
      reply_markup: buildAdminKeyboard(),
    });
  });

  // 1. Statistika
  bot.callbackQuery('adm:stats', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const kb = new InlineKeyboard()
      .add(btn('Yangilash', 'adm:stats', '🔄'))
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, renderStatsText(), { reply_markup: kb });
  });

  // 2. Foydalanuvchilar
  bot.callbackQuery(/^adm:users:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const page = Number(ctx.match[1]);
    const users = Object.values(getData().users).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
    const perPage = 8;
    const totalPages = Math.max(1, Math.ceil(users.length / perPage));
    const cur = Math.min(page, totalPages - 1);
    const slice = users.slice(cur * perPage, (cur + 1) * perPage);

    const kb = new InlineKeyboard();
    for (const u of slice) {
      kb.add(
        btn(
          `${u.name.slice(0, 18)} | 💎${u.diamonds || 0}`,
          `adm:uview:${u.id}`,
          isVip(u) ? '👑' : '👤'
        )
      ).row();
    }
    if (cur > 0) kb.add(btn('Oldingi', `adm:users:${cur - 1}`, '🚪'));
    if (cur + 1 < totalPages) kb.add(btn('Keyingi', `adm:users:${cur + 1}`, '➡️'));
    if (cur > 0 || cur + 1 < totalPages) kb.row();
    kb.add(btn('Qidirish', 'adm:search', '👥')).add(btn('Orqaga', 'adm:home', '🚪'));

    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📋')} <b>FOYDALANUVCHILAR (${users.length} ta)</b>\nSahifa: ${cur + 1}/${totalPages}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:uview:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const u = getData().users[ctx.match[1]];
    if (!u) return answerCb(ctx, 'Topilmadi', true);
    const { text, kb } = renderUserCard(u);
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, text, { reply_markup: kb });
  });

  bot.callbackQuery(/^adm:uact:(\d+):(d|m|c|vip|ban):(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const [, uid, type, val] = ctx.match;
    const u = getData().users[uid];
    if (!u) return answerCb(ctx, 'Topilmadi', true);
    if (type === 'd') u.diamonds = Math.max(0, Number(u.diamonds || 0) + Number(val));
    if (type === 'm') u.dollars = Math.max(0, Number(u.dollars || 0) + Number(val));
    if (type === 'c') u.coins = Math.max(0, Number(u.coins || 0) + Number(val));
    if (type === 'vip') {
      u.vipUntil = isVip(u) ? 0 : Date.now() + 30 * 86400000;
    }
    if (type === 'ban') {
      if (isOwner(u.id)) return answerCb(ctx, 'Bot egasini ban qilib bo‘lmaydi!', true);
      u.banned = !u.banned;
    }
    save();
    await answerCb(ctx, 'Yangilandi ✅');
    const { text, kb } = renderUserCard(u);
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, text, { reply_markup: kb });
  });

  // 3, 4, 5. Balanslar (+ / -)
  bot.callbackQuery(/^adm:bal:(diamonds|coins|eternalCoins)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const field = ctx.match[1];
    const labels = { diamonds: 'Olmos', coins: 'Raven Coin', eternalCoins: 'Eternal Coin' };
    pendingInput.set(ctx.from.id, { type: 'bal', field });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('💎')} <b>${labels[field]} + / -</b>\n\nQuyidagi formatda yuboring:\n<code>USER_ID MIQDOR</code> yoki <code>@username MIQDOR</code>\nMasalan: <code>123456789 50</code> yoki <code>123456789 -20</code>`,
      { reply_markup: backBtn() }
    );
  });

  function buildShopKeyboard() {
    const shop = getData().shop;
    const kb = new InlineKeyboard();
    for (const [k, item] of Object.entries(shop)) {
      kb.add(
        btn(
          `${item.name}: ${item.price} ${item.currency === 'diamonds' ? '💎' : '💵'}`,
          `adm:shopitem:${k}`,
          item.enabled ? '🟢' : '🔴'
        )
      ).row();
    }
    kb.add(btn('Standart narxlar', 'adm:shopreset', '🔄')).add(btn('Orqaga', 'adm:home', '🚪'));
    return kb;
  }

  // 6. Savdo (Tovarlar)
  bot.callbackQuery('adm:shop', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎁')} <b>SAVDO TOVARLARI</b>\nTovarni tahrirlash uchun ustiga bosing:`,
      { reply_markup: buildShopKeyboard() }
    );
  });

  bot.callbackQuery('adm:shopreset', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    getData().shop = JSON.parse(JSON.stringify(DEFAULT_SHOP));
    save();
    await answerCb(ctx, 'Standart narxlar tiklandi');
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎁')} <b>SAVDO TOVARLARI</b>\nStandart narxlar tiklandi:`,
      { reply_markup: buildShopKeyboard() }
    );
  });

  bot.callbackQuery(/^adm:shopitem:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const key = ctx.match[1];
    const item = getData().shop[key];
    if (!item) return;
    const kb = new InlineKeyboard()
      .add(btn(item.enabled ? 'O‘chirish' : 'Yoqish', `adm:shoptoggle:${key}`, item.enabled ? '🔴' : '🟢'))
      .add(btn('Narxni o‘zgartirish', `adm:shopprice:${key}`, '✏️'))
      .row()
      .add(btn('Orqaga', 'adm:shop', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe(item.emoji || '🎁')} <b>${esc(item.name)}</b>\nNarxi: <b>${item.price}</b> (${item.currency})\nHolati: ${item.enabled ? 'Faol' : 'O‘chiq'}\nIzoh: ${esc(item.desc || '')}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:shoptoggle:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const key = ctx.match[1];
    const item = getData().shop[key];
    if (!item) return;
    item.enabled = !item.enabled;
    save();
    await answerCb(ctx, item.enabled ? 'Yoqildi' : 'O‘chirildi');
    const kb = new InlineKeyboard()
      .add(btn(item.enabled ? 'O‘chirish' : 'Yoqish', `adm:shoptoggle:${key}`, item.enabled ? '🔴' : '🟢'))
      .add(btn('Narxni o‘zgartirish', `adm:shopprice:${key}`, '✏️'))
      .row()
      .add(btn('Orqaga', 'adm:shop', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe(item.emoji || '🎁')} <b>${esc(item.name)}</b>\nNarxi: <b>${item.price}</b> (${item.currency})\nHolati: ${item.enabled ? 'Faol' : 'O‘chiq'}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:shopprice:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const key = ctx.match[1];
    pendingInput.set(ctx.from.id, { type: 'shopprice', key });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('✏️')} Yangi narxni yuboring:\n<code>MIQDOR VALYUTA</code> (valyuta: <code>dollars</code>, <code>diamonds</code> yoki <code>coins</code>)\nMasalan: <code>250 dollars</code>`,
      { reply_markup: backBtn('adm:shop') }
    );
  });

  // 7. VIP berish / olish
  bot.callbackQuery('adm:vip', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'vip' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('👑')} <b>VIP BERISH / OLISH</b>\n\nFormat: <code>USER_ID KUN</code> (bekor qilish uchun <code>0</code>)\nMasalan: <code>123456789 30</code>`,
      { reply_markup: backBtn() }
    );
  });

  // 8. Qidirish
  bot.callbackQuery('adm:search', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'search' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('👥')} <b>FOYDALANUVCHI QIDIRISH</b>\n\nUser ID, <code>@username</code> yoki ismni yuboring:`,
      { reply_markup: backBtn() }
    );
  });

  // 9. Hammaga sovg'a
  bot.callbackQuery('adm:giftall', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'giftall' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎁')} <b>HAMMAGA SOVG‘A TARQATISH</b>\n\nFormat: <code>TUR MIQDOR</code>\nTurlar: <code>diamonds</code>, <code>dollars</code>, <code>coins</code>\nMasalan: <code>diamonds 10</code>`,
      { reply_markup: backBtn() }
    );
  });

  // 10. Xabar tarqatish
  bot.callbackQuery('adm:broadcast', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'broadcast' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📣')} <b>XABAR TARQATISH</b>\n\nBarcha foydalanuvchilar va guruhlarga yuboriladigan xabar matnini yuboring (HTML qo‘llab-quvvatlanadi):`,
      { reply_markup: backBtn() }
    );
  });

  // 11. Reklama
  bot.callbackQuery('adm:ads', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const ads = getData().ads;
    const kb = new InlineKeyboard()
      .add(btn(ads.enabled ? 'O‘chirish' : 'Yoqish', 'adm:adstoggle', ads.enabled ? '🔴' : '🟢'))
      .add(btn('Matnni o‘zgartirish', 'adm:adsset', '✏️'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📢')} <b>REKLAMA BO‘LIMI</b>\n\nHolat: ${statusDot(ads.enabled)} <b>${ads.enabled ? 'Yoqiq' : 'O‘chiq'}</b>\nMatn: ${ads.text ? esc(ads.text) : '<i>Kiritilmagan</i>'}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:adstoggle', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const ads = getData().ads;
    ads.enabled = !ads.enabled;
    save();
    await answerCb(ctx, ads.enabled ? 'Reklama yoqildi' : 'Reklama o‘chirildi');
    const kb = new InlineKeyboard()
      .add(btn(ads.enabled ? 'O‘chirish' : 'Yoqish', 'adm:adstoggle', ads.enabled ? '🔴' : '🟢'))
      .add(btn('Matnni o‘zgartirish', 'adm:adsset', '✏️'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📢')} <b>REKLAMA BO‘LIMI</b>\n\nHolat: ${statusDot(ads.enabled)} <b>${ads.enabled ? 'Yoqiq' : 'O‘chiq'}</b>\nMatn: ${ads.text ? esc(ads.text) : '<i>Kiritilmagan</i>'}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:adsset', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'adsset' });
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, `${pe('✏️')} Reklama matnini yuboring:`, {
      reply_markup: backBtn('adm:ads'),
    });
  });

  // 12. Yangiliklar
  bot.callbackQuery('adm:news', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const s = getData().settings;
    const kb = new InlineKeyboard()
      .add(btn('Kanal havolasini o‘zgartirish', 'adm:setnewsurl', '🔗'))
      .add(btn('Yangilik tarqatish', 'adm:broadcast', '📣'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📰')} <b>YANGILIKLAR</b>\n\nHozirgi kanal: ${esc(s.newsChannel)}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:setnewsurl', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'newsurl' });
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, `${pe('🔗')} Yangi kanal URL manzilini yuboring:`, {
      reply_markup: backBtn('adm:news'),
    });
  });

  // 13. Pro guruhlar
  bot.callbackQuery('adm:progroups', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const groups = Object.values(getData().groups);
    const pros = groups.filter((g) => isProGroup(g));
    const list = pros.length
      ? pros.map((g, i) => `${i + 1}. <b>${esc(g.title)}</b> (<code>${g.chatId}</code>) — ${fmtDate(g.proUntil)}`).join('\n')
      : 'Hozircha Pro guruhlar yo‘q.';
    const kb = new InlineKeyboard()
      .add(btn('Pro guruh qo‘shish / olish', 'adm:setprogroup', '➕'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('👑')} <b>PRO GURUHLAR (${pros.length}/${groups.length})</b>\n\n${list}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:setprogroup', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'progroup' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('👑')} Format: <code>CHAT_ID KUN</code> (bekor qilish uchun <code>0</code>)\nMasalan: <code>-1001234567890 30</code>`,
      { reply_markup: backBtn('adm:progroups') }
    );
  });

  // 14. Faol o'yinlar
  bot.callbackQuery('adm:activegames', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const games = E.getAllActiveGames();
    const kb = new InlineKeyboard();
    for (const g of games.slice(0, 10)) {
      const tag = (g.botKey || 'raven').toUpperCase();
      const key = g.gameKey || String(g.chatId);
      kb.add(
        btn(
          `[${tag}] ${g.chatTitle.slice(0, 14)} (${Object.keys(g.players).length}) 🛑`,
          `adm:stopgame:${key}`,
          '🎯',
          'danger'
        )
      ).row();
    }
    kb.add(btn('Yangilash', 'adm:activegames', '🔄')).add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎯')} <b>FAOL O‘YINLAR (${games.length} ta)</b>\nTo‘xtatish uchun o‘yinni bosing:`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:stopgame:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const key = ctx.match[1];
    const g = E.getGame(key);
    const cid = g ? g.chatId : Number(key);
    const targetApi = (g && botRegistry?.get(g.botKey)?.api) || ctx.api;
    E.finish(key);
    await answerCb(ctx, 'O‘yin to‘xtatildi 🏁');
    await sendHtml(targetApi, cid, `${pe('🏁')} O‘yin bot administratori tomonidan yakunlandi.`).catch(() => {});
    const games = E.getAllActiveGames();
    const kb = new InlineKeyboard();
    for (const gm of games.slice(0, 10)) {
      const tag = (gm.botKey || 'raven').toUpperCase();
      const gKey = gm.gameKey || String(gm.chatId);
      kb.add(btn(`[${tag}] ${gm.chatTitle.slice(0, 14)} (${Object.keys(gm.players).length})`, `adm:stopgame:${gKey}`, '🛑', 'danger')).row();
    }
    kb.add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎯')} <b>FAOL O‘YINLAR (${games.length} ta)</b>`,
      { reply_markup: kb }
    );
  });

  // 15. Videolar
  bot.callbackQuery('adm:videos', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const v = getData().videos;
    const kb = new InlineKeyboard()
      .add(btn('Start video', 'adm:setvid:start', '📺'))
      .add(btn('Tun video', 'adm:setvid:night', '🌙'))
      .row()
      .add(btn('Tong video', 'adm:setvid:day', '☀️'))
      .add(btn('G‘alaba video', 'adm:setvid:win', '🎖'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📺')} <b>VIDEOLAR / ANIMATSIYALAR</b>\n\n` +
        `Start: ${v.start ? '✅' : '—'}\nTun: ${v.night ? '✅' : '—'}\nTong: ${v.day ? '✅' : '—'}\nG‘alaba: ${v.win ? '✅' : '—'}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:setvid:(start|night|day|win)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'video', slot: ctx.match[1] });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📺')} Video/GIF yuboring yoki o‘chirish uchun <code>clear</code> deb yozing:`,
      { reply_markup: backBtn('adm:videos') }
    );
  });

  // 16. Sozlamalar
  bot.callbackQuery('adm:settings', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const s = getData().settings;
    const kb = new InlineKeyboard()
      .add(btn(`Min o‘yinchi: ${s.minPlayers}`, 'adm:setnum:minPlayers', '👥'))
      .add(btn(`Ro‘yxat: ${s.defaultRegSec}s`, 'adm:setnum:defaultRegSec', '📅'))
      .row()
      .add(btn(`Tun: ${s.defaultNightSec}s`, 'adm:setnum:defaultNightSec', '🌙'))
      .add(btn(`Kun: ${s.defaultDaySec}s`, 'adm:setnum:defaultDaySec', '☀️'))
      .row()
      .add(btn(`G‘alaba mukofot: ${s.winRewardDollars}$`, 'adm:setnum:winRewardDollars', '💸'))
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('⚙️')} <b>GLOBAL SOZLAMALAR</b>\nO‘zgartirmoqchi bo‘lgan bandni tanlang:`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:setnum:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'setnum', field: ctx.match[1] });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('✏️')} <b>${esc(ctx.match[1])}</b> uchun yangi raqamli qiymat yuboring:`,
      { reply_markup: backBtn('adm:settings') }
    );
  });

  // 17. Rollar
  bot.callbackQuery(/^adm:roles:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const page = Number(ctx.match[1]);
    const disabled = new Set(getData().disabledRoles || []);
    const perPage = 10;
    const totalPages = Math.ceil(ROLES.length / perPage);
    const cur = Math.min(page, totalPages - 1);
    const slice = ROLES.slice(cur * perPage, (cur + 1) * perPage);
    const kb = new InlineKeyboard();
    for (let i = 0; i < slice.length; i += 2) {
      const r1 = slice[i];
      const r2 = slice[i + 1];
      kb.add(btn(`${r1.name} ${disabled.has(r1.id) ? '❌' : '✅'}`, `adm:roletog:${r1.id}:${cur}`, r1.emoji));
      if (r2) kb.add(btn(`${r2.name} ${disabled.has(r2.id) ? '❌' : '✅'}`, `adm:roletog:${r2.id}:${cur}`, r2.emoji));
      kb.row();
    }
    if (cur > 0) kb.add(btn('Oldingi', `adm:roles:${cur - 1}`, '🚪'));
    if (cur + 1 < totalPages) kb.add(btn('Keyingi', `adm:roles:${cur + 1}`, '➡️'));
    if (cur > 0 || cur + 1 < totalPages) kb.row();
    kb.add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎭')} <b>ROLLARNI BOSHQARISH (${cur + 1}/${totalPages})</b>\nYoqish/o‘chirish uchun rolni bosing:`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^adm:roletog:([^:]+):(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const [, roleId, page] = ctx.match;
    const data = getData();
    const set = new Set(data.disabledRoles || []);
    if (set.has(roleId)) set.delete(roleId);
    else set.add(roleId);
    data.disabledRoles = [...set];
    save();
    await answerCb(ctx, set.has(roleId) ? 'Rol o‘chirildi' : 'Rol yoqildi');
    ctx.match[1] = page;
    // Refresh view directly
    const cur = Number(page);
    const perPage = 10;
    const totalPages = Math.ceil(ROLES.length / perPage);
    const slice = ROLES.slice(cur * perPage, (cur + 1) * perPage);
    const kb = new InlineKeyboard();
    for (let i = 0; i < slice.length; i += 2) {
      const r1 = slice[i];
      const r2 = slice[i + 1];
      kb.add(btn(`${r1.name} ${set.has(r1.id) ? '❌' : '✅'}`, `adm:roletog:${r1.id}:${cur}`, r1.emoji));
      if (r2) kb.add(btn(`${r2.name} ${set.has(r2.id) ? '❌' : '✅'}`, `adm:roletog:${r2.id}:${cur}`, r2.emoji));
      kb.row();
    }
    if (cur > 0) kb.add(btn('Oldingi', `adm:roles:${cur - 1}`, '🚪'));
    if (cur + 1 < totalPages) kb.add(btn('Keyingi', `adm:roles:${cur + 1}`, '➡️'));
    if (cur > 0 || cur + 1 < totalPages) kb.row();
    kb.add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎭')} <b>ROLLARNI BOSHQARISH (${cur + 1}/${totalPages})</b>`,
      { reply_markup: kb }
    );
  });

  // 18. Premium emoji
  bot.callbackQuery(/^adm:emojis:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const entries = Object.entries(getAllEmojis());
    const page = Number(ctx.match[1]);
    const perPage = 15;
    const totalPages = Math.ceil(entries.length / perPage);
    const cur = Math.min(page, totalPages - 1);
    const slice = entries.slice(cur * perPage, (cur + 1) * perPage);
    const lines = slice.map(([em, id]) => `${pe(em)} — <code>${id}</code>`).join('\n');
    const kb = new InlineKeyboard();
    if (cur > 0) kb.add(btn('Oldingi', `adm:emojis:${cur - 1}`, '🚪'));
    if (cur + 1 < totalPages) kb.add(btn('Keyingi', `adm:emojis:${cur + 1}`, '➡️'));
    if (cur > 0 || cur + 1 < totalPages) kb.row();
    kb.add(btn('Emoji ID qo‘shish/o‘zgartirish', 'adm:emojiadd', '✏️')).row();
    kb.add(btn('Standartga qaytarish', 'adm:emojireset', '🔄')).add(btn('Orqaga', 'adm:home', '🚪'));

    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('✨')} <b>PREMIUM EMOJILAR (${entries.length} ta)</b>\nSahifa: ${cur + 1}/${totalPages}\n\n${lines}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:emojiadd', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'emojiadd' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('✨')} Format: <code>EMOJI CUSTOM_EMOJI_ID</code>\nMasalan: <code>👑 5326022492312086198</code>`,
      { reply_markup: backBtn('adm:emojis:0') }
    );
  });

  bot.callbackQuery('adm:emojireset', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    getData().emojis = {};
    setEmojiOverrides({});
    save();
    await answerCb(ctx, `Tiklandi (${Object.keys(DEFAULT_EMOJIS).length} ta)`);
  });

  // 19. Web ilova (suga.app)
  bot.callbackQuery('adm:webapp', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const url = getData().settings.webAppUrl;
    const kb = new InlineKeyboard()
      .add(urlBtn('Web ilovani ochish', url, '🌐'))
      .row()
      .add(btn('URL o‘zgartirish', 'adm:setwebapp', '✏️'))
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🌐')} <b>WEB ILOVA (suga.app)</b>\n\nJoriy manzil: <code>${esc(url)}</code>`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:setwebapp', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'webapp' });
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, `${pe('🌐')} Yangi HTTPS Web App URL yuboring:`, {
      reply_markup: backBtn('adm:webapp'),
    });
  });

  // 20. Majburiy kanallar
  bot.callbackQuery('adm:channels', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const channels = getData().channels || [];
    const kb = new InlineKeyboard();
    for (let i = 0; i < channels.length; i++) {
      kb.add(btn(`O‘chirish: ${channels[i].title}`, `adm:chdel:${i}`, '🗑', 'danger')).row();
    }
    kb.add(btn('Kanal qo‘shish', 'adm:chadd', '➕')).add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📺')} <b>MAJBURIY KANALLAR (${channels.length} ta)</b>\n` +
        (channels.length ? channels.map((c, i) => `${i + 1}. <b>${esc(c.title)}</b> (${esc(c.id)})`).join('\n') : 'Majburiy kanal yo‘q.'),
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:chadd', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'chadd' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📺')} Format: <code>@kanal_username | Sarlavha | https://t.me/kanal_username</code>`,
      { reply_markup: backBtn('adm:channels') }
    );
  });

  bot.callbackQuery(/^adm:chdel:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const idx = Number(ctx.match[1]);
    getData().channels.splice(idx, 1);
    save();
    await answerCb(ctx, 'O‘chirildi');
    const channels = getData().channels || [];
    const kb = new InlineKeyboard();
    for (let i = 0; i < channels.length; i++) {
      kb.add(btn(`O‘chirish: ${channels[i].title}`, `adm:chdel:${i}`, '🗑', 'danger')).row();
    }
    kb.add(btn('Kanal qo‘shish', 'adm:chadd', '➕')).add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('📺')} <b>MAJBURIY KANALLAR (${channels.length} ta)</b>`,
      { reply_markup: kb }
    );
  });

  // 21. Promo kodlar
  bot.callbackQuery('adm:promos', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const promos = Object.values(getData().promos || {});
    const kb = new InlineKeyboard();
    for (const p of promos.slice(0, 10)) {
      kb.add(btn(`${p.code} (${p.usedBy.length}/${p.maxUses}) 🗑`, `adm:promodel:${p.code}`, '🎟', 'danger')).row();
    }
    kb.add(btn('Promo kod yaratish', 'adm:promoadd', '➕')).add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎁')} <b>PROMO KODLAR (${promos.length} ta)</b>\nFoydalanuvchilar <code>/promo KOD</code> bilan ishlatadi.`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:promoadd', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'promoadd' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎟')} Format: <code>KOD TUR MIQDOR LIMIT</code>\nTurlar: <code>diamonds</code>, <code>dollars</code>, <code>coins</code>\nMasalan: <code>RAVEN2026 diamonds 15 100</code>`,
      { reply_markup: backBtn('adm:promos') }
    );
  });

  bot.callbackQuery(/^adm:promodel:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    delete getData().promos[ctx.match[1]];
    save();
    await answerCb(ctx, 'O‘chirildi');
  });

  // 22. Haftalik reyting
  bot.callbackQuery('adm:weekly', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const data = getData();
    const top = Object.entries(data.stats)
      .sort((a, b) => (b[1].weeklyScore || 0) - (a[1].weeklyScore || 0))
      .slice(0, 10)
      .map(([uid, st], i) => {
        const u = data.users[uid];
        return `${i + 1}. ${u ? mention(u.id, u.name) : uid} — <b>${st.weeklyScore || 0}</b> ball`;
      })
      .join('\n');
    const kb = new InlineKeyboard()
      .add(btn('G‘olibni mukofotlash va nolga tushirish', 'adm:weeklyreset', '🎖', 'success'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('🎖')} <b>HAFTALIK REYTING TOP-10</b>\n\n${top || 'Hozircha ma’lumot yo‘q.'}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:weeklyreset', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    const data = getData();
    const sorted = Object.entries(data.stats).sort((a, b) => (b[1].weeklyScore || 0) - (a[1].weeklyScore || 0));
    const prize = Number(data.settings.weeklyPrizeDiamonds || 50);
    if (sorted[0] && (sorted[0][1].weeklyScore || 0) > 0) {
      const winnerId = sorted[0][0];
      if (data.users[winnerId]) {
        data.users[winnerId].diamonds = (data.users[winnerId].diamonds || 0) + prize;
        sendHtml(ctx.api, Number(winnerId), `${pe('🎖')} Tabriklaymiz! Haftalik reytingda 1-o‘rin oldingiz va <b>${prize}</b> ${pe('💎')} yutib oldingiz!`);
      }
    }
    for (const st of Object.values(data.stats)) st.weeklyScore = 0;
    save();
    await answerCb(ctx, 'Haftalik reyting mukofotlandi va yangilandi ✅', true);
  });

  // 23. Adminlar
  bot.callbackQuery('adm:admins', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx);
    const admins = getData().admins || [];
    const kb = new InlineKeyboard()
      .add(btn('Admin qo‘shish / olish', 'adm:admintog', '👮'))
      .row()
      .add(btn('Orqaga', 'adm:home', '🚪'));
    const list = admins
      .map((id, i) => {
        const u = getData().users[String(id)];
        return `${i + 1}. <code>${id}</code> ${u ? `— ${mention(u.id, u.name)}` : ''}${isOwner(id) ? ' 👑' : ''}`;
      })
      .join('\n');
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('👮')} <b>BOT ADMINLARI (${admins.length})</b>\n\n${list}`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery('adm:admintog', async (ctx) => {
    if (!isOwner(ctx.from?.id)) return answerCb(ctx, 'Faqat bot egasi adminlarni boshqara oladi!', true);
    await answerCb(ctx);
    pendingInput.set(ctx.from.id, { type: 'admintog' });
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('👮')} Admin qilish yoki olish uchun foydalanuvchi ID sini yuboring:`,
      { reply_markup: backBtn('adm:admins') }
    );
  });

  // 24. Zaxira nusxa
  bot.callbackQuery('adm:backup', async (ctx) => {
    if (!isAdmin(ctx.from?.id)) return answerCb(ctx, 'Ruxsat yo‘q', true);
    await answerCb(ctx, 'Zaxira nusxa tayyorlanmoqda...');
    saveSync();
    try {
      await ctx.api.sendDocument(ctx.chat.id, new InputFile(FILE_PATH, `${brand.key}-backup-${Date.now()}.json`), {
        caption: `💾 ${brand.title} — To‘liq baza zaxira nusxasi`,
      });
    } catch (e) {
      await sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Zaxira nusxa yuborishda xatolik: ${esc(e.message)}`);
    }
  });

  // Handle pending admin text/video inputs
  bot.on('message', async (ctx, next) => {
    const uid = ctx.from?.id;
    if (!uid || ctx.chat.type !== 'private' || !isAdmin(uid)) return next();
    const state = pendingInput.get(uid);
    if (!state) return next();

    const text = (ctx.message.text || '').trim();
    if (text === '/cancel' || text === '/admin') {
      pendingInput.delete(uid);
      return next();
    }

    const data = getData();

    if (state.type === 'video') {
      if (text.toLowerCase() === 'clear') {
        data.videos[state.slot] = '';
      } else {
        const fid = ctx.message.video?.file_id || ctx.message.animation?.file_id;
        if (!fid) return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Video yoki GIF yuboring.`);
        data.videos[state.slot] = fid;
      }
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Video saqlandi!`, { reply_markup: backBtn('adm:videos') });
    }

    if (!text) return next();

    if (state.type === 'bal') {
      const [query, rawAmt] = text.split(/\s+/);
      const amt = Number(rawAmt);
      const u = findUserByQuery(query);
      if (!u || !Number.isFinite(amt)) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Foydalanuvchi topilmadi yoki miqdor xato.`);
      }
      u[state.field] = Math.max(0, Number(u[state.field] || 0) + amt);
      save();
      pendingInput.delete(uid);
      return sendHtml(
        ctx.api,
        ctx.chat.id,
        `${pe('✅')} ${mention(u.id, u.name)} balansi yangilandi: <b>${fmtNum(u[state.field])}</b>`,
        { reply_markup: backBtn() }
      );
    }

    if (state.type === 'shopprice') {
      const [rawPrice, cur] = text.split(/\s+/);
      const price = Number(rawPrice);
      const item = data.shop[state.key];
      if (!item || !Number.isFinite(price) || price < 0) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Xato format.`);
      }
      item.price = price;
      if (['dollars', 'diamonds', 'coins'].includes(cur)) item.currency = cur;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} <b>${esc(item.name)}</b> narxi yangilandi!`, {
        reply_markup: backBtn('adm:shop'),
      });
    }

    if (state.type === 'vip') {
      const [query, rawDays] = text.split(/\s+/);
      const days = Number(rawDays);
      const u = findUserByQuery(query);
      if (!u || !Number.isFinite(days)) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Topilmadi.`);
      u.vipUntil = days <= 0 ? 0 : Date.now() + days * 86400000;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('👑')} ${mention(u.id, u.name)} VIP holati yangilandi!`, {
        reply_markup: backBtn(),
      });
    }

    if (state.type === 'search') {
      const u = findUserByQuery(text);
      if (!u) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Foydalanuvchi topilmadi.`);
      pendingInput.delete(uid);
      const { text: card, kb } = renderUserCard(u);
      return sendHtml(ctx.api, ctx.chat.id, card, { reply_markup: kb });
    }

    if (state.type === 'giftall') {
      const [field, rawAmt] = text.split(/\s+/);
      const amt = Number(rawAmt);
      if (!['diamonds', 'dollars', 'coins'].includes(field) || !Number.isFinite(amt) || amt <= 0) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Format xato.`);
      }
      const all = Object.values(data.users);
      for (const u of all) u[field] = Number(u[field] || 0) + amt;
      save();
      pendingInput.delete(uid);
      return sendHtml(
        ctx.api,
        ctx.chat.id,
        `${pe('🎁')} <b>${all.length}</b> ta foydalanuvchiga <b>${amt} ${field}</b> berildi!`,
        { reply_markup: backBtn() }
      );
    }

    if (state.type === 'broadcast') {
      pendingInput.delete(uid);
      const targets = [
        ...Object.keys(data.users).map(Number),
        ...Object.keys(data.groups).map(Number),
      ].filter(Boolean);
      await sendHtml(ctx.api, ctx.chat.id, `${pe('🚀')} Tarqatish boshlandi (${targets.length} ta manzil)...`);
      let ok = 0;
      let fail = 0;
      await runConcurrent(targets, 15, async (tid) => {
        const res = await sendHtml(ctx.api, tid, text);
        if (res) ok++;
        else fail++;
      });
      return sendHtml(
        ctx.api,
        ctx.chat.id,
        `${pe('✅')} Tarqatish tugadi!\nYuborildi: <b>${ok}</b> | Xato: <b>${fail}</b>`,
        { reply_markup: backBtn() }
      );
    }

    if (state.type === 'adsset') {
      data.ads.text = text;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Reklama matni saqlandi!`, { reply_markup: backBtn('adm:ads') });
    }

    if (state.type === 'newsurl') {
      data.settings.newsChannel = text;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Yangiliklar kanali yangilandi!`, { reply_markup: backBtn('adm:news') });
    }

    if (state.type === 'progroup') {
      const [cidStr, rawDays] = text.split(/\s+/);
      const days = Number(rawDays);
      const g = data.groups[cidStr];
      if (!g || !Number.isFinite(days)) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Guruh bazada topilmadi yoki format xato.`);
      }
      g.proUntil = days <= 0 ? 0 : Date.now() + days * 86400000;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('👑')} <b>${esc(g.title)}</b> Pro holati yangilandi!`, {
        reply_markup: backBtn('adm:progroups'),
      });
    }

    if (state.type === 'setnum') {
      const num = Number(text);
      if (!Number.isFinite(num) || num <= 0) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Musbat son kiriting.`);
      data.settings[state.field] = num;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Sozlama saqlandi!`, { reply_markup: backBtn('adm:settings') });
    }

    if (state.type === 'emojiadd') {
      const [em, eid] = text.split(/\s+/);
      if (!em || !eid) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Format: EMOJI ID`);
      data.emojis[em] = eid;
      setEmojiOverrides(data.emojis);
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Saqlandi: ${pe(em)} -> <code>${esc(eid)}</code>`, {
        reply_markup: backBtn('adm:emojis:0'),
      });
    }

    if (state.type === 'webapp') {
      if (!text.startsWith('https://')) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} URL https:// bilan boshlanishi shart.`);
      data.settings.webAppUrl = text;
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Web App URL saqlandi!`, { reply_markup: backBtn('adm:webapp') });
    }

    if (state.type === 'chadd') {
      const [id, title, url] = text.split('|').map((s) => s.trim());
      if (!id || !title || !url) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Format xato.`);
      data.channels.push({ id, title, url });
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Kanal qo‘shildi!`, { reply_markup: backBtn('adm:channels') });
    }

    if (state.type === 'promoadd') {
      const [code, type, rawAmt, rawMax] = text.split(/\s+/);
      const amount = Number(rawAmt);
      const maxUses = Number(rawMax || 100);
      if (!code || !['diamonds', 'dollars', 'coins'].includes(type) || !Number.isFinite(amount)) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Format xato.`);
      }
      data.promos[code.toUpperCase()] = { code: code.toUpperCase(), type, amount, maxUses, usedBy: [], createdAt: Date.now() };
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🎁')} Promo kod yaratildi: <code>${esc(code.toUpperCase())}</code>`, {
        reply_markup: backBtn('adm:promos'),
      });
    }

    if (state.type === 'admintog') {
      const targetId = Number(text);
      if (!targetId) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Noto‘g‘ri ID.`);
      if (isOwner(targetId)) return sendHtml(ctx.api, ctx.chat.id, `${pe('👑')} Bot egasini olib tashlab bo‘lmaydi.`);
      const idx = data.admins.indexOf(targetId);
      if (idx >= 0) data.admins.splice(idx, 1);
      else data.admins.push(targetId);
      save();
      pendingInput.delete(uid);
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✅')} Adminlar ro‘yxati yangilandi!`, { reply_markup: backBtn('adm:admins') });
    }

    return next();
  });
}

module.exports = { registerAdminPanel };
