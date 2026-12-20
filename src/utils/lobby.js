const { pe } = require('../config/emojis');
const { esc } = require('./tg');

const MODE_LABELS = {
  classic: 'Klassik Mafia',
  vs: 'Jamoaviy (VS)',
  swap: 'Almashuvchi rollar',
  nick: 'Bitta nik (Anonim)',
};

function lobbyText(g) {
  const players = Object.values(g.players);
  const list = players
    .map((p, i) => `${i + 1}. <a href="tg://user?id=${p.id}"><b>${esc(g.mode === 'nick' ? p.codename : p.name)}</b></a>`)
    .join('\n');
  const rem = Math.max(0, Math.ceil(((g.regEndsAt || Date.now()) - Date.now()) / 1000));
  const modeName = MODE_LABELS[g.mode] || MODE_LABELS.classic;

  return (
    `${pe('✨')} <b>Ro‘yxatga olish davom etmoqda!</b>\n` +
    `${pe('🎯')} Rejim: <b>${modeName}</b>\n` +
    `${pe('📅')} Qolgan vaqt: <b>${rem} soniya</b>\n\n` +
    `${pe('👥')} <b>Ro‘yxatdan o‘tgan o‘yinchilar (${players.length}):</b>\n` +
    (list || 'Hozircha hech kim qo‘shilmagan') +
    `\n\n${pe('🚀')} Boshlash uchun: /startgame | Uzaytirish: /extend`
  );
}

module.exports = { lobbyText, MODE_LABELS };
