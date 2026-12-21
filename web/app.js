'use strict';
const el=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key,fallback){try{return JSON.parse(localStorage.getItem('belka.preview.'+key))??fallback}catch{return fallback}}
function save(key,data){try{localStorage.setItem('belka.preview.'+key,JSON.stringify(data));return true}catch{return false}}
const defaults={lang:'ru',theme:'turquoise',size:1,hi:true,suggest:false,explain:true,sound:false,volume:40,brightness:'system',motion:true,speed:'standard',level:1,roomBg:'',tableBg:'',cardBg:'',avatar:''};
let prefs={...defaults,...read('prefs',{})},g=Belka.deal(),mode='training',room=null,activeRoom=null,soloId=randomHex(12),hist=read('results-v1',[]),dialogKey='',errorMsg='',statsTab='training',timer=null,toastTimer=null,nameDraft='',joinDraft='',note=null,pendingNext=false;
const langIndex=()=>({ru:0,kk:1,en:2}[prefs.lang]??0),t=k=>(phrases[k]||[k,k,k])[langIndex()],ic=k=>'<i class="icon">'+ico(k)+'</i>';
function tell(s){clearTimeout(toastTimer);el('toast').textContent=s;toastTimer=setTimeout(()=>el('toast').textContent='',3300)}
function prefsSave(){if(!save('prefs',prefs))tell(t('keepFail'))}
function applyStyle(){
 const dark=prefs.brightness==='dark'||prefs.brightness==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;
 document.documentElement.dataset.appearance=dark?'dark':'light';
 const themeButton=el('brightness');themeButton.textContent=dark?'☀':'☾';themeButton.title=t(dark?'light':'dark');themeButton.setAttribute('aria-label',themeButton.title);themeButton.setAttribute('aria-pressed',String(dark));
 document.querySelector('meta[name="theme-color"]').content=dark?'#192621':'#f5f1e7';
 document.documentElement.lang=prefs.lang;document.body.dataset.theme=prefs.theme;document.body.classList.toggle('no-motion',!prefs.motion);document.body.style.setProperty('--hand-factor',prefs.size);for(const [key,v] of [['roomBg','--room-image'],['tableBg','--table-image'],['cardBg','--cardback']])document.body.style.setProperty(v,prefs[key]?'url("'+prefs[key]+'")':'none');el('lang-name').textContent={ru:'RU',kk:'ҚАЗ',en:'EN'}[prefs.lang];document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));document.querySelectorAll('[data-label]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.label)));paintIcons()}
const side=['south','west','north','east'],seatTypes=['you','rival','partner','rival'],names=['trainingName','westName','northName','eastName'];
function roomSeatName(player){return player?.bot?t('roomBot'):player?.name||t('free')}
function who(p){if(mode==='room'&&activeRoom)return roomSeatName(activeRoom.seats[p]);return p===0?t('you'):t(names[p])}
function rank(c){return Belka.rank(c)}function suit(c){return Belka.suit(c)}function red(c){return /[♥♦]$/.test(c)}
const pipGrid={'7':[[1,1],[3,1],[1,4],[3,4],[1,7],[3,7],[2,2]],'8':[[1,1],[3,1],[1,4],[3,4],[1,7],[3,7],[2,2],[2,6]],'9':[[1,1],[3,1],[1,3],[3,3],[1,5],[3,5],[1,7],[3,7],[2,4]],'10':[[1,1],[3,1],[1,3],[3,3],[1,5],[3,5],[1,7],[3,7],[2,2],[2,6]]};
function card(c,attrs='',btn=false){const s=suit(c),r=rank(c),tag=btn?'button':'div',corner='<b>'+r+'</b><i>'+s+'</i>',face={J:'jack',Q:'queen',K:'king'}[r];let art=face?'<img draggable="false" class="face-art" src="art/'+face+'.webp" alt="">':r==='A'?'<span class="ace">'+s+'</span>':'<span class="pips">'+(pipGrid[r]||[]).map(([x,y])=>'<b style="grid-column:'+x+';grid-row:'+y+';transform:rotate('+(y>4?180:0)+'deg)">'+s+'</b>').join('')+'</span>';return '<'+tag+' class="card '+(red(c)?'red ':'')+attrs+' aria-label="'+r+' '+t('s'+Belka.suits.indexOf(s))+'"><span class="corner">'+corner+'</span>'+art+'<span class="corner flip">'+corner+'</span></'+tag+'>'}
function backs(n){return '<div class="backs" aria-hidden="true">'+Array.from({length:n},()=>'<i class="back"></i>').join('')+'</div>'}
function animal(p){const art=[
 '<path fill="#335b48" d="m20 68 4-28 24 15 24-15 4 28-28 22z"/><path fill="#d9b674" d="m28 54 20 12 20-12-10 19-10 8-10-8z"/>',
 '<path fill="#7b4831" d="m14 15 26 13 9-2 9 2 25-14-7 39-27 27-27-27z"/><path fill="#cf8349" d="m23 24 17 14 9-6 10 6 15-14-3 28-22 21-22-21z"/><path fill="#f5d8a1" d="m25 49 18 6 6 14 7-14 17-6-24 30z"/><path fill="#392e25" d="m43 68 12 0-6 7zM31 48l11 3-5 3zm35 0-11 3 5 3z"/>',
 '<path fill="#344a41" d="m21 17 19 14 12-5 22-10-5 25 4 15-10 15-15 8-19-10-9-17 5-11z"/><path fill="#acb4a0" d="m25 25 15 14-9 9zm43 0-14 14 9 9zM33 50l11-10 6 3 8-4 10 11-6 14-13 13-11-12z"/><path fill="#e8d7ac" d="m36 51 10 4 3 10 4-10 10-5-5 14-9 12-8-12z"/><path fill="#273b34" d="m43 66 13 0-7 7zM30 49l12 2-5 4zm37 0-12 2 5 4z"/>',
 '<path fill="#524942" d="m18 62 8-24 23-15 27 9-10 1 13 6-10 6-4 18-15 11-16 3 6-10-16 4 8-12z"/><path fill="#e8d3a3" d="m29 47 15-15 18-2 7 6-16 7-7 10-4 15-7 5 3-19-12 10z"/><path fill="#a46d3d" d="m57 39 14-3 11 8-10-1-5 8 0-7z"/><path fill="#292f2a" d="m43 41 19-6-5 7-5-2z"/>'][p];return '<svg viewBox="0 0 96 96" aria-hidden="true" style="width:100%;height:100%;background:'+['#e0ca9b','#debf89','#bdc8b3','#dac397'][p]+'">'+art+'</svg>'}
function avatar(p){const image=p===0?prefs.avatar:mode==='room'?room?.seats[p]?.avatar:null;return '<span class="portrait">'+(image?'<img alt="" src="'+esc(image)+'">':animal(p))+'</span>'}
function seat(p){return '<div class="seat '+side[p]+(g.turn===p&&g.phase==='play'?' acting':'')+'">'+avatar(p)+'<strong>'+esc(who(p))+'</strong><span class="role"><b>'+(g.seatSuits?.[p]||'•')+'</b>'+t(seatTypes[p])+' <span class="mini-count">'+ico('layers')+g.hands[p].length+'</span></span>'+backs(g.hands[p].length)+'</div>'}
function eyeRitual(){
 const specs=[['♣','♠'],['♥','♦']];
 return '<div class="eye-ritual" aria-label="'+t('eyes')+'">'+specs.map((pair,team)=>{
  const progress=Math.max(0,Math.min(12,g.marks?.[team]||0));
  return '<div class="eye-pair team-'+team+'"><small>'+t(team?'them':'us')+'</small><div class="eye-stack">'+pair.map((s,index)=>{
   const opened=Math.max(0,Math.min(6,progress-index*6));
   const symbols=Array.from({length:6},(_,i)=>'<span class="eye-symbol">'+(team?'♥':'♣')+'</span>').join('');
   return '<div class="eye-card '+(red(s)?'red':'black')+'" style="--opened:'+opened+'" aria-label="6'+s+'"><div class="eye-card-head">6<span>'+s+'</span></div><div class="eye-window"><div class="eye-underlay">'+symbols+'</div><div class="eye-cover" aria-hidden="true"><span>✥</span><span>✥</span><span>✥</span><span>✥</span><span>✥</span><span>✥</span></div></div><div class="eye-card-foot">6<span>'+s+'</span></div></div>'
  }).join('')+'</div><b>'+progress+'/12</b></div>'
 }).join('')+'</div>'
}
function markRow(team,count){const symbol=g.eyes?.[team],eye=symbol||'○';
 return '<div class="marksrow"><span>'+t(team?'them':'us')+'</span><span class="marks" aria-label="'+count+' / 12">'+Array.from({length:12},(_,i)=>'<b class="'+(i<count?'on '+(symbol==='♣'?'black-eye':'red-eye'):'')+'">'+(i<count?eye:'·')+'</b>').join('')+'</span><strong>'+count+'</strong></div>'}
function sideButtons(){return '<button class="secondary" data-act="side-black">'+t('black')+'</button><button class="secondary" data-act="side-red">'+t('redSide')+'</button>'}
function recordResult(category,id){
 if(hist.some(h=>h.id===id))return;
 hist.unshift({id,mode:category,date:Date.now(),marks:[...g.marks],outcome:g.marks[0]===g.marks[1]?'tie':g.marks[0]>g.marks[1]?'won':'lost'});
 save('results-v1',hist)
}
function checkpoint(){if(mode==='training')save('training-v1',{id:soloId,game:g})}
function resultPanel(){
 if(mode==='tutorial')return '';
 if(g.phase==='lobby')return '<div class="resultbox"><h3>'+t('waiting')+'</h3><p>'+room.seats.filter(Boolean).length+' / 4</p>'+button('returnRoom','lobby',true)+'</div>';
 const end=g.phase==='end',choosing=g.phase==='sides',opening=g.round===1;
 if(!end&&!choosing&&g.phase!=='result')return '';
 const a=end?g.marks:g.score;
 const heading=end&&g.endReason==='golak'?t('golakWin'):choosing?t(g.chooser===0?'sidePrompt':'sideWait'):opening?t('sideWon'):t(a[0]===a[1]?'tie':a[0]>a[1]?'won':'lost');
 let action='<small>'+t('next')+'</small>';
 if(choosing)action=g.chooser===0?'<div class="row">'+sideButtons()+'</div>':'';
 if(end)action=mode==='room'&&room.seats[0].ready?t('waitingRematch')+' '+room.seats.filter(p=>p.ready).length+'/4':button('rematch','rematch',true);
 return '<div class="resultbox"><div class="eyebrow">'+t(end?'finish':opening?'opening':'result')+'</div><h3>'+heading+'</h3><p>'+t('points')+' '+g.score.join(' : ')+' · '+t('eyes')+' '+g.marks.join(' : ')+'</p>'+action+'</div>'
}
function allowedHints(){return mode!=='room'||activeRoom?.hints}
let renderedRound='';
function render(){
 const stamp=mode+':'+(mode==='room'?room?.matchId:mode==='tutorial'?lessonIndex:soloId)+':'+g.round;
 const dealt=renderedRound!==stamp;renderedRound=stamp;el('hand').classList.toggle('dealt',dealt);el('table').classList.toggle('collecting',g.phase==='collect');

 const cards=g.hands[0],myTurn=g.phase==='play'&&g.turn===0,legal=myTurn?Belka.legal(g,0):[],hints=allowedHints(),act=g.phase==='lobby'?t('waiting'):g.phase==='collect'?t('wonTrick')+' · '+who(g.turn):myTurn?t('yourTurn'):g.phase==='play'?t('turn')+' · '+who(g.turn):t(g.phase==='end'?'finish':'result');
 el('mode').textContent=(mode==='room'?t('online')+' '+(room?.code||''):t(mode));el('scorecard').innerHTML='<div class="hud-label">'+t('scoreMarks')+'</div>'+markRow(0,g.marks[0])+markRow(1,g.marks[1]);el('eyes-ritual').innerHTML=eyeRitual();el('trump').innerHTML='<span class="suitcoin '+(red(g.trump)?'red':'')+'">'+g.trump+'</span><div><small>'+t('trump')+'</small><strong>'+t('s'+Belka.suits.indexOf(g.trump))+'</strong></div>';
 el('seats').innerHTML=[2,1,3].map(seat).join('');el('trick').innerHTML=g.trick.map(({p,c},i)=>'<div class="played p'+p+(i===g.trick.length-1?' latest':'')+'">'+card(c,'"')+'<small>'+esc(who(p))+'</small></div>').join('')||'<span class="emptytrick">'+(g.phase==='play'?(g.turn===0?t('yourTurn'):t('turn')+' · '+esc(who(g.turn))):'')+'</span>';el('turn').innerHTML=(prefs.avatar?'<img alt="" src="'+prefs.avatar+'" style="height:19px;width:19px;object-fit:cover;border-radius:50%">':'')+esc(act)+(myTurn&&prefs.suggest&&hints?' · '+t('recommend')+' '+Belka.pick(g,3):'');
 el('hand').innerHTML=cards.map((c,i)=>{const a=(i-(cards.length-1)/2)*1.5,valid=legal.includes(c);return card(c,'handcard '+(myTurn&&hints&&prefs.hi?(valid?'legal':'blocked'):'')+'" data-card="'+c+'" aria-disabled="'+!valid+'" style="--angle:'+a+'deg;--lift:'+Math.round(Math.abs(a)*.6)+'px"',true)}).join('');
 el('dealNo').textContent=t('deal')+' '+g.round+'/12';el('boardscore').innerHTML='<div class="scores">'+[0,1].map(i=>'<div class="scorebox"><small><span class="'+(i?'themcolor':'uscolor')+'">'+(g.eyes?.[i]||'•')+'</span> '+t(i?'theirs':'ours')+'</small><strong>'+g.score[i]+'</strong></div>').join('')+'</div><div class="scorefoot"><span>'+t('dealUnits')+'</span><span>'+t('trick')+' '+g.trickNo+' '+t('outof')+' 8</span></div>';
 el('round-info').textContent=g.round===1?(g.eyes?t('ourside')+' · '+t(g.eyes[0]==='♣'?'black':'redSide'):t('openingNote')):t('yourSuit')+' '+g.seatSuits[0]+' · '+t('holdsJack')+' '+who(g.trumpSeat);
 if(mode==='tutorial'&&lessonHint&&!lessonPassed){const target=el('hand').querySelector('[data-card="'+LESSONS[lessonIndex].answer+'"]');target?.classList.add('lesson-target')}
 const list=[{start:true},...g.events].slice(-4).reverse();el('events').innerHTML=list.map(e=>{let icon,title,sub,redIcon=false;if(e.start){icon=ico('cards');title=t('started');sub=t('deal')+' '+g.round}else if(e.c){icon=suit(e.c);redIcon=red(e.c);title=who(e.p)+' · '+e.c;sub=t('lastPlay')}else{icon=ico('flag');title=who(e.w)+' +'+e.points;sub=t('wonTrick')}return '<div class="logrow"><span class="logicon '+(redIcon?'red':'')+'">'+icon+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></span></div>'}).join('');
 el('chatbtn').hidden=mode!=='room';el('result').innerHTML=resultPanel();coach();checkpoint();
}
function beep(win=false){if(!prefs.sound)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const ctx=beep.ctx??(beep.ctx=new A);ctx.resume().catch(()=>{});const o=ctx.createOscillator(),v=ctx.createGain();o.frequency.value=win?480:345;v.gain.setValueAtTime(.07*prefs.volume/100,ctx.currentTime);v.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.09);o.connect(v);v.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.1)}catch{}}
function schedule(){
 clearTimeout(timer);if(mode!=='training'||el('dialog').open)return;
 const ms={slow:1250,standard:730,fast:240}[prefs.speed];
 let fn,delay=ms;
 if(g.phase==='play'&&g.turn!==0){fn=()=>{Belka.play(g,g.turn,Belka.pick(g,+prefs.level));beep()}}
 else if(g.phase==='collect'){delay=ms+550;fn=()=>{Belka.collect(g);if(g.phase==='end')recordResult('training',soloId);beep(true)}}
 else if(g.phase==='sides'&&g.chooser===1){fn=()=>Belka.setSide(g,1,Math.random()<.5?'♣':'♥')}
 else if(g.phase==='result'){delay=3500;fn=()=>{pendingNext=true;openDialog('shuffle')}}
 if(fn)timer=setTimeout(()=>{fn();render();schedule()},delay)
}
function startGame(m,force=false,dealOptions={}){stopRoomPolling();setRoomUrl('');mode=m;activeRoom=room=null;soloId=randomHex(12);pendingNext=false;g=Belka.deal({force,cut:dealOptions.cut||0,barrel:!!dealOptions.barrel,dealer:0});closeDialog();render();schedule()}
function startDeal(cut=0,barrel=false){if(pendingNext){g=Belka.next(g,{cut,barrel});pendingNext=false;closeDialog();render();schedule()}else startGame('training',prefs.soloVariant==='force',{cut,barrel})}
function playCard(c){if(mode==='tutorial'){lessonCard(c);return}if(g.phase!=='play'||g.turn!==0){tell(t('wait'));return}
 if(!Belka.legal(g).includes(c)){tell(t(prefs.explain&&allowedHints()?'illegal':'noCard'));return}
 if(mode==='room'){roomAction('play',{card:c,round:g.round,trickNo:g.trickNo});return}
 const advice=prefs.explain&&allowedHints()&&g.trick.length===3&&Belka.winner(g).p===2&&Belka.beats(c,Belka.winner(g).c,g)&&Belka.legal(g).some(x=>!Belka.beats(x,Belka.winner(g).c,g)&&Belka.value(x)>=Belka.value(c));
 Belka.play(g,0,c);beep();render();schedule();if(advice)tell(t('better'))
}
function button(key,action,primary=false,icon=''){return '<button class="'+(primary?'primary':'secondary')+'" data-act="'+action+'">'+(icon?ic(icon):'')+t(key)+'</button>'}
function choice(key,sub,action,icon){return '<button class="choice" data-act="'+action+'"><i>'+ico(icon)+'</i><span><strong>'+t(key)+'</strong><small>'+t(sub)+'</small></span></button>'}
function toggle(key,value=prefs[key],attr='pref'){return '<label class="field">'+t(key)+'<input type="checkbox" data-'+attr+'="'+key+'" '+(value?'checked':'')+'></label>'}
function selectField(key,opts,val,attr='pref'){return '<label class="field">'+t(key)+'<select data-'+attr+'="'+key+'">'+opts.map(([v,k])=>'<option value="'+v+'" '+(String(v)===String(val)?'selected':'')+'>'+t(k)+'</option>').join('')+'</select></label>'}
const speedOpt=['slow','standard','fast'].map(s=>[s,s]),levels=['easy','normal','hard','expert'].map((s,i)=>[i,s]);
function guide(key){return '<details><summary>'+t(key)+'</summary><p>'+t({deck:'deckText',order:'rankText',follow:'followText',scoring:'scoreText',example:'exampleText'}[key])+'</p></details>'}
function openDialog(key,reset=true){clearTimeout(timer);if(reset)errorMsg='';dialogKey=key;const dlg=el('dialog');let title=key,body='',back='';
 if(key==='new'){title='menu';body=choice('training','trainingSub','training','bot')+choice('tutorial','tutorialSub','learn','book')+choice('friends','friendsSub','friends','players')+'<div class="row divider">'+button('analysis','analysis',false,'chart')+button('rules','rules')+button('stats','stats')+button('appearance','appearance')+button('settings','settings')+button('lang','language')+'</div>'}
 if(key==='training'){back='new';body=selectField('variant',[['base','beta'],['force','force']],prefs.soloVariant||'base')+selectField('level',levels,prefs.level)+selectField('speed',speedOpt,prefs.speed)+toggle('hi')+'<p>'+t('current')+'</p>'+button('start','start',true,'cards')}
 if(key==='shuffle'){title='Перетасовка';body='<div class="shuffle-stage" aria-label="Перетасовка карт">'+Array.from({length:9},(_,i)=>'<i class="shuffle-card" style="--x:'+((i-4)*22)+'px;--x2:'+((4-i)*23)+'px;--r:'+((i-4)*8)+'deg;--r2:'+((4-i)*11)+'deg">✥</i>').join('')+'</div><p>Перемешиваем колоду перед раздачей.</p>'+button('continueShuffle','continue-shuffle',true,'cards')}
 if(key==='deal'){title='Способ раздачи';body='<p>Колода перемешана. Выберите, как раздать карты.</p><label class="field">Снять карт сверху<select id="cut-count">'+Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'" '+(i===4?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select></label><p class="note">Снятые карты переходят вниз колоды. Затем каждому игроку раздаётся по две карты за круг, пока у всех не будет по восемь.</p><button class="primary" data-act="cut-deal">Снять и раздать</button><button class="secondary" data-act="barrel-deal">Дать бочку · сразу по 8 карт</button>'}
 if(key==='friends'){
  if(connection&&room){return openDialog('lobby')}
  back='new';body='<p class="note">'+t('inviteHelp')+'</p><label class="stack">'+t('name')+'<input id="name" maxlength="24" placeholder="'+t('changename')+'" value="'+esc(nameDraft)+'"></label>';
  if(joinDraft)body+=joinField()+button('join','join',true);
  body+=button('create','create',!joinDraft,'plus');
  if(!joinDraft)body+=joinField()+button('join','join');
  if(restoreRoom(read('last-seat','')))body+=button('resumeSeat','resume');
 }
 if(key==='lobby'&&room){title='online';body='<div class="row"><b class="lobby-code">'+esc(room.code)+'</b>'+button('copy','copy',false,'copy')+'</div><p class="note">'+t(room.game?'tipsRule':'inviteHelp')+'</p><h3>'+t('atTable')+' · '+room.seats.filter(Boolean).length+'/4</h3>'+room.seats.map((s,p)=>'<div class="lobby-seat"><span>'+esc(roomSeatName(s))+' · '+t(seatTypes[p])+'</span><small>'+t(s?(room.game?'atTable':s.ready?'ready':'pending'):'free')+'</small></div>').join('');
  if(!room.game&&room.host){
   if(room.seats.some(p=>p?.bot))body+=button('removeBot','removeBot');
   if(room.seats.filter(p=>p?.bot).length<2&&room.seats.includes(null))body+=button('addBot','addBot',false,'bot');
   const occupied=[2,1,3].filter(i=>room.seats[i]);if(occupied.length)body+='<label class="field">'+t('choosePartner')+'<select data-room="partner">'+(!room.seats[2]?'<option value="">'+t('free')+'</option>':'')+occupied.map(p=>'<option value="'+p+'">'+esc(roomSeatName(room.seats[p]))+'</option>').join('')+'</select></label>';
   body+=selectField('variant',[['base','beta'],['force','force']],room.variant,'room')+toggle('allowHints',room.hints,'room')
  }else if(!room.game)body+='<p>'+t('variant')+' · '+t(room.variant==='force'?'force':'beta')+'</p>';
  body+='<div class="row">'+(room.game?button('continue','close',true):button(room.seats[0].ready?'unready':'readyBtn','ready',true,'check'))+button('chat','chat',false,'chat')+(!room.game?button('leave','leave'):'')+'</div>'
 }
 if(key==='chat'&&room){back=room.game?'':'lobby';body='<div class="chatlog">'+chatLog()+'</div><form id="chat-form" class="stack"><label for="message">'+t('msg')+'</label><input id="message" maxlength="300" autocomplete="off" required><button class="primary">'+t('send')+'</button></form>'}
 if(key==='hints'){body=allowedHints()?toggle('hi')+toggle('suggest')+toggle('explain'):'<p class="note">'+t('block')+'</p>'}
 if(key==='settings'){body=selectField('themeMode',[['system','lightSystem'],['light','light'],['dark','dark']],prefs.brightness)+toggle('sound')+'<label class="field">'+t('volume')+'<input type="range" data-pref="volume" value="'+prefs.volume+'" min="0" max="100"></label>'+toggle('motion')+selectField('speed',speedOpt,prefs.speed)+'<div class="row divider">'+button('hints','hints')+button('appearance','appearance')+button('lang','language')+button('rules','rules')+button('stats','stats')+'</div>'}
 if(key==='language'){title='lang';body='<div class="row option-tabs">'+[['ru','Русский'],['kk','Қазақша'],['en','English']].map(([v,n])=>'<button class="secondary '+(v===prefs.lang?'picked':'')+'" data-lang="'+v+'">'+n+'</button>').join('')+'</div>'}
 if(key==='appearance'){const colors=['#21675c','#813d4b','#55754c','#37516b'];body='<div class="sample">'+avatar(0)+backs(4)+'</div><div class="themes">'+['turquoise','velvet','pasture','night'].map((k,i)=>'<button class="'+(prefs.theme===k?'selected':'')+'" data-theme="'+k+'"><b style="background:'+colors[i]+'"></b>'+t(k)+'</button>').join('')+'</div><label class="field">'+t('size')+'<input type="range" min="0.85" max="1.08" step=".01" value="'+prefs.size+'" data-pref="size"></label>'+['roomBg','tableBg','cardBg','avatar'].map(k=>'<label class="field">'+t(k)+'<input type="file" accept="image/*" data-file="'+k+'"></label>').join('')+button('reset','reset')}
 if(key==='rules'){body='<p class="note">'+t('rulesNote')+'</p><p>'+t('suitRule')+'</p>'+['deck','order','follow','scoring','example'].map(guide).join('')+'<details><summary>'+t('variant')+'</summary><p>'+t('forceText')+'</p></details>'+button('memo','memo',false,'book')}
 if(key==='memo'){body='<p>'+t('followText')+'</p><h3>'+t('order')+'</h3><p>J♣ › J♠ › J♥ › J♦</p><table><tr><th>'+t('rank')+'</th><th>'+t('points')+'</th></tr>'+[['A',11],['10',10],['K',4],['Q',3],['J',2],['7, 8, 9',0]].map(([r,n])=>'<tr><td>'+r+'</td><td>'+n+'</td></tr>').join('')+'</table>'+button('fullHelp','rules')}
 if(key==='analysis'){title='analysis';body='<p class="note">'+t('analysisNote')+'</p><label class="field">'+t('sampleCount')+'<input id="analysis-count" type="number" min="10" max="100000" step="10" value="1000"></label>'+selectField('analysis-level',levels,2,'analysis')+'<button class="primary" data-act="analyze">'+t('runAnalysis')+'</button><div id="analysis-results" class="stat-grid"></div>'}
 if(key==='stats'){let a=hist.filter(h=>h.mode===statsTab),wins=a.filter(h=>h.outcome==='won').length,losses=a.filter(h=>h.outcome==='lost').length;body='<div class="row option-tabs">'+['training','net'].map(k=>'<button class="secondary '+(statsTab===k?'picked':'')+'" data-stat="'+k+'">'+t(k)+'</button>').join('')+'</div><div class="stat-grid">'+[['games',a.length],['wins',wins],['losses',losses],['draws',a.length-wins-losses]].map(([k,n])=>'<div><b>'+n+'</b><small>'+t(k)+'</small></div>').join('')+'</div><p>'+t('percent')+' · '+(a.length?Math.round(wins*100/a.length):0)+'%</p>'+(a.length?a.slice(0,12).map(h=>'<div class="lobby-seat">'+t(h.outcome)+' · '+h.marks.join(' : ')+'<small>'+new Date(h.date).toLocaleDateString(prefs.lang)+'</small></div>').join(''):'<p>'+t('none')+'</p>')+(statsTab==='net'?'<p class="note">'+t('netNote')+'</p>':'')}
 if(key==='score'){title='scoreMarks';body='<p>'+t('scoreHelp')+'</p><p>'+t('scoreText')+'</p>'+button('review','samplewin')}
 if(key==='samplewin'){title='exampleResult';back='score';body='<div class="sample-score"><strong>'+t('exampleWin')+' · 72 : 48</strong>'+markRow(0,1)+markRow(1,0)+'</div><p>'+t('scoreHelp')+'</p>'+button('continue','close',true)}
 el('dialog-content').innerHTML='<div class="dialog-head">'+(back?'<button class="xbtn" aria-label="'+t('back')+'" data-act="'+back+'">'+ico('arrow')+'</button>':'')+'<h2 id="dialog-title">'+t(title)+'</h2><button class="xbtn" style="margin-left:auto" data-act="close" aria-label="'+t('close')+'">'+ico('close')+'</button></div><div class="dialog-body">'+body+(errorMsg?'<p class="error" role="alert">'+esc(errorMsg)+'</p>':'')+'</div>';if(!dlg.open)dlg.showModal();
 if(key==='shuffle'){
  const nextButton=dlg.querySelector('[data-act="continue-shuffle"]'),cards=[...dlg.querySelectorAll('.shuffle-card')];
  if(mode==='room'&&!room?.host){if(nextButton)nextButton.hidden=true;const p=dlg.querySelector('.dialog-body p');if(p)p.textContent='Ожидаем, пока ведущий выберет способ раздачи.';}
  if(nextButton&&prefs.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   nextButton.disabled=true;let remaining=cards.length;
   cards.forEach(node=>node.addEventListener('animationend',()=>{if(--remaining===0)nextButton.disabled=false},{once:true}));
  }
 }
}
function closeDialog(){if(el('dialog').open)el('dialog').close();dialogKey='';schedule()}
function joinField(){return '<label class="stack divider">'+t('code')+'<input maxlength="6" id="joincode" autocomplete="off" autocapitalize="characters" placeholder="A7C42F" value="'+esc(joinDraft)+'"></label>'}
async function copyRoom(){const u=new URL(location.href);u.searchParams.set('room',room.code);u.hash='';try{await navigator.clipboard.writeText(u.href);openDialog('lobby');el('dialog-content').insertAdjacentHTML('beforeend','<p role="status">'+t('copied')+'</p>')}catch{el('dialog-content').insertAdjacentHTML('beforeend','<label class="stack">'+t('noInvite')+'<input readonly id="copyinput" value="'+esc(u.href)+'"></label>');el('copyinput').select()}}
const modalKeys=['new','training','friends','rules','stats','settings','appearance','language','memo','hints','lobby','chat','score','samplewin','analysis'];
function act(a){if(modalKeys.includes(a)){openDialog(a);return}switch(a){
 case 'home':case 'close':closeDialog();break;
 case 'start':pendingNext=false;openDialog('shuffle');break;
 case 'continue-shuffle':openDialog('deal');break;
 case 'cut-deal':if(mode==='room')roomAction('deal',{cut:+(el('cut-count')?.value||1)});else startDeal(+(el('cut-count')?.value||1));break;
 case 'barrel-deal':if(mode==='room')roomAction('deal',{cut:0,barrel:true});else startDeal(0,true);break;
 case 'rematch':if(mode==='room')roomAction('rematch');else startGame('training',g.force);break;
 case 'learn':setRoomUrl('');lessonStart();break;
 case 'lesson-next':if(lessonIndex===LESSONS.length-1){lessonFinished=true;render()}else lessonStart(lessonIndex+1);break;
 case 'lesson-hint':lessonHint=true;render();break;
 case 'side-red':case 'side-black':{const symbol=a==='side-black'?'♣':'♥';if(mode==='tutorial')lessonSide(symbol);else if(mode==='room')roomAction('side',{symbol});else if(Belka.setSide(g,0,symbol)){render();schedule()}break}
 case 'brightness':prefs.brightness=document.documentElement.dataset.appearance==='dark'?'light':'dark';prefsSave();applyStyle();break;
 case 'create':enterRoom('create');break;case 'join':enterRoom('join',joinDraft.trim().toUpperCase());break;case 'resume':enterRoom('resume',read('last-seat',''));break;
 case 'addBot':case 'removeBot':roomAction(a);break;
 case 'analyze':if(window.runBelkaAnalysis)window.runBelkaAnalysis();break;
 case 'ready':roomAction('ready',{ready:!room.seats[0].ready});break;case 'leave':roomAction('leave');break;case 'copy':copyRoom();break;
 case 'reset':['theme','size','roomBg','tableBg','cardBg','avatar'].forEach(k=>prefs[k]=defaults[k]);prefsSave();applyStyle();render();openDialog('appearance');break;
 }}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.card){playCard(b.dataset.card);return}if(b.dataset.lang){prefs.lang=b.dataset.lang;prefsSave();applyStyle();render();openDialog('language');return}if(b.dataset.theme){prefs.theme=b.dataset.theme;prefsSave();applyStyle();render();openDialog('appearance');return}if(b.dataset.stat){statsTab=b.dataset.stat;openDialog('stats');return}if(b.id==='chatbtn'&&activeRoom)room=activeRoom;if(b.dataset.act==='rematch'&&activeRoom)room=activeRoom;if(b.dataset.act)act(b.dataset.act)});
el('scorecard').setAttribute('role','button');el('scorecard').tabIndex=0;el('scorecard').addEventListener('click',()=>openDialog('score'));el('scorecard').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDialog('score')}});
el('dialog').addEventListener('close',()=>{dialogKey='';schedule()});el('dialog').addEventListener('click',e=>{if(e.target===el('dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog()}});
document.addEventListener('input',e=>{if(e.target.id==='name')nameDraft=e.target.value;if(e.target.id==='joincode')joinDraft=e.target.value;if(e.target.dataset.pref==='size'){prefs.size=+e.target.value;document.body.style.setProperty('--hand-factor',prefs.size)}});
document.addEventListener('change',async e=>{const n=e.target,k=n.dataset.pref;if(k){prefs[k==='themeMode'?'brightness':k==='variant'?'soloVariant':k]=n.type==='checkbox'?n.checked:['size','volume','level'].includes(k)?+n.value:n.value;prefsSave();applyStyle();render();return}
 if(n.dataset.room&&room){const prop=n.dataset.room;if(prop==='partner'&&!n.value)return;roomAction('configure',prop==='partner'?{partner:+n.value}:prop==='variant'?{variant:n.value}:{hints:n.checked});return}
 if(n.dataset.file&&n.files[0]){let url=URL.createObjectURL(n.files[0]);try{const img=new Image();img.src=url;await img.decode();const max=n.dataset.file==='avatar'?72:900,ratio=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));c.getContext('2d').drawImage(img,0,0,c.width,c.height);prefs[n.dataset.file]=c.toDataURL('image/webp',.74);prefsSave();applyStyle();render();openDialog('appearance')}catch{errorMsg=t('imageErr');openDialog('appearance',false)}finally{URL.revokeObjectURL(url)}}});
document.addEventListener('submit',async e=>{if(e.target.id!=='chat-form')return;e.preventDefault();const n=el('message');const text=n.value.trim();if(!text)return;if(await roomAction('chat',{text})&&el('message')===n&&n.value.trim()===text){n.value='';n.focus()}});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(prefs.brightness==='system')applyStyle()});
const previous=read('training-v1',null);
if(previous?.game?.hands?.length===4&&previous.game.round>=1&&previous.game.round<=12){g=previous.game;soloId=previous.id}

applyStyle();render();const invited=new URL(location.href).searchParams.get('room')?.toUpperCase();
if(invited&&/^[A-Z0-9]{6}$/.test(invited)){joinDraft=invited;if(restoreRoom(invited))enterRoom('resume',invited);else openDialog('friends')}else schedule();
