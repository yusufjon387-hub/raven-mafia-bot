const { Bot } = require('grammy');
const config = require('./config/config');
const { saveSync } = require('./database/database');
const registerCommands = require('./bot/commands');
const { BOT_COMMANDS } = registerCommands;
const { startServer } = require('./server');

if (!config.token) {
  console.error('BOT_TOKEN .env faylida topilmadi!');
  process.exit(1);
}

const bot = new Bot(config.token);
registerCommands(bot);

bot.catch((err) => {
  console.error('RAVEN ERROR:', err.error?.message || err.message);
});

let serverRef = null;

async function bootstrap() {
  serverRef = await startServer(bot);

  bot.api
    .setMyCommands(BOT_COMMANDS)
    .then(() => console.log(`✅ ${BOT_COMMANDS.length} ta buyruq menyuga yuklandi.`))
    .catch((e) => console.error('setMyCommands error:', e.message));

  if (config.webhookUrl) {
    const hookTarget = config.webhookUrl.endsWith('/webhook')
      ? config.webhookUrl
      : `${config.webhookUrl}/webhook`;
    await bot.api.setWebhook(hookTarget, {
      secret_token: config.webhookSecret,
      drop_pending_updates: false,
    });
    const info = await bot.api.getMe();
    bot.botInfo = info;
    console.log('🖤 RAVEN MAFIA ONLINE (WEBHOOK MODE)');
    console.log('Bot: @' + info.username);
    console.log('Webhook: ' + hookTarget);
  } else {
    try {
      await bot.api.deleteWebhook({ drop_pending_updates: false });
    } catch {}
    await bot.start({
      onStart: (info) => {
        console.log('🖤 RAVEN MAFIA ONLINE (POLLING MODE)');
        console.log('Bot: @' + info.username);
      },
    });
  }
}

function shutdown(signal) {
  console.log(`Shutting down (${signal})...`);
  saveSync();
  if (serverRef) {
    try {
      serverRef.close();
    } catch {}
  }
  bot.stop().catch(() => {});
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  saveSync();
});
process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});

bootstrap().catch((err) => {
  console.error('Startup failed:', err);
  saveSync();
  process.exit(1);
});
