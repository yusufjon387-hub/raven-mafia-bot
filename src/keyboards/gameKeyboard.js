const { InlineKeyboard } = require('grammy');
const { urlBtn, btn } = require('../config/emojis');

function lobbyKeyboard(botUsername, chatId) {
  return new InlineKeyboard()
    .add(urlBtn('Qo‘shilish', `https://t.me/${botUsername}?start=join_${chatId}`, '🎯', 'success'))
    .row()
    .add(btn('Chiqish', `leave_game:${chatId}`, '🚪'))
    .add(btn('Boshlash', `start_game_btn:${chatId}`, '🚀', 'primary'));
}

function targetKeyboard(game, prefix) {
  const kb = new InlineKeyboard();
  const alivePlayers = Object.values(game.players).filter((p) => p.alive);
  for (let i = 0; i < alivePlayers.length; i += 2) {
    const p1 = alivePlayers[i];
    const p2 = alivePlayers[i + 1];
    const n1 = game.mode === 'nick' ? p1.codename : p1.name;
    kb.add(btn(n1.slice(0, 22), `${prefix}:${game.chatId}:${p1.id}`, '🎯'));
    if (p2) {
      const n2 = game.mode === 'nick' ? p2.codename : p2.name;
      kb.add(btn(n2.slice(0, 22), `${prefix}:${game.chatId}:${p2.id}`, '🎯'));
    }
    kb.row();
  }
  return kb;
}

module.exports = { lobbyKeyboard, targetKeyboard };
