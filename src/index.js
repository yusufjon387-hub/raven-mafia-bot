const { Bot } = require('grammy');
const config = require('./config/config');
const { saveSync } = require('./database/database');
const registerCommands = require('./bot/commands');
const { BOT_COMMANDS } = registerCommands;
const { startServer } = require('./server');

if (!config.bots.length) {
  console.error('BOT_TOKEN yoki ALMEX_BOT_TOKEN .env faylida topilmadi!');
  process.exit(1);
}

const botRegistry = new Map();
const botStatuses = [];
let serverRef = null;

async function startSingleBot(botCfg) {
  const bot = new Bot(botCfg.token);
  const brand = {
    key: botCfg.key,
    title: botCfg.title,
    upper: botCfg.upper,
    emoji: botCfg.emoji,
  };

  try {
    const info = await bot.api.getMe();
    bot.botInfo = info;
    if (String(info.username || '').toLowerCase().includes('almex')) {
      brand.key = 'almex';
      brand.title = process.env.ALMEX_BOT_TITLE || 'Almex Mafia';
      brand.upper = process.env.ALMEX_BOT_NAME || 'ALMEX MAFIA';
      brand.emoji = '👑';
    }
  } catch (err) {
    console.error(`[${botCfg.key}] getMe error:`, err.message);
  }

  botRegistry.set(brand.key, bot);
  registerCommands(bot, brand, botRegistry);

  bot.catch((err) => {
    console.error(`[${brand.upper}] ERROR:`, err.error?.message || err.message);
  });

  bot.api
    .setMyCommands(BOT_COMMANDS)
    .then(() => console.log(`✅ [${brand.upper}] ${BOT_COMMANDS.length} ta buyruq menyuga yuklandi.`))
    .catch((e) => console.error(`[${brand.upper}] setMyCommands error:`, e.message));

  const statusEntry = {
    key: brand.key,
    title: brand.title,
    emoji: brand.emoji,
    username: bot.botInfo?.username || null,
    online: false,
  };
  botStatuses.push(statusEntry);

  if (config.webhookUrl) {
    const base = config.webhookUrl.replace(/\/webhook.*$/, '');
    const hookTarget = `${base}/webhook/${brand.key}`;
    await bot.api.setWebhook(hookTarget, {
      secret_token: config.webhookSecret,
      drop_pending_updates: false,
    });
    statusEntry.online = true;
    console.log(`${brand.emoji} ${brand.upper} ONLINE (WEBHOOK MODE) -> @${bot.botInfo?.username || brand.key}`);
  } else {
    try {
      await bot.api.deleteWebhook({ drop_pending_updates: false });
    } catch {}
    // Start polling without blocking other bots
    bot
      .start({
        onStart: (info) => {
          statusEntry.username = info.username;
          statusEntry.online = true;
          console.log(`${brand.emoji} ${brand.upper} ONLINE (POLLING MODE) -> @${info.username}`);
        },
      })
      .catch((err) => {
        statusEntry.online = false;
        console.error(`[${brand.upper}] polling error:`, err.message);
      });
  }
}

async function bootstrap() {
  for (const botCfg of config.bots) {
    try {
      await startSingleBot(botCfg);
    } catch (err) {
      console.error(`[${botCfg.key}] failed to initialize:`, err.message);
    }
  }
  serverRef = await startServer(botRegistry, botStatuses);
}

function shutdown(signal) {
  console.log(`Shutting down (${signal})...`);
  saveSync();
  if (serverRef) {
    try {
      serverRef.close();
    } catch {}
  }
  for (const bot of botRegistry.values()) {
    bot.stop().catch(() => {});
  }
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
