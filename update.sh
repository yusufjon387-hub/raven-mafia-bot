#!/data/data/com.termux/files/usr/bin/bash
set -e

echo "RAVEN MAFIA — SYSTEM UPDATE"

mkdir -p src/game/{combat,economy,engine,events,phases,roles,victory}
mkdir -p src/{bot,config,database,keyboards,services,utils}

# ROLE DATABASE
cat > src/game/roles/roles.js <<'EOF'
module.exports = [
['don','Don','mafia'],['mafia','Mafiya','mafia'],
['lawyer','Advokat','mafia'],['mercenary','Yollanma qotil','mafia'],
['journalist','Jurnalist','town'],['poisoner','Zaharlovchi','mafia'],
['merchant','Savdogar','neutral'],['brother','Aka','town'],
['younger','Uka','town'],['commissioner','Komissar Kattani','town'],
['sergeant','Serjant','town'],['doctor','Doktor','town'],
['healer','Tabib','town'],['snowgirl','Qorqiz','town'],
['wanderer','Daydi','town'],['magician','Afsungar','town'],
['heir','Voris','town'],['gentleman','Janob','town'],
['lucky','Omadli','town'],['hunter','Ovchi','town'],
['wise','Donishmand','town'],['guard','Qorovul','town'],
['king','Podshoh','town'],['suicide','Suitsid','neutral'],
['traitor','Sotqin','town'],['citizen','Tinch aholi','town'],
['killer','Qotil','neutral'],['true_vampire','Haqiqiy vampir','neutral'],
['vampire','Vampir','neutral'],['wolf','Bo‘ri','neutral'],
['hybrid','Gibrid','neutral'],['angry','G‘azabkor','neutral'],
['sorcerer','Sehrgar','neutral'],['miner','Konchi','town'],
['banker','Banker','town'],['robber','Qaroqchi','neutral'],
['fraudster','Aferist','neutral'],['fox','Tulki','neutral'],
['witch','Jodugar','neutral'],['reviver','Reviver','town'],
['santa','Qorbobo','town']
].map(([id,name,team])=>({id,name,team}));
EOF

# DATABASE
cat > src/database/database.js <<'EOF'
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname,'data.json');
let data = {games:{},users:{},stats:{}};

try {
  if(fs.existsSync(file)){
    const old=JSON.parse(fs.readFileSync(file,'utf8'));
    data={...data,...old};
  }
} catch(e) {
  console.error('Database load error:',e.message);
}

function save(){
  const temp=file+'.tmp';
  fs.writeFileSync(temp,JSON.stringify(data,null,2));
  fs.renameSync(temp,file);
}
function getData(){return data;}

module.exports={getData,save};
EOF

# GAME ENGINE
cat > src/game/engine/gameManager.js <<'EOF'
const {getData,save}=require('../../database/database');
const ROLES=require('../roles/roles');

const timers=new Map();

function getGame(id){return getData().games[String(id)]||null;}

function createGame(chatId,user){
 const data=getData(),id=String(chatId);
 if(data.games[id]&&data.games[id].status!=='finished')return false;
 data.games[id]={
  chatId,host:user.id,status:'waiting',mode:'almex',
  players:{},day:0,actions:{},votes:{},
  createdAt:Date.now(),nightEnds:null,dayEnds:null,
  log:[]
 };
 addPlayer(chatId,user);
 save();return true;
}

function addPlayer(chatId,user){
 const g=getGame(chatId);
 if(!g||g.status!=='waiting')return 'no_game';
 if(g.players[user.id])return 'joined';
 g.players[user.id]={
  id:user.id,name:user.first_name||'Player',
  username:user.username||null,alive:true,
  role:null,protected:false,blocked:false
 };
 save();return 'success';
}
function joinGame(id,user){return addPlayer(id,user);}
function leaveGame(id,userId){
 const g=getGame(id);
 if(!g||g.status!=='waiting'||!g.players[userId])return false;
 delete g.players[userId];save();return true;
}
function alive(g){return Object.values(g.players).filter(p=>p.alive);}
function player(g,id){return g.players[String(id)];}
function setTimer(id,fn,ms){
 clearTimer(id);
 const t=setTimeout(()=>{timers.delete(String(id));fn();},ms);
 timers.set(String(id),t);
}
function clearTimer(id){
 const t=timers.get(String(id));
 if(t)clearTimeout(t);
 timers.delete(String(id));
}
function shuffle(a){
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
function assignRoles(g){
 const ps=shuffle(alive(g));
 const n=ps.length;
 const mafia=Math.max(1,Math.floor(n/4));
 const pool=[
  'don',...Array(mafia-1).fill('mafia'),
  'commissioner','doctor','healer','citizen','citizen',
  'hunter','guard','journalist','lucky','sergeant'
 ];
 const roles=shuffle(pool).slice(0,n);
 while(roles.length<n)roles.push('citizen');
 ps.forEach((p,i)=>p.role=roles[i]);
}
function startGame(id){
 const g=getGame(id);
 if(!g||g.status!=='waiting'||alive(g).length<6)return false;
 assignRoles(g);
 g.status='night';g.day=1;g.actions={};g.votes={};
 save();return true;
}
function action(id,actorId,targetId,mode){
 const g=getGame(id);
 if(!g||g.status!=='night')return 'phase';
 const a=player(g,actorId),t=player(g,targetId);
 if(!a||!a.alive||!t||!t.alive)return 'player';
 if(a.id===t.id&& !['heal','observe'].includes(mode))return 'self';
 if(g.actions[actorId])return 'already';
 g.actions[actorId]={actor:actorId,target:targetId,mode,role:a.role};
 save();return 'ok';
}
function vote(id,actorId,targetId){
 const g=getGame(id);
 if(!g||g.status!=='day')return 'phase';
 const a=player(g,actorId),t=player(g,targetId);
 if(!a||!a.alive||!t||!t.alive)return 'player';
 g.votes[actorId]=targetId;save();return 'ok';
}
function resolveNight(id){
 const g=getGame(id);
 if(!g||g.status!=='night')return null;
 const actions=Object.values(g.actions);
 const dead=new Set(),protectedSet=new Set();
 const events=[];
 for(const a of actions){
  if(['heal','protect'].includes(a.mode))protectedSet.add(String(a.target));
 }
 for(const a of actions){
  if(a.mode==='kill'||a.mode==='poison'){
   const target=player(g,a.target);
   if(!target||!target.alive)continue;
   if(protectedSet.has(String(a.target)))continue;
   if(target.role==='lucky'&&!target.luckyUsed){
    target.luckyUsed=true;continue;
   }
   dead.add(String(a.target));
  }
 }
 for(const id2 of dead){
  const p=player(g,id2);if(p)p.alive=false;
 }
 for(const a of actions){
  if(a.mode==='observe'){
   const t=player(g,a.target);
   const actor=player(g,a.actor);
   if(t&&actor)events.push({privateTo:actor.id,text:`🔎 Tekshiruv: ${t.name} — ${ROLES.find(r=>r.id===t.role)?.name||'Noma’lum'}`});
  }
 }
 g.actions={};g.votes={};g.status='day';
 save();
 return {dead:[...dead].map(x=>player(g,x)?.name).filter(Boolean),events};
}
function resolveVote(id){
 const g=getGame(id);
 if(!g||g.status!=='day')return null;
 const counts={};
 for(const target of Object.values(g.votes))counts[target]=(counts[target]||0)+1;
 const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
 let executed=null;
 if(sorted.length&&(!sorted[1]||sorted[0][1]>sorted[1][1])){
  executed=player(g,sorted[0][0]);
  if(executed)executed.alive=false;
 }
 g.votes={};
 const result=checkWinner(g);
 if(result)g.status='finished';
 save();
 return {executed:executed?.name||null,winner:result};
}
function checkWinner(g){
 const alivePlayers=alive(g);
 const mafia=alivePlayers.filter(p=>['don','mafia','lawyer','poisoner'].includes(p.role)).length;
 const town=alivePlayers.filter(p=>{
  const r=ROLES.find(x=>x.id===p.role);return r&&r.team==='town';
 }).length;
 const killers=alivePlayers.filter(p=>['killer','true_vampire','vampire','wolf','hybrid'].includes(p.role)).length;
 if(!alivePlayers.length)return 'Hech kim';
 if(!mafia&&!killers)return 'Shahar aholisi';
 if(mafia>=town+killers)return 'Mafiya';
 if(alivePlayers.length===1)return alivePlayers[0].name;
 return null;
}
function beginNextNight(id){
 const g=getGame(id);
 if(!g||g.status!=='day')return false;
 const winner=checkWinner(g);
 if(winner){g.status='finished';save();return winner;}
 g.day++;g.status='night';g.actions={};g.votes={};save();return true;
}
function finish(id){
 const g=getGame(id);if(!g)return false;
 g.status='finished';clearTimer(id);save();return true;
}
module.exports={
 getGame,createGame,joinGame,leaveGame,alive,startGame,
 action,vote,resolveNight,resolveVote,beginNextNight,
 checkWinner,finish,setTimer,clearTimer
};
EOF

# KEYBOARDS
cat > src/keyboards/gameKeyboard.js <<'EOF'
const {InlineKeyboard}=require('grammy');

function lobbyKeyboard(){
 return new InlineKeyboard()
 .text('🎮 Qo‘shilish','join_game')
 .text('🚪 Chiqish','leave_game');
}
function targetKeyboard(game,prefix){
 const kb=new InlineKeyboard();
 for(const p of Object.values(game.players)){
  if(p.alive)kb.text(p.name.slice(0,24),`${prefix}:${game.chatId}:${p.id}`).row();
 }
 return kb;
}
module.exports={lobbyKeyboard,targetKeyboard};
EOF

# BOT COMMANDS
cat > src/bot/commands.js <<'EOF'
const {InlineKeyboard}=require('grammy');
const E=require('../game/engine/gameManager');
const ROLES=require('../game/roles/roles');
const {lobbyKeyboard,targetKeyboard}=require('../keyboards/gameKeyboard');

const roleName=id=>ROLES.find(r=>r.id===id)?.name||id;

module.exports=function(bot){
 const timers=new Map();

 async function beginNight(chatId){
  const g=E.getGame(chatId);
  if(!g||g.status!=='night')return;
  const kbRole={
   don:['kill'],mafia:['kill'],commissioner:['observe','kill'],
   doctor:['heal'],healer:['heal'],guard:['protect'],
   hunter:['kill','observe'],poisoner:['poison']
  };
  for(const p of E.alive(g)){
   const modes=kbRole[p.role];
   if(!modes)continue;
   const kb=new InlineKeyboard();
   for(const mode of modes){
    kb.text(
     ({kill:'🔪 O‘ldirish',observe:'🔎 Tekshirish',heal:'🩺 Davolash',
       protect:'🛡 Himoya',poison:'☠️ Zaharlash'})[mode],
     `pick:${chatId}:${mode}`
    ).row();
   }
   try{
    await bot.api.sendMessage(p.id,`🌙 ${g.day}-tun. Harakatingizni tanlang.`,{reply_markup:kb});
   }catch{}
  }
  await bot.api.sendMessage(chatId,`🌙 ${g.day}-tun boshlandi. Rollar harakatini kuting.`);
  const timer=setTimeout(()=>endNight(chatId),90000);
  timers.set(String(chatId),timer);
 }

 async function endNight(chatId){
  const g=E.getGame(chatId);
  if(!g||g.status!=='night')return;
  clearTimeout(timers.get(String(chatId)));
  const result=E.resolveNight(chatId);
  if(!result)return;
  for(const ev of result.events){
   try{await bot.api.sendMessage(ev.privateTo,ev.text);}catch{}
  }
  await bot.api.sendMessage(chatId,
   result.dead.length
    ?`☀️ Tong otdi. Halok bo‘lganlar: ${result.dead.join(', ')}`
    :'☀️ Tong otdi. Bu tun hech kim halok bo‘lmadi.'
  );
  const kb=new InlineKeyboard().text('🗳 Ovoz berish','show_vote');
  await bot.api.sendMessage(chatId,'Kunduzgi muhokama boshlandi.',{reply_markup:kb});
  const timer=setTimeout(()=>endDay(chatId),90000);
  timers.set(String(chatId),timer);
 }

 async function endDay(chatId){
  const g=E.getGame(chatId);
  if(!g||g.status!=='day')return;
  clearTimeout(timers.get(String(chatId)));
  const result=E.resolveVote(chatId);
  if(!result)return;
  if(result.executed)await bot.api.sendMessage(chatId,`⚖️ Ovoz natijasi: ${result.executed} o‘yindan chiqarildi.`);
  else await bot.api.sendMessage(chatId,'⚖️ Ovoz teng bo‘ldi. Hech kim chiqarilmadi.');
  if(result.winner){
   E.finish(chatId);
   await bot.api.sendMessage(chatId,`🏆 G‘olib: ${result.winner}`);
   return;
  }
  E.beginNextNight(chatId);
  await beginNight(chatId);
 }

 bot.command('start',ctx=>ctx.reply(
  '🐦‍⬛ RAVEN MAFIA\n\n/mafia — o‘yin yaratish\n/join — qo‘shilish\n/players — ro‘yxat\n/startgame — boshlash\n/endgame — yakunlash'
 ));

 bot.command('help',ctx=>ctx.reply(
  '/mafia — yangi o‘yin\n/join — qo‘shilish\n/leave — chiqish\n/players — o‘yinchilar\n/startgame — boshlash\n/endgame — to‘xtatish'
 ));

 bot.command('mafia',async ctx=>{
  if(ctx.chat.type==='private')return ctx.reply('Guruhda ishlating.');
  if(!E.createGame(ctx.chat.id,ctx.from))return ctx.reply('Faol o‘yin mavjud.');
  await ctx.reply('🐦‍⬛ RAVEN MAFIA\n\nYangi o‘yin ochildi. Kamida 6 o‘yinchi kerak.',{reply_markup:lobbyKeyboard()});
 });

 bot.callbackQuery('join_game',async ctx=>{
  const r=E.joinGame(ctx.chat.id,ctx.from);
  await ctx.answerCallbackQuery({text:({no_game:'O‘yin topilmadi.',joined:'Siz allaqachon qo‘shilgansiz.',success:'O‘yinga qo‘shildingiz!'})[r]});
 });
 bot.callbackQuery('leave_game',async ctx=>{
  await ctx.answerCallbackQuery({text:E.leaveGame(ctx.chat.id,ctx.from.id)?'Chiqdingiz.':'Chiqib bo‘lmadi.'});
 });
 bot.command('join',async ctx=>{
  const r=E.joinGame(ctx.chat.id,ctx.from);
  await ctx.reply(({no_game:'O‘yin yo‘q.',joined:'Siz allaqachon qo‘shilgansiz.',success:'✅ Qo‘shildingiz!'})[r]);
 });
 bot.command('leave',ctx=>ctx.reply(E.leaveGame(ctx.chat.id,ctx.from.id)?'Chiqdingiz.':'Chiqib bo‘lmadi.'));
 bot.command('players',ctx=>{
  const g=E.getGame(ctx.chat.id);
  if(!g)return ctx.reply('O‘yin topilmadi.');
  ctx.reply('👥 O‘YINCHILAR\n\n'+Object.values(g.players).map((p,i)=>`${i+1}. ${p.name}${p.alive?'':' ☠️'}`).join('\n'));
 });

 bot.command('startgame',async ctx=>{
  const g=E.getGame(ctx.chat.id);
  if(!g)return ctx.reply('O‘yin yo‘q.');
  if(g.host!==ctx.from.id)return ctx.reply('Faqat tashkilotchi boshlaydi.');
  if(Object.keys(g.players).length<6)return ctx.reply('Kamida 6 o‘yinchi kerak.');
  if(!E.startGame(ctx.chat.id))return ctx.reply('O‘yinni boshlash imkonsiz.');
  let failed=[];
  for(const p of E.alive(g)){
   try{await bot.api.sendMessage(p.id,`🎭 Sizning rolingiz: ${roleName(p.role)}\nJamoa: ${p.role}`);}
   catch{failed.push(p.name);}
  }
  if(failed.length){
   E.finish(ctx.chat.id);
   return ctx.reply('Quyidagi o‘yinchilar botga /start yozishi kerak: '+failed.join(', ')+'. O‘yin bekor qilindi.');
  }
  await ctx.reply('🎭 Rollar shaxsiy xabarlarga yuborildi.');
  await beginNight(ctx.chat.id);
 });

 bot.callbackQuery(/^pick:(-?\d+):(kill|observe|heal|protect|poison)$/,async ctx=>{
  const chatId=Number(ctx.match[1]),mode=ctx.match[2],g=E.getGame(chatId);
  const p=g?.players[String(ctx.from.id)];
  if(!p||!p.alive||g.status!=='night')return ctx.answerCallbackQuery({text:'Harakat mavjud emas.'});
  if(p.role==='commissioner'&&!['kill','observe'].includes(mode))return ctx.answerCallbackQuery({text:'Noto‘g‘ri harakat.'});
  if(p.role==='commissioner'&&g.actions[p.id])return ctx.answerCallbackQuery({text:'Bu tunda tanlovingiz ishlatilgan.'});
  await ctx.answerCallbackQuery();
  await ctx.reply('🎯 Nishonni tanlang:',{reply_markup:targetKeyboard(g,`target_${mode}`)});
 });

 bot.callbackQuery(/^target_(kill|observe|heal|protect|poison):(-?\d+):(\d+)$/,async ctx=>{
  const mode=ctx.match[1],chatId=Number(ctx.match[2]),targetId=Number(ctx.match[3]);
  const g=E.getGame(chatId),p=g?.players[String(ctx.from.id)];
  if(!p||!p.alive)return ctx.answerCallbackQuery({text:'O‘yinchi topilmadi.'});
  const allowed={
   don:['kill'],mafia:['kill'],commissioner:['kill','observe'],
   doctor:['heal'],healer:['heal'],guard:['protect'],
   hunter:['kill','observe'],poisoner:['poison']
  };
  if(!allowed[p.role]?.includes(mode))return ctx.answerCallbackQuery({text:'Bu rol uchun ruxsat yo‘q.'});
  const r=E.action(chatId,p.id,targetId,mode);
  await ctx.answerCallbackQuery({text:({ok:'Harakat qabul qilindi.',phase:'Tun tugagan.',player:'Nishon topilmadi.',self:'O‘zingizni tanlay olmaysiz.',already:'Harakat yuborilgansiz.'})[r]||'Xatolik'});
  if(r==='ok'){
   const publicText={
    don:'🔪 Don o‘z o‘ljasini tanladi.',
    mafia:'🕴 Mafiya harakat qildi.',
    commissioner:'🕵️ Komissar harakatini tanladi.',
    doctor:'🩺 Doktor bemorini tanladi.',
    healer:'💊 Tabib harakat qildi.',
    guard:'🛡 Qorovul himoya tanladi.',
    hunter:'🏹 Ovchi harakat qildi.',
    poisoner:'☠️ Zaharlovchi harakat qildi.'
   };
   await bot.api.sendMessage(chatId,publicText[p.role]||'🌙 Tungi harakat bajarildi.');
  }
 });

 bot.callbackQuery('show_vote',async ctx=>{
  const g=E.getGame(ctx.chat.id);
  if(!g||g.status!=='day')return ctx.answerCallbackQuery({text:'Ovoz berish vaqti emas.'});
  await ctx.answerCallbackQuery();
  await ctx.reply('Kimni o‘yindan chiqarishni xohlaysiz?',{reply_markup:targetKeyboard(g,'vote')});
 });
 bot.callbackQuery(/^vote:(-?\d+):(\d+)$/,async ctx=>{
  const r=E.vote(Number(ctx.match[1]),ctx.from.id,Number(ctx.match[2]));
  await ctx.answerCallbackQuery({text:r==='ok'?'Ovoz qabul qilindi.':'Ovoz berib bo‘lmadi.'});
 });

 bot.command('endgame',async ctx=>{
  const g=E.getGame(ctx.chat.id);
  if(!g)return ctx.reply('O‘yin topilmadi.');
  if(g.host!==ctx.from.id)return ctx.reply('Faqat tashkilotchi yakunlaydi.');
  E.finish(ctx.chat.id);
  clearTimeout(timers.get(String(ctx.chat.id)));
  await ctx.reply('🏁 O‘yin tashkilotchi tomonidan yakunlandi.');
 });
};
EOF

# CONFIG AND ENTRY
cat > src/config/config.js <<'EOF'
require('dotenv').config();
module.exports={
 token:process.env.BOT_TOKEN,
 ownerId:Number(process.env.OWNER_ID||0),
 appName:'Raven Mafia Bot'
};
EOF

cat > src/index.js <<'EOF'
const {Bot}=require('grammy');
const config=require('./config/config');
const registerCommands=require('./bot/commands');

if(!config.token){
 console.error('BOT_TOKEN .env faylida topilmadi!');
 process.exit(1);
}
const bot=new Bot(config.token);
registerCommands(bot);
bot.catch(err=>console.error('RAVEN ERROR:',err.error?.message||err.message));
bot.start({
 onStart:info=>{
  console.log('🐦‍⬛ RAVEN MAFIA ONLINE');
  console.log('Bot: @'+info.username);
 }
});
EOF

cat > start.sh <<'EOF'
#!/data/data/com.termux/files/usr/bin/bash
cd ~/RavenMafiaBot
node src/index.js
EOF

chmod +x start.sh

echo
echo "RAVEN MAFIA FILES UPDATED"
echo "Token .env faylida saqlanadi."
echo "Ishga tushirish: npm start"
