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
    .map((p) => `<a href="tg://user?id=${p.id}"><b>${esc(g.mode === 'nick' ? p.codename : p.name)}</b></a>`)
    .join(', ');

  return (
    `🎲 <b>Ro‘yxatga olish davom etmoqda</b>\n` +
    `Ro‘yxatdan o‘tgan o‘yinchilar:\n\n` +
    (list || 'Hozircha hech kim qo‘shilmagan') +
    `\n\nJami: ${players.length}`
  );
}

module.exports = { lobbyText, MODE_LABELS };
