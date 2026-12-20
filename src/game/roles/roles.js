const ROLES = [
  ['don', 'Don', 'mafia', '🤵', 'Mafiya boshlig‘i. Har kecha qurbonni tanlaydi.'],
  ['mafia', 'Mafiya', 'mafia', '🕶', 'Don bilan birga shaharni egallashga urinadi.'],
  ['lawyer', 'Advokat', 'mafia', '👨‍💼', 'Mafiyani himoya qiladi va komissar tekshiruvidan yashiradi.'],
  ['mercenary', 'Yollanma qotil', 'mafia', '🥷', 'Mafiya safida yashirincha nishonlarni yo‘q qiladi.'],
  ['poisoner', 'Zaharlovchi', 'mafia', '💣', 'Tunda o‘yinchini zaharlaydi.'],
  ['commissioner', 'Komissar Kattani', 'town', '🕵️‍♂️', 'Tunda o‘yinchilarni tekshiradi yoki dushmanni otadi.'],
  ['sergeant', 'Serjant', 'town', '👮', 'Komissar yordamchisi; komissar halok bo‘lsa o‘rnini egallaydi.'],
  ['doctor', 'Doktor', 'town', '👨‍⚕️', 'Tunda bir o‘yinchini o‘limdan saqlab qoladi.'],
  ['healer', 'Tabib', 'town', '❤️', 'Shahar aholisiga shifo beradi va qutqaradi.'],
  ['guard', 'Qorovul', 'town', '👷‍♂️', 'Tanlangan o‘yinchini tungi hujumdan qo‘riqlaydi.'],
  ['hunter', 'Ovchi', 'town', '🏹', 'Kechasi shubhali o‘yinchilarni ovlaydi va tekshiradi.'],
  ['journalist', 'Jurnalist', 'town', '👩‍💻', 'Ikki o‘yinchining jamoasini tekshirib xabar beradi.'],
  ['snowgirl', 'Qorqiz', 'town', '✨', 'Tunda muzlatish va himoya kuchiga ega.'],
  ['wanderer', 'Daydi', 'town', '🧔‍♂️', 'Kechasi kimning uyiga kim kelganini kuzatadi.'],
  ['magician', 'Afsungar', 'town', '🧙‍♂️', 'Sehrli himoya va tekshiruv sohibi.'],
  ['heir', 'Voris', 'town', '🎖', 'Ustozi halok bo‘lsa uning kuchini meros oladi.'],
  ['gentleman', 'Janob', 'town', '🧑‍🎤', 'Ovoz berishda ikki barobar ta’sirga ega.'],
  ['lucky', 'Omadli', 'town', '🤞', 'Birinchi o‘limdan omad tufayli omon qoladi.'],
  ['wise', 'Donishmand', 'town', '📜', 'Tunda donolik bilan faktlarni aniqlaydi.'],
  ['king', 'Podshoh', 'town', '👑', 'Shaharning oliy hukmdori, ovozda ustun.'],
  ['brother', 'Aka', 'town', '👥', 'Ukasini taniydi va birga harakat qiladi.'],
  ['younger', 'Uka', 'town', '🫂', 'Akasini taniydi va tinchlik uchun kurashadi.'],
  ['traitor', 'Sotqin', 'town', '🦹‍♂️', 'Ehtiyot bo‘lmasa tomonini o‘zgartirishi mumkin.'],
  ['miner', 'Konchi', 'town', '🔧', 'Tunda boylik va resurs qazib oladi.'],
  ['banker', 'Banker', 'town', '💸', 'Shahar iqtisodiyotini boshqaradi.'],
  ['reviver', 'Reviver', 'town', '🦋', 'Halok bo‘lgan o‘yinchiga hayot bag‘ishlashi mumkin.'],
  ['santa', 'Qorbobo', 'town', '🎅', 'O‘yinchilarga sovg‘a va himoya ulashadi.'],
  ['citizen', 'Tinch aholi', 'town', '🙂', 'Kunduzgi muhokamada mafiyani topishga yordam beradi.'],
  ['killer', 'Qotil', 'neutral', '🔪', 'Yolg‘iz ovchi — barchani yo‘q qilib g‘olib bo‘lishni istaydi.'],
  ['true_vampire', 'Haqiqiy vampir', 'neutral', '🧛‍♂️', 'O‘yinchilarni vampirga aylantiradi yoki yo‘q qiladi.'],
  ['vampire', 'Vampir', 'neutral', '🧛', 'Tunda qon ichib tirik qoladi.'],
  ['wolf', 'Bo‘ri', 'neutral', '😼', 'To‘lin oyda shafqatsiz hujum qiladi.'],
  ['hybrid', 'Gibrid', 'neutral', '⚔️', 'Kuchli mustaqil jangchi.'],
  ['angry', 'G‘azabkor', 'neutral', '🎯', 'Qasos olish uchun harakat qiladi.'],
  ['sorcerer', 'Sehrgar', 'neutral', '🔮', 'Tunda sehr qo‘llaydi.'],
  ['merchant', 'Savdogar', 'neutral', '🪙', 'Buyum va tanga bilan savdo qiladi.'],
  ['robber', 'Qaroqchi', 'neutral', '🦹‍♂️', 'O‘yinchilardan narsa yoki rol o‘g‘irlaydi.'],
  ['fraudster', 'Aferist', 'neutral', '🎭', 'Ovoz va tekshiruvlarni chalg‘itadi.'],
  ['fox', 'Tulki', 'neutral', '🦊', 'Ayyorlik bilan omon qoladi.'],
  ['witch', 'Jodugar', 'neutral', '🧪', 'Shifo yoki zahar iksirini ishlatadi.'],
  ['suicide', 'Suitsid', 'neutral', '🤦', 'Kunduzgi ovoz berishda osilsa darhol g‘olib bo‘ladi!'],
].map(([id, name, team, emoji, desc]) => ({
  id,
  name,
  team,
  emoji: emoji === '🔮' || emoji === '🦊' ? '✨' : emoji,
  desc,
}));

const ROLE_MAP = new Map(ROLES.map((r) => [r.id, r]));

function getRole(id) {
  return ROLE_MAP.get(id) || { id, name: id, team: 'town', emoji: '👤', desc: '' };
}

module.exports = ROLES;
module.exports.getRole = getRole;
module.exports.ROLE_MAP = ROLE_MAP;
