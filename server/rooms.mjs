import Belka from '../web/engine.js';

const ROOM_LIFETIME = 7 * 24 * 60 * 60 * 1000;
const COLLECT_MS = 1400, DEAL_MS = 3500, BOT_MS = 650;
class RoomError extends Error {
  constructor(message, status=400) { super(message); this.status=status; }
}
function requireState(test, key='moveRejected', status=400) {
  if (!test) throw new RoomError(key, status);
}
const rotated=(items,seat)=>Array.from({length:4},(_,i)=>items[(i+seat)%4]);
function sanitizeName(value){return String(value||'').trim().slice(0,24)||'Player';}
function avatar(value){return typeof value==='string'&&value.length<=18000&&/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(value)?value:''}
function setDeadline(room, now) {
  const game=room.game;
  if(game?.phase==='play' && room.seats[game.turn]?.bot) room.due=now+BOT_MS;
  else if(game?.phase==='collect') room.due=now+COLLECT_MS;
  else if(game?.phase==='result') room.due=0;
  else room.due=0;
}
function progress(room, now) {
  if (!room.due || now < room.due) return false;
  const game=room.game;
  if (game.phase==='play' && room.seats[game.turn]?.bot) Belka.play(game,game.turn,Belka.pick(game,2));
  else if (game.phase==='collect') Belka.collect(game);
  
  setDeadline(room,now);
  return true;
}
function startWhenReady(room, now) {
  if(!room.seats.every(p=>p?.ready))return;
  room.game=null;
  room.dealing={round:1,dealer:0};
  room.matchId=crypto.randomUUID();
  room.due=0;
  for(const player of room.seats) player.ready=!!player.bot;
}
function publicGame(g,seat) {
  const rel=p=>(p-seat+4)%4;
  const teams=a=>seat%2?[a[1],a[0]]:[...a];
  return {
    hands:rotated(g.hands,seat).map((h,i)=>i?Array(h.length).fill(null):h),
    turn:rel(g.turn),round:g.round,trump:g.trump,force:g.force,phase:g.phase,
    marks:teams(g.marks),score:teams(g.score),tricks:teams(g.tricks),eyes:g.eyes?teams(g.eyes):null,
    chooser:g.chooser===null?null:(g.chooser+seat)%2, seatSuits:g.seatSuits?rotated(g.seatSuits,seat):null,
    trumpSeat:g.trumpSeat===null?null:rel(g.trumpSeat), trickNo:g.trickNo,seen:g.seen,
    trick:g.trick.map(v=>({...v,p:rel(v.p)})),
    events:g.events.map(v=>v.c?{...v,p:rel(v.p)}:{...v,w:rel(v.w)}),
    last:g.last?{...g.last,w:rel(g.last.w)}:null
  };
}
function view(room,key,revision){
  const seat=room.seats.findIndex(p=>p?.key===key);
  requireState(seat>=0,'seatExpired',403);
  return {revision,code:room.code,matchId:room.matchId,host:room.host===key,
    seats:rotated(room.seats,seat).map(p=>p?{name:p.name,avatar:p.avatar||'',ready:p.ready,bot:!!p.bot}:null),
    variant:room.variant,hints:room.hints,chat:room.chat,due:room.due,dealing:room.dealing||null,
    game:room.game?publicGame(room.game,seat):null
  };
}
function apply(room, key, input, now) {
  const {action}=input;
  if(action==='join'){
    if(room.seats.some(p=>p?.key===key))return false;
    const seat=room.seats.findIndex(p=>!p);
    requireState(!room.game&&!room.dealing&&seat>=0,'roomFull',409);
    if(!room.host)room.host=key;
    room.seats[seat]={key,name:sanitizeName(input.name),avatar:avatar(input.avatar),ready:false};
    return true;
  }
  const seat=room.seats.findIndex(p=>p?.key===key);
  requireState(seat>=0,'seatExpired',403);
  if(action==='state')return false;
  if(action==='ready'){
    requireState(!room.game&&!room.dealing);
    room.seats[seat].ready=input.ready===true;
    startWhenReady(room,now);
  } else if(action==='addBot'||action==='removeBot'){
    requireState(!room.game&&!room.dealing&&room.host===key,'hostOnly',403);
    const bots=room.seats.filter(p=>p?.bot).length;
    if(action==='addBot'){
      const empty=room.seats.lastIndexOf(null);
      requireState(bots<2&&empty>=0,'roomFull',409);
      room.seats[empty]={bot:true,name:bots?'Бот 2':'Бот',ready:true};
      startWhenReady(room,now);
    }else{
      const bot=room.seats.findIndex(p=>p?.bot);
      requireState(bot>=0);
      room.seats[bot]=null;
    }
  } else if(action==='configure'){
    requireState(!room.game&&room.host===key,'hostOnly',403);
    if(input.partner!==undefined){
      requireState([1,2,3].includes(input.partner));
      const other=(seat+input.partner)%4,across=(seat+2)%4;
      requireState(room.seats[other]);
      [room.seats[across],room.seats[other]]=[room.seats[other],room.seats[across]];
    }
    if(input.variant!==undefined){requireState(['base','force'].includes(input.variant));room.variant=input.variant;}
    if(input.hints!==undefined)room.hints=input.hints===true;
    for(const p of room.seats)if(p)p.ready=!!p.bot;
  } else if(action==='chat'){
    const message=String(input.text||'').trim().slice(0,300);
    requireState(message.length);
    room.chat.push({name:room.seats[seat].name,text:message});
    room.chat=room.chat.slice(-40);
  } else if(action==='leave'){
    requireState(!room.game&&!room.dealing,'activeSeat',409);
    room.seats[seat]=null;
    if(room.host===key){
      room.host=room.seats.find(p=>p&&!p.bot)?.key??null;
      if(!room.host)room.seats.fill(null);
    }
  } else {
    const game=room.game;
    requireState(room.matchId===input.matchId,'tableChanged',409);
    if(action==='play'){
      requireState(game&&input.round===game.round&&input.trickNo===game.trickNo&&Belka.play(game,seat,input.card),'tableChanged',409);
      setDeadline(room,now);
    } else if(action==='deal'){
      requireState(room.host===key,'hostOnly',403);
      const cut=Math.max(0,Math.min(31,Math.trunc(Number(input.cut)||0)));
      if(room.dealing){
        const {round,dealer}=room.dealing;
        room.game=Belka.deal({round,dealer,cut,barrel:input.barrel===true,force:room.variant==='force',marks:[0,0]});
      }else{
        requireState(game?.phase==='result','tableChanged',409);
        room.game=Belka.next(game,{cut,barrel:input.barrel===true});
      }
      room.dealing=null;
      setDeadline(room,now);
    } else if(action==='side'){
      requireState(Belka.setSide(game,seat%2,input.symbol),'tableChanged',409);
      setDeadline(room,now);
    } else if(action==='rematch'){
      requireState(game.phase==='end');
      room.seats[seat].ready=true;
      startWhenReady(room,now);
    } else throw new RoomError('moveRejected');
  }
  return true;
}
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
export function roomHandler(store,clock=Date.now){
 return async function handle(request){
  try{
   requireState(request.method==='POST','moveRejected',405);
   const origin=request.headers.get('Origin');
   requireState(!origin||origin===new URL(request.url).origin,'moveRejected',403);
   const raw=await request.text();requireState(raw.length<24000,'moveRejected',413);
   let input;try{input=JSON.parse(raw)}catch{throw new RoomError('moveRejected')}
   requireState(input&&typeof input==='object');
   const code=input.code,token=input.token;
   requireState(typeof code==='string'&&/^[A-Z0-9]{6}$/.test(code),'invalid');
   requireState(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token),'seatExpired',403);
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
   const key=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
   const now=clock();
   if(input.action!=='state')requireState(typeof input.id==='string'&&/^[\w-]{8,80}$/.test(input.id));
   if(input.action==='create'){
     await store.expire(now-ROOM_LIFETIME);
     const room={code,host:key,seats:[{key,name:sanitizeName(input.name),avatar:avatar(input.avatar),ready:false},null,null,null],game:null,matchId:null,variant:'base',hints:true,chat:[],due:0,dealing:null,receipts:[]};
     if(await store.create(code,room,now))return json(view(room,key,1));
   }
   for(let retry=0;retry<10;retry++){
     const row=await store.get(code);
     requireState(row&&row.touched>=now-ROOM_LIFETIME,'missing',404);
     const room=JSON.parse(row.content);
     if(input.action==='create'){requireState(room.host===key,'codeTaken',409);return json(view(room,key,row.version));}
     const seen=input.id&&room.receipts.some(r=>r[0]===key&&r[1]===input.id);
     const timed=progress(room,now);
     const changed=seen?false:apply(room,key,input,now);
     if(changed){room.receipts.push([key,input.id]);room.receipts=room.receipts.slice(-48);}
     let version=row.version;
     if(changed||timed){
       if(!await store.update(code,version,room,now))continue;
       version++;
     }
     if(input.action==='leave')return json({left:true});
     if(input.action==='state'&&input.revision===version)return json({unchanged:true,revision:version});
     return json(view(room,key,version));
   }
   throw new RoomError('busy',409);
  }catch(err){if(!(err instanceof RoomError))console.error('Room storage failed:',err.message);return json({error:err instanceof RoomError?err.message:'serverBusy'},err.status||503);}
 };
}
