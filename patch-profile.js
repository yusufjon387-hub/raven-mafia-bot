const fs = require('fs');

const file = 'src/bot/commands.js';
const backup = file + '.profile-backup';

let code = fs.readFileSync(file, 'utf8');

const start = code.indexOf("bot.callbackQuery('raven_profile'");
const end = code.lastIndexOf('\n\n\n};');

if (start === -1 || end === -1 || end <= start) {
  console.error('Profil handleri topilmadi. Fayl o‘zgartirilmadi.');
  process.exit(1);
}

const replacement = String.raw`
 bot.callbackQuery('raven_profile', async ctx => {
  await ctx.answerCallbackQuery();

  const {getData, save} = require('../database/database');
  const data = getData();
  const id = String(ctx.from.id);

  if (!data.users[id]) {
   data.users[id] = {
    id: ctx.from.id,
    name: ctx.from.first_name || 'Player',
    username: ctx.from.username || null,
    dollars: 0,
    coins: 0,
    diamonds: 0,
    inventory: {},
    createdAt: Date.now()
   };
  }

  const u = data.users[id];
  u.name = ctx.from.first_name || u.name;
  u.username = ctx.from.username || null;
  if (!u.inventory) u.inventory = {};

  const inv = u.inventory;
  const stats = data.stats[id] || {};
  const num = v => Number(v || 0);
  const esc = v => String(v).replace(/[&<>"]/g, c =>
   ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])
  );

  save();

  const inventory = [
   ['protection','🛡 Himoya'],
   ['bulletproof','🧱 Qotildan himoya'],
   ['voteProtection','🗳 Ovozdan himoya'],
   ['voiceProtection','♟ Ovoz berishdan himoya'],
   ['weapon','🔫 Miltiq'],
   ['mask','🎭 Maska'],
   ['fakeDocument','📄 Soxta hujjat'],
   ['verbena','🌿 Verbena giyohi'],
   ['ironShield','🛡 Temir qalqon']
  ];

  const kb = new InlineKeyboard();

  for (let i = 0; i < inventory.length; i += 2) {
   const a = inventory[i];
   const b = inventory[i + 1];

   kb.text(a[1] + ' — ' + num(inv[a[0]]) + ' ta',
    'profile_item:' + a[0]);

   if (b) {
    kb.text(b[1] + ' — ' + num(inv[b[0]]) + ' ta',
     'profile_item:' + b[0]);
   }
   kb.row();
  }

  kb.text('💎 Pro obuna', 'profile_pro')
    .text('🔷 Pro guruhlar', 'profile_groups').row()
    .text('🎁 Personal olish', 'profile_personal').row()
    .text('💵 Pul bo‘limi', 'profile_wallet')
    .text('💎 Olmos bo‘limi', 'profile_diamonds').row()
    .text('🏆 Top o‘yinchilar', 'profile_top');

  const message =
   '<b>🐦‍⬛ RAVEN MAFIA</b>\n\n' +
   '<b>ID:</b> <code>' + ctx.from.id + '</code>\n' +
   '<b>Ism:</b> ' + esc(u.name) + '\n' +
   '<b>Username:</b> ' +
   (u.username ? '@' + esc(u.username) : 'Mavjud emas') + '\n\n' +
   '💵 <b>Dollar:</b> ' + num(u.dollars) + '\n' +
   '🪙 <b>Raven Coin:</b> ' + num(u.coins) + '\n' +
   '💎 <b>Olmos:</b> ' + num(u.diamonds) + '\n\n' +
   '<b>🎒 INVENTAR</b>\n' +
   inventory.map(x => x[1] + ': ' + num(inv[x[0]]) + ' ta').join('\n') +
   '\n\n' +
   '🎭 <b>Keyingi o‘yindagi rol:</b> ' +
   esc(stats.lastRole || 'Hali mavjud emas') + '\n\n' +
   '🎮 <b>Jami o‘yinlar:</b> ' + num(stats.games) + '\n' +
   '🏆 <b>G‘alabalar:</b> ' + num(stats.wins);

  await ctx.reply(message, {
   parse_mode: 'HTML',
   reply_markup: kb
  });
 });

 bot.callbackQuery(/^profile_item:(.+)$/, async ctx => {
  const {getData} = require('../database/database');
  const user = getData().users[String(ctx.from.id)];
  const key = ctx.match[1];
  const amount = user && user.inventory
   ? Number(user.inventory[key] || 0)
   : 0;

  await ctx.answerCallbackQuery({
   text: 'Inventarda: ' + amount + ' ta',
   show_alert: true
  });
 });

 bot.callbackQuery(/^profile_(wallet|diamonds|pro|groups|personal|top)$/, async ctx => {
  const messages = {
   wallet: '💵 Pul bo‘limi hozircha tayyorlanmoqda.',
   diamonds: '💎 Olmos bo‘limi hozircha tayyorlanmoqda.',
   pro: '💎 Pro obuna bo‘limi tayyorlanmoqda.',
   groups: '🔷 Pro guruhlar bo‘limi tayyorlanmoqda.',
   personal: '🎁 Personal xizmatlari tayyorlanmoqda.',
   top: '🏆 Reyting tizimi tayyorlanmoqda.'
  };

  await ctx.answerCallbackQuery({
   text: messages[ctx.match[1]],
   show_alert: true
  });
 });
`;

fs.copyFileSync(file, backup);
fs.writeFileSync(file, code.slice(0, start) + replacement + code.slice(end));

console.log('Profil menyusi yangilandi.');
console.log('Zaxira nusxa: ' + backup);
