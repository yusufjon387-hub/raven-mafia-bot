const DEFAULT_EMOJIS = {
  '👑': '5326022492312086198',
  '💎': '5332657559654413103',
  '🖤': '5343725548642281939',
  '🪙': '5343713960820514770',
  '😼': '5341608619391624731',
  '4️⃣': '5352766386080885605',
  '🎁': '5251268036769394191',
  '🎅': '5208878930055968672',
  '🦋': '5226831601295468627',
  '🤵': '5325897671972523943',
  '👨‍⚕️': '5325966687802003713',
  '🧛': '5325615599995358820',
  '🏹': '5325822170742431564',
  '👨‍💼': '5327796068992194967',
  '🥷': '5341793736777049258',
  '🎭': '5332582097079023469',
  '👤': '5332661940521054699',
  '🫂': '5391320026869408028',
  '✅': '4916036072560919511',
  '☀️': '5175089039358821263',
  '🌕': '5445273092509170294',
  '⚙️': '5318933532825888187',
  '📊': '5438540301775952753',
  '📋': '5192918264648344789',
  '📢': '5330513091073427682',
  '📣': '6087116698895255914',
  '📰': '5440735356481724855',
  '✨': '4911241630633165627',
  '🌐': '5447410659077661506',
  '📺': '5355012477883004708',
  '👮': '5327915838450210030',
  '💾': '5307702773167440520',
  '🔧': '5413398757226076065',
  '🔄': '5127377673596700174',
  '📅': '6003664788549277842',
  '✉️': '5274103265485662299',
  '➕': '6231051773222586793',
  '➖': '5215635927224820367',
  '✍️': '5348406556188771519',
  '🛑': '5375288683479989479',
  '📤': '5445355530111437729',
  '👁': '5420375639540659276',
  '🗑': '5375464854448541659',
  '🟢': '5273804344351810787',
  '🔴': '5362021417833483604',
  '❓': '5210724894114869251',
  '🏁': '5927066550791048673',
  '➡️': '5215480011322042129',
  '🔘': '5116444615301399317',
  '🎯': '5350460637182993292',
  '👆': '5229077409629752304',
  '🚀': '5440895434207811442',
  '🔁': '5231357951364585638',
  '🧪': '5413379717636054871',
  '✏️': '5956143844457189176',
  '🏷': '5298877105000439431',
  '❤️': '5400356668124971058',
  '⚔️': '5408935401442267103',
  '💓': '5449455694870748968',
  '🔗': '5442912415274510645',
  '📜': '6334657396698253102',
  '🌙': '4951862447771223891',
  '🎟': '5377599075237502153',
  '😕': '5308029405430313814',
  '💸': '5440637512831753319',
  '🚪': '5330116639822202550',
  '🏓': '5269563867305879894',
  '👋': '4918354603281482671',
  '🎖': '5325940076184638491',
  '👇': '5231102735817918643',
  '🕶': '5204391462325735958',
  '🔪': '5325898960462691374',
  '🙂': '5201872275028092625',
  '👨': '5328188332650304393',
  '💣': '5327947191711468111',
  '👥': '5325827986128146767',
  '🤞': '5325545471769350231',
  '👩‍💻': '5325589409284788442',
  '🧔‍♂️': '5326038491065261472',
  '🧑‍🎤': '5326063066868126635',
  '🤦': '5325772791503430881',
  '🧙‍♂️': '5325591569653339916',
  '🧛‍♂️': '5325925176943088039',
  '🕵️‍♂️': '5325555122560866990',
  '🕵️': '5325555122560866990',
  '👷‍♂️': '5325570343924962362',
  '🦹‍♂️': '5325854593450546398',
};

const ALIAS_MAP = {
  '👁️': '👁',
  '🗑️': '🗑',
  '🏷️': '🏷',
  '🎟️': '🎟',
  '🎖️': '🎖',
  '🕶️': '🕶',
  '🕵': '🕵️',
  '☀': '☀️',
  '⚙': '⚙️',
  '✉': '✉️',
  '✍': '✍️',
  '✏': '✏️',
  '⚔': '⚔️',
  '❤': '❤️',
  '🏆': '🎖',
  '🛍': '🎁',
  '🛍️': '🎁',
  '🎮': '🎯',
  '🎬': '📺',
  '🛡': '🥷',
  '🛡️': '🥷',
  '🔎': '🕵️‍♂️',
  '🗳': '📜',
  '🗳️': '📜',
  '☠️': '💣',
  '☠': '💣',
  '❄️': '✨',
  '❄': '✨',
  '💵': '💸',
  '💠': '🖤',
  '🔷': '💎',
  '🩺': '👨‍⚕️',
  '💊': '👨‍⚕️',
  '⚖️': '⚔️',
  '⚖': '⚔️',
  '⬅️': '🚪',
  '🐦‍⬛': '🖤',
};

let customOverrides = {};

function setEmojiOverrides(map) {
  customOverrides = map && typeof map === 'object' ? { ...map } : {};
}

function normalizeKey(emoji) {
  if (!emoji) return '';
  const stripped = String(emoji).replace(/\uFE0F/g, '');
  if (customOverrides[emoji] || DEFAULT_EMOJIS[emoji]) return emoji;
  if (ALIAS_MAP[emoji]) return ALIAS_MAP[emoji];
  if (ALIAS_MAP[stripped]) return ALIAS_MAP[stripped];
  for (const key of Object.keys(DEFAULT_EMOJIS)) {
    if (key.replace(/\uFE0F/g, '') === stripped) return key;
  }
  return emoji;
}

function peId(emoji) {
  if (!emoji) return undefined;
  const k = normalizeKey(emoji);
  return customOverrides[emoji] || customOverrides[k] || DEFAULT_EMOJIS[k] || DEFAULT_EMOJIS[emoji];
}

function pe(emoji, fallbackEmoji = null) {
  const id = peId(emoji);
  if (id) {
    const base = String(emoji).replace(/[<>"]/g, '');
    return `<tg-emoji emoji-id="${id}">${base}</tg-emoji>`;
  }
  if (fallbackEmoji) {
    const fbId = peId(fallbackEmoji);
    if (fbId) return `<tg-emoji emoji-id="${fbId}">${fallbackEmoji}</tg-emoji>`;
  }
  return emoji;
}

function btn(text, callbackData, emoji = null, style = null) {
  const id = peId(emoji);
  const b = {
    text: id ? text : (emoji ? `${emoji} ${text}` : text),
    callback_data: callbackData,
  };
  if (id) b.icon_custom_emoji_id = id;
  if (style) b.style = style;
  return b;
}

function urlBtn(text, url, emoji = null, style = null) {
  const id = peId(emoji);
  const b = {
    text: id ? text : (emoji ? `${emoji} ${text}` : text),
    url,
  };
  if (id) b.icon_custom_emoji_id = id;
  if (style) b.style = style;
  return b;
}

function webBtn(text, url, emoji = null, style = null) {
  const id = peId(emoji);
  const b = {
    text: id ? text : (emoji ? `${emoji} ${text}` : text),
    web_app: { url },
  };
  if (id) b.icon_custom_emoji_id = id;
  if (style) b.style = style;
  return b;
}

function stripUnsupportedButtonFields(markup) {
  if (!markup || !Array.isArray(markup.inline_keyboard)) return markup;
  return {
    inline_keyboard: markup.inline_keyboard.map((row) =>
      row.map((button) => {
        const clean = { ...button };
        delete clean.icon_custom_emoji_id;
        delete clean.style;
        return clean;
      })
    ),
  };
}

function getAllEmojis() {
  return { ...DEFAULT_EMOJIS, ...customOverrides };
}

module.exports = {
  DEFAULT_EMOJIS,
  setEmojiOverrides,
  peId,
  pe,
  btn,
  urlBtn,
  webBtn,
  stripUnsupportedButtonFields,
  getAllEmojis,
};
