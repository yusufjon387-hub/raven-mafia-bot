const { pe, stripUnsupportedButtonFields } = require('../config/emojis');

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const mention = (id, name) => `<a href="tg://user?id=${id}"><b>${esc(name || 'O‘yinchi')}</b></a>`;

function stripCustomTags(html) {
  return String(html || '').replace(/<tg-emoji[^>]*>([\s\S]*?)<\/tg-emoji>/g, '$1');
}

async function safeCall(fn, fallbackFn = null) {
  try {
    return await fn();
  } catch (err) {
    const desc = String(err?.description || err?.message || '');
    const code = err?.error_code;
    if (code === 429) {
      const retry = Math.min(Number(err?.parameters?.retry_after || 1), 5);
      await new Promise((r) => setTimeout(r, retry * 1000));
      try {
        return await fn();
      } catch {
        return null;
      }
    }
    if (
      fallbackFn &&
      (desc.includes('BUTTON_CUSTOM_EMOJI_INVALID') ||
        desc.includes('DOCUMENT_INVALID') ||
        desc.includes('STYLE') ||
        desc.includes('CUSTOM_EMOJI') ||
        desc.includes("can't parse entities"))
    ) {
      try {
        return await fallbackFn();
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function sendHtml(api, chatId, text, extra = {}) {
  const opts = { parse_mode: 'HTML', disable_web_page_preview: true, ...extra };
  return safeCall(
    () => api.sendMessage(chatId, text, opts),
    () => {
      const fb = { ...opts, reply_markup: stripUnsupportedButtonFields(opts.reply_markup) };
      return api.sendMessage(chatId, stripCustomTags(text), fb);
    }
  );
}

async function replyHtml(ctx, text, extra = {}) {
  return sendHtml(ctx.api, ctx.chat.id, text, extra);
}

async function editHtml(ctxOrApi, chatId, messageId, text, extra = {}) {
  const api = ctxOrApi.api || ctxOrApi;
  const opts = { parse_mode: 'HTML', disable_web_page_preview: true, ...extra };
  try {
    return await api.editMessageText(chatId, messageId, text, opts);
  } catch (err) {
    const desc = String(err?.description || err?.message || '');
    if (desc.includes('message is not modified')) return null;
    if (
      desc.includes('BUTTON_CUSTOM_EMOJI_INVALID') ||
      desc.includes('DOCUMENT_INVALID') ||
      desc.includes('STYLE') ||
      desc.includes('CUSTOM_EMOJI')
    ) {
      try {
        const fb = { ...opts, reply_markup: stripUnsupportedButtonFields(opts.reply_markup) };
        return await api.editMessageText(chatId, messageId, stripCustomTags(text), fb);
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function answerCb(ctx, text = '', showAlert = false) {
  try {
    await ctx.answerCallbackQuery({ text, show_alert: showAlert });
  } catch {}
}

async function runConcurrent(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      try {
        results[cur] = await worker(items[cur], cur);
      } catch (err) {
        results[cur] = { error: err };
      }
    }
  });
  await Promise.all(runners);
  return results;
}

const lobbyDebounce = new Map();

function scheduleLobbyEdit(api, chatId, renderFn, delayMs = 700, botKey = 'default') {
  const key = `${botKey}:${chatId}`;
  const existing = lobbyDebounce.get(key);
  if (existing) clearTimeout(existing);
  const t = setTimeout(async () => {
    lobbyDebounce.delete(key);
    try {
      await renderFn();
    } catch {}
  }, delayMs);
  if (t.unref) t.unref();
  lobbyDebounce.set(key, t);
}

function clearLobbyEdit(chatId, botKey = 'default') {
  const key = `${botKey}:${chatId}`;
  const t = lobbyDebounce.get(key);
  if (t) clearTimeout(t);
  lobbyDebounce.delete(key);
}

async function checkRequiredChannels(api, userId, channels) {
  if (!Array.isArray(channels) || !channels.length) return [];
  const missing = [];
  for (const ch of channels) {
    try {
      const member = await api.getChatMember(ch.id, userId);
      if (['left', 'kicked'].includes(member.status)) missing.push(ch);
    } catch {
      // If bot cannot inspect channel, skip blocking so bot doesn't soft-lock
    }
  }
  return missing;
}

async function isGroupAdmin(api, chatId, userId, cachedAdmins = null) {
  if (Number(userId) === 1087968824) return true;
  if (Array.isArray(cachedAdmins) && cachedAdmins.includes(Number(userId))) return true;
  try {
    const member = await api.getChatMember(chatId, userId);
    return ['creator', 'administrator'].includes(member.status);
  } catch {
    return false;
  }
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toISOString().slice(0, 16).replace('T', ' ');
}

function statusDot(ok) {
  return ok ? pe('🟢') : pe('🔴');
}

module.exports = {
  esc,
  mention,
  stripCustomTags,
  safeCall,
  sendHtml,
  replyHtml,
  editHtml,
  answerCb,
  runConcurrent,
  scheduleLobbyEdit,
  clearLobbyEdit,
  checkRequiredChannels,
  isGroupAdmin,
  fmtNum,
  fmtDate,
  statusDot,
};
