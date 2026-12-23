const { InlineKeyboard } = require('grammy');
const { getData, save, ensureUser, ensureGroup, isAdmin, isVip, isProGroup } = require('../database/database');
const { pe, btn, webBtn } = require('../config/emojis');
const E = require('../game/engine/gameManager');
const { esc, mention, sendHtml, editHtml, answerCb, isGroupAdmin, fmtNum } = require('../utils/tg');

const ITEM_META = {
  protection: { name: 'Himoya', emoji: '🥷' },
  bulletproof: { name: 'Qotildan himoya', emoji: '💣' },
  voteProtection: { name: 'Ovozdan himoya', emoji: '📜' },
  voiceProtection: { name: 'Ovoz berishdan himoya', emoji: '🔒' },
  weapon: { name: 'Miltiq', emoji: '🏹' },
  mask: { name: 'Maska', emoji: '🎭' },
  fakeDocument: { name: 'Soxta hujjat', emoji: '📋' },
  verbena: { name: 'Verbena giyohi', emoji: '✨' },
  ironShield: { name: 'Temir qalqon', emoji: '⚔️' },
  stroker: { name: 'Stroker', emoji: '⚡' },
};

const pendingPara = new Map();
const luckyPots = new Map();

function buildProfileMessage(ctx, u, brand) {
  const data = getData();
  const inv = u.inventory || {};
  const stats = data.stats[String(u.id)] || {};
  const partner = u.partnerId ? data.users[String(u.partnerId)] : null;

  const kb = new InlineKeyboard();
  const keys = Object.keys(ITEM_META);
  for (let i = 0; i < keys.length; i += 2) {
    const k1 = keys[i];
    const k2 = keys[i + 1];
    kb.add(btn(`${ITEM_META[k1].name} — ${Number(inv[k1] || 0)} ta`, `profile_item:${k1}`, ITEM_META[k1].emoji));
    if (k2) kb.add(btn(`${ITEM_META[k2].name} — ${Number(inv[k2] || 0)} ta`, `profile_item:${k2}`, ITEM_META[k2].emoji));
    kb.row();
  }

  kb.add(btn('Do‘kon (Savdo)', 'open_shop', '🎁', 'primary'))
    .add(btn('Top o‘yinchilar', 'profile_top', '🎖'))
    .row()
    .add(btn('Pro obuna', 'profile_pro', '💎'))
    .add(btn('Pro guruhlar', 'profile_groups', '👑'))
    .row()
    .add(webBtn('Web ilova', data.settings.webAppUrl || 'https://suga.app/app', '🌐'));

  const text =
    `${pe(brand.emoji)} <b>${esc(brand.upper)} — PROFIL</b>\n\n` +
    `${pe('🏷')} <b>ID:</b> <code>${u.id}</code>\n` +
    `${pe('👤')} <b>Ism:</b> ${esc(u.name)}${isVip(u) ? ` ${pe('👑')}` : ''}\n` +
    `${pe('🔗')} <b>Username:</b> ${u.username ? '@' + esc(u.username) : 'Mavjud emas'}\n` +
    `${pe('❤️')} <b>Para:</b> ${partner ? mention(partner.id, partner.name) : 'Yo‘q'}\n\n` +
    `${pe('💸')} <b>Dollar:</b> <b>${fmtNum(u.dollars)}</b>\n` +
    `${pe('🪙')} <b>Raven Coin:</b> <b>${fmtNum(u.coins)}</b>\n` +
    `${pe('🖤')} <b>Eternal Coin:</b> <b>${fmtNum(u.eternalCoins)}</b>\n` +
    `${pe('💎')} <b>Olmos:</b> <b>${fmtNum(u.diamonds)}</b>\n\n` +
    `${pe('🎭')} <b>So‘nggi rol:</b> ${esc(stats.lastRole || 'Hali mavjud emas')}\n` +
    `${pe('🎯')} <b>O‘yinlar:</b> <b>${fmtNum(stats.games)}</b> | ${pe('🎖')} <b>G‘alabalar:</b> <b>${fmtNum(stats.wins)}</b>`;

  return { text, kb };
}

function buildShopMarkup() {
  const shop = getData().shop;
  const kb = new InlineKeyboard();
  for (const [key, item] of Object.entries(shop)) {
    if (!item.enabled) continue;
    const curLabel = item.currency === 'diamonds' ? '💎' : item.currency === 'coins' ? '🪙' : '💵';
    kb.add(btn(`${item.name} — ${item.price} ${curLabel}`, `buy_item:${key}`, item.emoji || '🎁')).row();
  }
  kb.add(btn('Profilga qaytish', 'raven_profile', '👤'));
  return kb;
}

function registerEconomyCommands(bot, brand = { key: 'raven', title: 'Raven Mafia', upper: 'RAVEN MAFIA', emoji: '🖤' }) {
  const G = E.scope(brand.key);
  // /profile
  const sendProfile = async (ctx) => {
    const u = ensureUser(ctx.from);
    const { text, kb } = buildProfileMessage(ctx, u, brand);
    await sendHtml(ctx.api, ctx.chat.id, text, { reply_markup: kb });
  };

  bot.command('profile', sendProfile);
  bot.callbackQuery('raven_profile', async (ctx) => {
    await answerCb(ctx);
    await sendProfile(ctx);
  });

  bot.callbackQuery(/^profile_item:(.+)$/, async (ctx) => {
    const u = ensureUser(ctx.from);
    const key = ctx.match[1];
    const meta = ITEM_META[key] || { name: key };
    const amt = Number(u.inventory?.[key] || 0);
    await answerCb(ctx, `${meta.name}: inventaringizda ${amt} ta mavjud.`, true);
  });

  bot.callbackQuery('profile_top', async (ctx) => {
    await answerCb(ctx);
    const data = getData();
    const sorted = Object.entries(data.stats)
      .sort((a, b) => (b[1].wins || 0) - (a[1].wins || 0))
      .slice(0, 10);
    const lines = sorted.map(([uid, st], i) => {
      const u = data.users[uid];
      return `${i + 1}. ${u ? mention(u.id, u.name) : uid} — ${pe('🎖')} <b>${st.wins || 0}</b> g‘alaba (${st.games || 0} o‘yin)`;
    });
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('🎖')} <b>TOP O‘YINCHILAR</b>\n\n${lines.join('\n') || 'Hozircha reyting bo‘sh.'}`
    );
  });

  bot.callbackQuery('profile_pro', async (ctx) => {
    await answerCb(ctx);
    const u = ensureUser(ctx.from);
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('💎')} <b>VIP OBUNA</b>\n\nHolatingiz: ${isVip(u) ? `${pe('🟢')} Faol` : `${pe('🔴')} Faol emas`}\n\nVIP olish uchun @${esc(getData().settings.ownerUsername || 'uzs_orginal')} ga murojaat qiling.`
    );
  });

  bot.callbackQuery('profile_groups', async (ctx) => {
    await answerCb(ctx);
    const pros = Object.values(getData().groups).filter((g) => isProGroup(g));
    const list = pros.slice(0, 15).map((g, i) => `${i + 1}. <b>${esc(g.title)}</b>`).join('\n');
    await sendHtml(ctx.api, ctx.chat.id, `${pe('👑')} <b>PRO GURUHLAR</b>\n\n${list || 'Hozircha Pro guruhlar yo‘q.'}`);
  });

  // /shop
  bot.command('shop', async (ctx) => {
    const u = ensureUser(ctx.from);
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('🎁')} <b>${esc(brand.upper)} DO‘KONI</b>\n\nSizning balansingiz: <b>${fmtNum(u.dollars)}</b> ${pe('💸')} | <b>${fmtNum(u.diamonds)}</b> ${pe('💎')} | <b>${fmtNum(u.coins)}</b> ${pe('🪙')}\n\nSotib olish uchun tovarni tanlang:`,
      { reply_markup: buildShopMarkup() }
    );
  });

  bot.callbackQuery('open_shop', async (ctx) => {
    await answerCb(ctx);
    const u = ensureUser(ctx.from);
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('🎁')} <b>${esc(brand.upper)} DO‘KONI</b>\n\nBalans: <b>${fmtNum(u.dollars)}</b> ${pe('💸')} | <b>${fmtNum(u.diamonds)}</b> ${pe('💎')} | <b>${fmtNum(u.coins)}</b> ${pe('🪙')}`,
      { reply_markup: buildShopMarkup() }
    );
  });

  bot.callbackQuery(/^buy_item:(.+)$/, async (ctx) => {
    const u = ensureUser(ctx.from);
    const key = ctx.match[1];
    const item = getData().shop[key];
    if (!item || !item.enabled) return answerCb(ctx, 'Bu tovar mavjud emas.', true);
    const cur = item.currency || 'dollars';
    if (Number(u[cur] || 0) < item.price) {
      return answerCb(ctx, `Mablag‘ yetarli emas! Kerak: ${item.price} ${cur}`, true);
    }
    u[cur] -= item.price;
    u.inventory[key] = Number(u.inventory[key] || 0) + 1;
    save();
    await answerCb(ctx, `✅ ${item.name} sotib olindi! (Jami: ${u.inventory[key]} ta)`, true);
  });

  // /top
  bot.command('top', async (ctx) => {
    const data = getData();
    const sorted = Object.entries(data.stats)
      .sort((a, b) => (b[1].weeklyScore || b[1].wins || 0) - (a[1].weeklyScore || a[1].wins || 0))
      .slice(0, 10);
    const lines = sorted.map(([uid, st], i) => {
      const u = data.users[uid];
      return `${i + 1}. ${u ? mention(u.id, u.name) : uid} — ${pe('🎖')} <b>${st.wins || 0}</b> g‘alaba | <b>${st.weeklyScore || 0}</b> ball`;
    });
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('🎖')} <b>GURUH VA BOT REYTINGI (TOP-10)</b>\n\n${lines.join('\n') || 'Hozircha reyting bo‘sh.'}`
    );
  });

  // /promo
  bot.command('promo', async (ctx) => {
    const code = String(ctx.match || '').trim().toUpperCase();
    if (!code) return sendHtml(ctx.api, ctx.chat.id, `${pe('🎟')} Foydalanish: <code>/promo KOD</code>`);
    const data = getData();
    const promo = data.promos[code];
    if (!promo) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Bunday promo kod topilmadi.`);
    if (promo.usedBy.includes(ctx.from.id)) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Siz bu promo kodni ishlatgansiz.`);
    if (promo.usedBy.length >= promo.maxUses) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Promo kod limiti tugagan.`);
    const u = ensureUser(ctx.from);
    u[promo.type] = Number(u[promo.type] || 0) + promo.amount;
    promo.usedBy.push(ctx.from.id);
    save();
    await sendHtml(ctx.api, ctx.chat.id, `${pe('🎁')} Tabriklaymiz! <b>+${promo.amount} ${promo.type}</b> hisobingizga qo‘shildi!`);
  });

  // /give (olmos yuborish) & /money (dollar yuborish)
  async function handleTransfer(ctx, field, label, emoji) {
    const sender = ensureUser(ctx.from);
    const replyUser = ctx.message?.reply_to_message?.from;
    const args = String(ctx.match || '').trim().split(/\s+/).filter(Boolean);
    const amt = Number(replyUser ? args[0] : args[1] || args[0]);
    if (!replyUser || replyUser.is_bot || replyUser.id === ctx.from.id) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe(emoji)} Foydalanish: foydalanuvchi xabariga reply qilib <code>/${field === 'diamonds' ? 'give' : 'money'} 10</code> yozing.`);
    }
    if (!Number.isInteger(amt) || amt <= 0) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} To‘g‘ri miqdor kiriting.`);
    }
    if (Number(sender[field] || 0) < amt) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Hisobingizda yetarli ${label} yo‘q.`);
    }
    const target = ensureUser(replyUser);
    sender[field] -= amt;
    target[field] = Number(target[field] || 0) + amt;
    save();
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe(emoji)} ${mention(sender.id, sender.name)} -> ${mention(target.id, target.name)} ga <b>${fmtNum(amt)}</b> ${label} yubordi!`
    );
  }

  bot.command('give', (ctx) => handleTransfer(ctx, 'diamonds', 'Olmos', '💎'));
  bot.command('money', (ctx) => handleTransfer(ctx, 'dollars', 'Dollar', '💸'));

  // /send (olmos sovg'asi yaratish)
  bot.command('send', async (ctx) => {
    const amt = Number(String(ctx.match || '').trim() || 1);
    const sender = ensureUser(ctx.from);
    if (!Number.isInteger(amt) || amt <= 0) return sendHtml(ctx.api, ctx.chat.id, `${pe('💎')} Foydalanish: <code>/send 5</code>`);
    if ((sender.diamonds || 0) < amt) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Olmosingiz yetarli emas.`);
    sender.diamonds -= amt;
    const gid = `${ctx.chat.id}_${Date.now()}`;
    getData().giveaways[gid] = { id: gid, chatId: ctx.chat.id, type: 'diamonds', total: amt, maxWinners: 1, claimed: [], creator: ctx.from.id };
    save();
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('🎁')} ${mention(sender.id, sender.name)} <b>${amt}</b> ${pe('💎')} sovg‘a yaratdi! Birinchi bosgan oladi!`,
      { reply_markup: new InlineKeyboard().add(btn(`Olish (${amt} 💎)`, `gw_claim:${gid}`, '🎁', 'success')) }
    );
  });

  // /gsend (guruh hisobiga olmos)
  bot.command('gsend', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    const amt = Number(String(ctx.match || '').trim());
    if (!Number.isInteger(amt) || amt <= 0) return sendHtml(ctx.api, ctx.chat.id, `${pe('💎')} Foydalanish: <code>/gsend 10</code>`);
    const u = ensureUser(ctx.from);
    if ((u.diamonds || 0) < amt) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Olmosingiz yetarli emas.`);
    const g = ensureGroup(ctx.chat);
    u.diamonds -= amt;
    g.diamondPool = Number(g.diamondPool || 0) + amt;
    save();
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('💎')} ${mention(u.id, u.name)} guruh hisobiga <b>${amt}</b> olmos qo‘shdi! (Guruh hisobi: <b>${g.diamondPool}</b> ${pe('💎')})`
    );
  });

  // /psend (o'yinchilarga olmos tarqatish)
  bot.command('psend', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    const g = G.getGame(ctx.chat.id);
    if (!g || !Object.keys(g.players).length) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Guruhda faol o‘yin o‘yinchilari yo‘q.`);
    const perPlayer = Number(String(ctx.match || '').trim() || 1);
    const players = Object.values(g.players);
    const total = perPlayer * players.length;
    const u = ensureUser(ctx.from);
    if (!Number.isInteger(perPlayer) || perPlayer <= 0 || (u.diamonds || 0) < total) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Yetarli olmos yo‘q (kerak: ${total} 💎).`);
    }
    u.diamonds -= total;
    for (const p of players) {
      const pu = ensureUser(p);
      pu.diamonds = Number(pu.diamonds || 0) + perPlayer;
    }
    save();
    await sendHtml(ctx.api, ctx.chat.id, `${pe('💎')} ${mention(u.id, u.name)} barcha <b>${players.length}</b> nafar o‘yinchiga <b>${perPlayer}</b> tadan olmos tarqatdi!`);
  });

  // /change (omad o'yini — 1 g'olib hammasini oladi)
  bot.command('change', async (ctx) => {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    const stake = Number(String(ctx.match || '').trim() || 50);
    if (!Number.isInteger(stake) || stake <= 0) return sendHtml(ctx.api, ctx.chat.id, `${pe('💸')} Foydalanish: <code>/change 50</code>`);
    const cid = String(ctx.chat.id);
    const potKey = `${brand.key}:${cid}`;
    if (luckyPots.has(potKey)) return sendHtml(ctx.api, ctx.chat.id, `${pe('🎯')} Hozir faol omad o‘yini ketmoqda!`);
    const u = ensureUser(ctx.from);
    if ((u.dollars || 0) < stake) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Dollar yetarli emas.`);
    u.dollars -= stake;
    save();
    const pot = { stake, bank: stake, players: [{ id: u.id, name: u.name }], timer: null };
    luckyPots.set(potKey, pot);
    const kb = new InlineKeyboard()
      .add(btn(`Qo‘shilish (${stake} $)`, `lucky_join:${cid}`, '🎯', 'success'))
      .add(btn('O‘ynash!', `lucky_draw:${cid}`, '🚀', 'primary'));
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('✨')} <b>OMAD O‘YINI (1 g‘olib hammasini oladi!)</b>\n\nTikish: <b>${stake}</b> ${pe('💸')}\nBank: <b>${pot.bank}</b> ${pe('💸')}\nIshtirokchilar: ${mention(u.id, u.name)}`,
      { reply_markup: kb }
    );
    pot.timer = setTimeout(async () => {
      const p = luckyPots.get(potKey);
      if (!p) return;
      luckyPots.delete(potKey);
      const win = p.players[Math.floor(Math.random() * p.players.length)];
      const wu = getData().users[String(win.id)];
      if (wu) {
        wu.dollars = Number(wu.dollars || 0) + p.bank;
        save();
      }
      await sendHtml(ctx.api, Number(cid), `${pe('🎖')} Omad o‘yini g‘olibi: ${mention(win.id, win.name)} — <b>${p.bank}</b> ${pe('💸')} yutib oldi!`);
    }, 30000);
    if (pot.timer.unref) pot.timer.unref();
  });

  bot.callbackQuery(/^lucky_join:(-?\d+)$/, async (ctx) => {
    const cid = ctx.match[1];
    const pot = luckyPots.get(`${brand.key}:${cid}`);
    if (!pot) return answerCb(ctx, 'O‘yin yakunlangan.', true);
    if (pot.players.some((p) => p.id === ctx.from.id)) return answerCb(ctx, 'Siz allaqachon qo‘shilgansiz.');
    const u = ensureUser(ctx.from);
    if ((u.dollars || 0) < pot.stake) return answerCb(ctx, 'Dollar yetarli emas!', true);
    u.dollars -= pot.stake;
    pot.bank += pot.stake;
    pot.players.push({ id: u.id, name: u.name });
    save();
    await answerCb(ctx, `Qo‘shildingiz! Bank: ${pot.bank}$`);
  });

  bot.callbackQuery(/^lucky_draw:(-?\d+)$/, async (ctx) => {
    const cid = ctx.match[1];
    const potKey = `${brand.key}:${cid}`;
    const pot = luckyPots.get(potKey);
    if (!pot) return answerCb(ctx, 'O‘yin yakunlangan.', true);
    if (pot.players[0]?.id !== ctx.from.id && !isAdmin(ctx.from.id)) return answerCb(ctx, 'Faqat boshlagan tugatadi.', true);
    clearTimeout(pot.timer);
    luckyPots.delete(potKey);
    const win = pot.players[Math.floor(Math.random() * pot.players.length)];
    const wu = getData().users[String(win.id)];
    if (wu) {
      wu.dollars = Number(wu.dollars || 0) + pot.bank;
      save();
    }
    await answerCb(ctx, 'G‘olib aniqlandi!');
    await sendHtml(ctx.api, Number(cid), `${pe('🎖')} Omad o‘yini g‘olibi: ${mention(win.id, win.name)} — <b>${pot.bank}</b> ${pe('💸')} yutib oldi!`);
  });

  // Giveaway system (/g, /ghimoya, /gmaska, /golmos, /gdollar, /gdollor, /govoz, /gosish, /gmiltiq, /ghujjat, /gqotil, /mgive, /resetgw)
  const GW_ALIASES = {
    himoya: { type: 'item', key: 'protection', label: 'Himoya', emoji: '🥷' },
    maska: { type: 'item', key: 'mask', label: 'Maska', emoji: '🎭' },
    olmos: { type: 'currency', key: 'diamonds', label: 'Olmos', emoji: '💎' },
    dollar: { type: 'currency', key: 'dollars', label: 'Dollar', emoji: '💸' },
    dollor: { type: 'currency', key: 'dollars', label: 'Dollar', emoji: '💸' },
    ovoz: { type: 'item', key: 'voiceProtection', label: 'Ovoz berishdan himoya', emoji: '🔒' },
    osish: { type: 'item', key: 'voteProtection', label: 'Ovozdan himoya', emoji: '📜' },
    miltiq: { type: 'item', key: 'weapon', label: 'Miltiq', emoji: '🏹' },
    hujjat: { type: 'item', key: 'fakeDocument', label: 'Soxta hujjat', emoji: '📋' },
    qotil: { type: 'item', key: 'bulletproof', label: 'Qotildan himoya', emoji: '💣' },
  };

  async function startGiveaway(ctx, spec, total, maxWinners) {
    if (ctx.chat.type === 'private') return sendHtml(ctx.api, ctx.chat.id, `${pe('❓')} Guruhda ishlating.`);
    if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(maxWinners) || maxWinners <= 0) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Format: <code>/g${spec.label.toLowerCase()} 10 5</code>`);
    }
    const sender = ensureUser(ctx.from);
    if (!isAdmin(ctx.from.id)) {
      if (spec.type === 'currency' && Number(sender[spec.key] || 0) < total) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Hisobingizda yetarli ${spec.label} yo‘q.`);
      }
      if (spec.type === 'item' && Number(sender.inventory?.[spec.key] || 0) < total) {
        return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Inventaringizda yetarli ${spec.label} yo‘q.`);
      }
      if (spec.type === 'currency') sender[spec.key] -= total;
      else sender.inventory[spec.key] -= total;
    }
    const perWinner = Math.max(1, Math.floor(total / maxWinners));
    const gid = `${ctx.chat.id}_${Date.now()}`;
    getData().giveaways[gid] = {
      id: gid,
      chatId: ctx.chat.id,
      spec,
      perWinner,
      maxWinners,
      claimed: [],
      creator: ctx.from.id,
    };
    save();
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('🎁')} <b>GIVEAWAY: ${esc(spec.label)}</b>\n\n` +
        `${pe('👤')} Tashkilotchi: ${mention(sender.id, sender.name)}\n` +
        `${pe(spec.emoji)} Har bir g‘olibga: <b>${perWinner}</b> ta\n` +
        `${pe('👥')} G‘oliblar soni: <b>0 / ${maxWinners}</b>`,
      { reply_markup: new InlineKeyboard().add(btn(`Qatnashish / Olish`, `gw_claim:${gid}`, '🎁', 'success')) }
    );
  }

  bot.command('g', async (ctx) => {
    const [rawItem, rawTotal, rawWinners] = String(ctx.match || '').trim().split(/\s+/);
    const spec = GW_ALIASES[(rawItem || '').toLowerCase()];
    if (!spec) {
      return sendHtml(
        ctx.api,
        ctx.chat.id,
        `${pe('🎁')} Foydalanish: <code>/g &lt;buyum&gt; &lt;jami&gt; &lt;g‘olib&gt;</code>\nBuyumlar: ${Object.keys(GW_ALIASES).join(', ')}`
      );
    }
    return startGiveaway(ctx, spec, Number(rawTotal), Number(rawWinners || 1));
  });

  bot.command('mgive', async (ctx) => {
    const [rawTotal, rawWinners] = String(ctx.match || '').trim().split(/\s+/);
    return startGiveaway(ctx, GW_ALIASES.dollar, Number(rawTotal), Number(rawWinners || 1));
  });

  for (const [alias, spec] of Object.entries(GW_ALIASES)) {
    bot.command(`g${alias}`, async (ctx) => {
      const [rawTotal, rawWinners] = String(ctx.match || '').trim().split(/\s+/);
      return startGiveaway(ctx, spec, Number(rawTotal), Number(rawWinners || 1));
    });
  }

  bot.command('resetgw', async (ctx) => {
    const can = isAdmin(ctx.from.id) || (await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id));
    if (!can) return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat adminlar bekor qila oladi.`);
    const gws = getData().giveaways;
    let count = 0;
    for (const [k, gw] of Object.entries(gws)) {
      if (gw.chatId === ctx.chat.id) {
        delete gws[k];
        count++;
      }
    }
    save();
    await sendHtml(ctx.api, ctx.chat.id, `${pe('🗑')} <b>${count}</b> ta faol tarqatma bekor qilindi.`);
  });

  bot.callbackQuery(/^gw_claim:(.+)$/, async (ctx) => {
    const gid = ctx.match[1];
    const data = getData();
    const gw = data.giveaways[gid];
    if (!gw) return answerCb(ctx, 'Tarqatma yakunlangan yoki bekor qilingan.', true);
    if (gw.claimed.includes(ctx.from.id)) return answerCb(ctx, 'Siz allaqachon olgansiz!', true);
    if (gw.claimed.length >= gw.maxWinners) {
      delete data.giveaways[gid];
      save();
      return answerCb(ctx, 'O‘rinlar tugadi!', true);
    }
    const u = ensureUser(ctx.from);
    if (gw.spec) {
      if (gw.spec.type === 'currency') u[gw.spec.key] = Number(u[gw.spec.key] || 0) + gw.perWinner;
      else u.inventory[gw.spec.key] = Number(u.inventory[gw.spec.key] || 0) + gw.perWinner;
    } else if (gw.type === 'diamonds') {
      u.diamonds = Number(u.diamonds || 0) + gw.total;
    }
    gw.claimed.push(ctx.from.id);
    const done = gw.claimed.length >= gw.maxWinners;
    if (done) delete data.giveaways[gid];
    save();
    await answerCb(ctx, `🎁 Tabriklaymiz! Sovg‘angiz hisobingizga qo‘shildi!`, true);
    if (gw.spec) {
      const msg = ctx.callbackQuery.message;
      const newText =
        `${pe('🎁')} <b>GIVEAWAY: ${esc(gw.spec.label)}</b>\n\n` +
        `${pe(gw.spec.emoji)} Har bir g‘olibga: <b>${gw.perWinner}</b> ta\n` +
        `${pe('👥')} G‘oliblar: <b>${gw.claimed.length} / ${gw.maxWinners}</b>` +
        (done ? `\n\n${pe('✅')} <b>Tarqatma yakunlandi!</b>` : '');
      await editHtml(
        ctx,
        msg.chat.id,
        msg.message_id,
        newText,
        done ? {} : { reply_markup: new InlineKeyboard().add(btn('Qatnashish / Olish', `gw_claim:${gid}`, '🎁', 'success')) }
      );
    }
  });

  // Couples (/para, /mypara, /dpara)
  bot.command('para', async (ctx) => {
    const replyUser = ctx.message?.reply_to_message?.from;
    if (!replyUser || replyUser.is_bot || replyUser.id === ctx.from.id) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('❤️')} Para taklif qilish uchun foydalanuvchiga reply qilib <code>/para</code> yozing.`);
    }
    const u1 = ensureUser(ctx.from);
    const u2 = ensureUser(replyUser);
    if (u1.partnerId) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Sizning parangiz allaqachon bor!`);
    if (u2.partnerId) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Bu foydalanuvchining parasi bor!`);
    const pid = `${u1.id}_${u2.id}_${Date.now()}`;
    pendingPara.set(pid, { from: u1.id, to: u2.id });
    const kb = new InlineKeyboard()
      .add(btn('Qabul qilish', `para_acc:${pid}`, '❤️', 'success'))
      .add(btn('Rad etish', `para_dec:${pid}`, '🛑', 'danger'));
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('💓')} ${mention(u1.id, u1.name)} sizga (${mention(u2.id, u2.name)}) <b>para</b> bo‘lishni taklif qilmoqda!`,
      { reply_markup: kb }
    );
  });

  bot.callbackQuery(/^para_acc:(.+)$/, async (ctx) => {
    const p = pendingPara.get(ctx.match[1]);
    if (!p) return answerCb(ctx, 'Taklif muddati tugagan.', true);
    if (ctx.from.id !== p.to) return answerCb(ctx, 'Bu taklif sizga emas.', true);
    pendingPara.delete(ctx.match[1]);
    const data = getData();
    const u1 = data.users[String(p.from)];
    const u2 = data.users[String(p.to)];
    if (!u1 || !u2 || u1.partnerId || u2.partnerId) return answerCb(ctx, 'Amalga oshmadi.', true);
    u1.partnerId = u2.id;
    u1.partnerSince = Date.now();
    u2.partnerId = u1.id;
    u2.partnerSince = Date.now();
    save();
    await answerCb(ctx, '❤️ Tabriklaymiz!');
    await editHtml(
      ctx,
      ctx.chat.id,
      ctx.callbackQuery.message.message_id,
      `${pe('❤️')} ${mention(u1.id, u1.name)} va ${mention(u2.id, u2.name)} endi rasmiy <b>Para</b>!`
    );
  });

  bot.callbackQuery(/^para_dec:(.+)$/, async (ctx) => {
    const p = pendingPara.get(ctx.match[1]);
    if (!p) return answerCb(ctx, 'Taklif topilmadi.');
    if (ctx.from.id !== p.to && ctx.from.id !== p.from) return answerCb(ctx, 'Sizga tegishli emas.', true);
    pendingPara.delete(ctx.match[1]);
    await answerCb(ctx, 'Rad etildi');
    await editHtml(ctx, ctx.chat.id, ctx.callbackQuery.message.message_id, `${pe('😕')} Para taklifi rad etildi.`);
  });

  bot.command('mypara', async (ctx) => {
    const u = ensureUser(ctx.from);
    if (!u.partnerId) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Sizda hozircha para yo‘q.`);
    const p = getData().users[String(u.partnerId)];
    const days = Math.max(1, Math.floor((Date.now() - (u.partnerSince || Date.now())) / 86400000));
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('❤️')} <b>Sizning parangiz:</b> ${p ? mention(p.id, p.name) : u.partnerId}\n${pe('📅')} Birgalikda: <b>${days} kun</b>`
    );
  });

  bot.command('dpara', async (ctx) => {
    const u = ensureUser(ctx.from);
    if (!u.partnerId) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Sizda para yo‘q.`);
    const p = getData().users[String(u.partnerId)];
    if (p) {
      p.partnerId = null;
      p.partnerSince = 0;
    }
    u.partnerId = null;
    u.partnerSince = 0;
    save();
    await sendHtml(ctx.api, ctx.chat.id, `${pe('💔')} Parangiz bekor qilindi.`);
  });

  // Stroker commands (/strokerinfo, /tstroker)
  bot.command('strokerinfo', async (ctx) => {
    if (!isAdmin(ctx.from.id) && !(await isGroupAdmin(ctx.api, ctx.chat.id, ctx.from.id))) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('🛑')} Faqat adminlar uchun.`);
    }
    const targetUser = ctx.message?.reply_to_message?.from || ctx.from;
    const u = ensureUser(targetUser);
    await sendHtml(
      ctx.api,
      ctx.chat.id,
      `${pe('✨')} <b>STROKER MA’LUMOTI</b>\n\n${pe('👤')} Foydalanuvchi: ${mention(u.id, u.name)}\n${pe('🎯')} Stroker soni: <b>${Number(u.stroker || u.inventory?.stroker || 0)}</b>`
    );
  });

  bot.command('tstroker', async (ctx) => {
    const replyUser = ctx.message?.reply_to_message?.from;
    if (!replyUser || replyUser.is_bot || replyUser.id === ctx.from.id) {
      return sendHtml(ctx.api, ctx.chat.id, `${pe('✨')} Foydalanuvchiga reply qilib <code>/tstroker</code> yozing.`);
    }
    const u1 = ensureUser(ctx.from);
    const u2 = ensureUser(replyUser);
    const count = Number(u1.stroker || u1.inventory?.stroker || 0);
    if (count <= 0) return sendHtml(ctx.api, ctx.chat.id, `${pe('😕')} Sizda stroker mavjud emas.`);
    if ((u1.inventory?.stroker || 0) > 0) u1.inventory.stroker--;
    else u1.stroker--;
    u2.inventory.stroker = Number(u2.inventory.stroker || 0) + 1;
    save();
    await sendHtml(ctx.api, ctx.chat.id, `${pe('✨')} ${mention(u1.id, u1.name)} -> ${mention(u2.id, u2.name)} ga 1 ta Stroker o‘tkazdi!`);
  });
}

module.exports = { registerEconomyCommands };
