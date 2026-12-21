'use strict';
const Belka=(()=>{
 const suits=['♣','♠','♥','♦'], ranks=['7','8','9','Q','K','10','A','J'];
 const value=c=>({A:11,'10':10,K:4,Q:3,J:2}[c.slice(0,-1)]||0);
 const suit=c=>c.slice(-1), rank=c=>c.slice(0,-1);
 const kind=(c,g)=>rank(c)==='J'||suit(c)===g.trump?'T':suit(c);
 const power=c=>rank(c)==='J'?20-suits.indexOf(suit(c)):ranks.indexOf(rank(c));
 function beats(a,b,g){return kind(a,g)===kind(b,g)?power(a)>power(b):kind(a,g)==='T'}
 function legal(g,p=g.turn){const hand=g.hands[p],lead=g.trick[0];if(!lead)return [...hand];const follow=hand.filter(c=>kind(c,g)===kind(lead.c,g));if(follow.length)return follow;const cut=hand.filter(c=>kind(c,g)==='T');return g.force&&cut.length?cut:[...hand]}
 function winner(g){return g.trick.reduce((a,b)=>beats(b.c,a.c,g)?b:a)}
 function shuffle(cards){for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]]}return cards}
 function sorted(a){return a.sort((x,y)=>suits.indexOf(suit(x))-suits.indexOf(suit(y))||power(y)-power(x))}
 function deal({round=1,marks=[0,0],sample=false,force=false,eyes=null,seatSuits=null,cut=0,barrel=false,dealer=(round-1)%4}={}){
  let deck=shuffle(suits.flatMap(s=>ranks.map(r=>r+s))), hands=[[],[],[],[]];
  if(sample){hands=[['J♣','9♣','K♠','7♠','A♥','10♥','Q♦','8♦'],[],['Q♥'],['7♥']];deck=deck.filter(c=>!hands.flat().includes(c));for(let p=0;p<4;p++){while(hands[p].length<8)hands[p].push(deck.pop())}}
  else {
   const amount=Math.max(0,Math.min(31,Math.trunc(Number(cut)||0)));
   if(barrel){for(let offset=1;offset<=4;offset++){const player=(dealer+offset)%4;hands[player]=deck.slice((offset-1)*8,offset*8)}}
   else{
    if(amount)deck=deck.slice(amount).concat(deck.slice(0,amount));
    let cursor=0;
    for(let packet=0;packet<4;packet++)for(let offset=1;offset<=4;offset++){
     const player=(dealer+offset)%4;
     hands[player].push(...deck.slice(cursor,cursor+2));cursor+=2;
    }
   }
  }
  const jackSeat=hands.findIndex(h=>h.includes('J♣'));
  const assigned=seatSuits;
  const g={hands:hands.map(sorted),round,dealer,cut:Math.max(0,Math.min(31,Math.trunc(Number(cut)||0))),marks:[...marks],force,eyes,seatSuits:assigned,chooser:null,trump:round===1?'♣':assigned[jackSeat],trumpSeat:round===1?null:jackSeat,turn:sample?2:(dealer+1)%4,trick:[],score:[0,0],tricks:[0,0],phase:'play',trickNo:1,events:[],seen:[],last:null};
  if(sample){play(g,2,'Q♥');play(g,3,'7♥')}return g
 }
 function play(g,p,c){if(g.phase!=='play'||g.turn!==p||!legal(g,p).includes(c))return false;
  g.hands[p].splice(g.hands[p].indexOf(c),1);g.trick.push({p,c});g.events.push({p,c});g.seen.push(c);g.turn=(p+1)%4;
  if(g.trick.length===4){const w=winner(g).p,points=g.trick.reduce((n,x)=>n+value(x.c),0);g.score[w%2]+=points;g.tricks[w%2]++;g.turn=w;g.last={w,points};g.events.push({w,points});g.phase='collect'}return true
 }
 function collect(g){
  if(g.phase!=='collect')return;
  g.trick=[];
  if(g.hands.some(h=>h.length)){g.trickNo++;g.phase='play';return}
  const winnerTeam=g.score[0]===g.score[1]?null:Number(g.score[1]>g.score[0]);
  if(winnerTeam!==null)g.marks[winnerTeam]++;
  if(winnerTeam!==null&&g.score[winnerTeam]===120){g.endReason='golak';g.phase='end';return}
  if(g.round===1){
   g.chooser=winnerTeam??g.last.w%2;
   g.phase='sides';
   return;
  }
  g.phase=g.round===12?'end':'result';
 }
 function setSide(g,team,symbol){
  if(g.phase!=='sides'||team!==g.chooser||!['♥','♣'].includes(symbol))return false;
  g.eyes=['',''];g.eyes[team]=symbol;g.eyes[1-team]=symbol==='♥'?'♣':'♥';
  g.seatSuits=[0,1,2,3].map(p=>g.eyes[p%2]==='♣'?(p<2?'♣':'♠'):(p<2?'♥':'♦'));
  g.phase='result';return true
 }
 function next(g,{cut=0,barrel=false}={}){
  if(g.phase!=='result'||g.round>=12)throw Error('Invalid deal transition');
  return deal({round:g.round+1,dealer:(g.dealer+1)%4,cut,barrel,marks:g.marks,force:g.force,eyes:g.eyes,seatSuits:g.seatSuits})
 }
 function unseen(g,p){
  return suits.flatMap(s=>ranks.map(r=>r+s)).filter(c=>!g.seen.includes(c)&&!g.hands[p].includes(c))
 }
 function expertPick(g,choices,cheap){
  const player=g.turn,unknown=unseen(g,player),voids=[new Set(),new Set(),new Set(),new Set()];
  let lead=null;
  for(const turn of g.events){
   if(!turn.c){lead=null;continue}
   const shape=kind(turn.c,g);if(lead===null)lead=shape;else if(shape!==lead)voids[turn.p].add(lead);
  }
  const scores=new Map(choices.map(c=>[c,0]));let trials=0;
  for(let trial=0;trial<42&&trials<14;trial++){
   const possible=[[],[],[],[]];
   const deck=shuffle([...unknown]);
   const candidates=c=>[0,1,2,3].filter(i=>i!==player&&!voids[i].has(kind(c,g)));
   deck.sort((a,b)=>candidates(a).length-candidates(b).length);
   let valid=true;
   for(const c of deck){
    const seats=candidates(c).filter(i=>possible[i].length<g.hands[i].length);
    if(!seats.length){valid=false;break}
    const seat=seats[Math.floor(Math.random()*seats.length)];possible[seat].push(c);
   }
   if(!valid)continue;
   trials++;
   for(const c of choices){
    const trick=[...g.trick,{p:player,c}];
    while(trick.length<4){
     const p=(trick[trick.length-1].p+1)%4,model={...g,turn:p,trick,hands:possible};
     const moves=legal(model,p),win=winner(model);
     const pointsFirst=[...moves].sort((a,b)=>value(b)-value(a));
     const inexpensive=[...moves].sort((a,b)=>power(a)-power(b));
     const reply=win.p%2===p%2&&trick.length===3?pointsFirst[0]:inexpensive.find(x=>beats(x,win.c,g))||inexpensive[0];
     trick.push({p,c:reply})
    }
    const win=winner({...g,trick}),stake=trick.reduce((v,x)=>v+value(x.c),0)+3;
    const cost=(kind(c,g)==='T'?2.2:0)+power(c)*.13;
    scores.set(c,scores.get(c)+(win.p%2===player%2?stake:-stake)-cost)
   }
  }
  return trials?[...cheap].sort((a,b)=>scores.get(b)-scores.get(a))[0]:null
 }
 function pick(g,level=1){
  const p=g.turn,moves=legal(g,p);if(moves.length<2)return moves[0];
  if(level===0)return moves[Math.floor(Math.random()*moves.length)];
  const cost=c=>value(c)+power(c)*.2+(kind(c,g)==='T'?10:0);
  const cheap=[...moves].sort((a,b)=>cost(a)-cost(b));
  if(level===3){const simulated=expertPick(g,moves,cheap);if(simulated)return simulated}
  if(!g.trick.length){
   if(level>=2){
    const unknown=unseen(g,p);
    const master=moves.find(c=>kind(c,g)!=='T'&&!unknown.some(x=>kind(x,g)===kind(c,g)&&beats(x,c,g)));
    if(master)return master
   }
   return cheap[0]
  }
  const win=winner(g);
  if(level>=2&&win.p%2===p%2){
   if(g.trick.length===3)return [...moves].sort((a,b)=>value(b)-value(a)||cost(a)-cost(b))[0];
   return cheap[0]
  }
  return cheap.find(c=>beats(c,win.c,g))||cheap[0]
 }
 return {suits,ranks,rank,suit,value,kind,power,beats,legal,deal,play,collect,next,setSide,pick,winner};
})();if(typeof module!=='undefined')module.exports=Belka;
