import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {roomHandler} from '../server/rooms.mjs';
import {sqlStore} from '../server/store.mjs';
import Belka from '../web/engine.js';

function matchServer(){
 let now=Date.now(),serial=0;
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../drizzle/0000_rooms.sql',import.meta.url),'utf8'));
 const storage=sqlStore({prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}});
 const build=()=>roomHandler(storage,()=>now);
 let server=build();
 const tokens=[1,2,3,4].map(i=>i.toString(16).padStart(64,'0'));
 async function query(p,action,body={},expectedStatus=200){
  const payload={code:'BELKA1',token:tokens[p],action,id:'request-'+(++serial),...body};
  const response=await server(new Request('https://belka.test/api/room',{method:'POST',body:JSON.stringify(payload)}));
  const data=await response.json();assert.equal(response.status,expectedStatus,JSON.stringify(data));return data
 }
 return {query,advance:()=>{now+=5000},restart:()=>{server=build()},db}
}
test('four guest seats play 12 deals, choose sides, reconnect, replay requests and start a rematch',async()=>{
 const {query,advance,restart,db}=matchServer();
 await query(0,'create',{name:'A'});await Promise.all([1,2,3].map(p=>query(p,'join',{name:'ABCD'[p]})));
 let v=await query(0,'state');assert.equal(v.seats.filter(Boolean).length,4);
 await query(0,'configure',{partner:1,variant:'force',hints:false});
 await query(0,'chat',{text:'Сәлем',id:'chat-once'});await query(0,'chat',{text:'Сәлем',id:'chat-once'});
 assert.equal((await query(2,'state')).chat.length,1);
 await Promise.all([0,1,2,3].map(p=>query(p,'ready',{ready:true})));
 const pending=await query(0,'state'),id=pending.matchId;
 assert.equal(pending.game,null);assert.equal(pending.dealing.round,1);
 assert.equal((await query(1,'deal',{matchId:id,cut:5},403)).error,'hostOnly');
 const first=await query(0,'deal',{matchId:id,cut:5});
 assert.equal(first.game.round,1);assert.equal(first.game.trump,'♣');assert.ok(first.game.marks[0]+first.game.marks[1]<=1);
 assert.equal(first.hints,false);assert.equal(first.game.force,true);
 let rounds=new Set(),plays=0,lastScore=[0,0],picked=false,replicated=false,reconnected=false;
 while(true){
  let views=await Promise.all([0,1,2,3].map(p=>query(p,'state')));
  const game=views[0].game;
  if(game.phase==='end'){assert.equal(game.round,12);assert.equal(game.score[0]+game.score[1],120);break}
  rounds.add(game.round);
  if(game.phase==='collect'){
   if(game.trickNo===8){lastScore=[...game.score];assert.equal(lastScore[0]+lastScore[1],120)}
   advance();continue
  }
  if(game.phase==='sides'){
   assert.equal(game.round,1);assert.ok(game.marks[0]+game.marks[1]<=1);
   const chooser=views.findIndex(v=>v.game.chooser===0);
   await query(chooser,'side',{symbol:'♥',matchId:id});picked=true;continue
  }
  if(game.phase==='result'){if(game.round===1)assert.ok(game.marks[0]+game.marks[1]<=1);await query(0,'deal',{matchId:id,cut:3});continue}
  if(game.round>1){assert.ok(picked);assert.equal(game.trump,game.seatSuits[game.trumpSeat]);assert.ok(game.eyes.includes('♣')&&game.eyes.includes('♥'))}
  const player=views.findIndex(v=>v.game.turn===0),mine=views[player].game;
  assert.ok(mine.hands.slice(1).flat().every(c=>c===null));
  if(mine.round>1&&mine.trickNo===1&&!mine.seen.length){const holder=views.find(v=>v.game.hands[0].includes('J♣'));assert.equal(holder.game.trumpSeat,0)}
  const args={matchId:id,round:mine.round,trickNo:mine.trickNo,card:Belka.pick(mine,2),id:'play-id-'+plays};
  await query(player,'play',args);plays++;
  if(!replicated){const duplicate=await query(player,'play',args);assert.equal(duplicate.game.events.filter(x=>x.c).length,1);replicated=true}
  if(plays===17){restart();const restored=await query(player,'state');assert.equal(restored.matchId,id);assert.equal(restored.game.hands[0].length,mine.hands[0].length-1);reconnected=true}
 }
 assert.equal(plays,384);assert.equal(rounds.size,12);assert.ok(picked&&reconnected);
 await Promise.all([0,1,2,3].map(p=>query(p,'rematch',{matchId:id})));
 const again=await query(2,'state');assert.notEqual(again.matchId,id);assert.equal(again.game,null);assert.equal(again.dealing.round,1);
 const replay=await query(0,'deal',{matchId:again.matchId,cut:0});assert.equal(replay.game.round,1);assert.equal(replay.game.trump,'♣');assert.deepEqual(replay.game.marks,[0,0]);
 db.close()
});
test('opening tie, zero eyes, both colour choices and final scoring tie',()=>{
 for(const symbol of ['♣','♥']){
  let g=Belka.deal();Object.assign(g,{phase:'collect',hands:[[],[],[],[]],last:{w:3},score:[60,60]});Belka.collect(g);assert.equal(g.chooser,1);assert.deepEqual(g.marks,[0,0]);assert.equal(Belka.setSide(g,0,symbol),false);assert.ok(Belka.setSide(g,1,symbol));assert.equal(g.eyes[1],symbol);
  const next=Belka.next(g);assert.equal(next.round,2);assert.equal(next.trump,next.seatSuits[next.hands.findIndex(h=>h.includes('J♣'))]);assert.deepEqual(next.marks,[0,0]);
  Object.assign(next,{round:12,marks:[5,5],score:[60,60],phase:'collect',hands:[[],[],[],[]]});Belka.collect(next);assert.equal(next.phase,'end');assert.deepEqual(next.marks,[5,5])
 }
});

test('three guests and a server bot play all 12 deals and a rematch',async t=>{
 const {query,advance,restart,db}=matchServer();
 t.after(()=>db.close());
 const guests=[0,1,2];
 await query(0,'create');
 await query(1,'join');
 assert.equal((await query(1,'addBot',{},403)).error,'hostOnly');
 await query(0,'addBot',{id:'reserve-once'});
 await query(0,'addBot',{id:'reserve-once'});
 await query(0,'removeBot');
 await query(2,'join');
 await query(0,'addBot');
 assert.equal((await query(3,'join',{},409)).error,'roomFull');
 const lobby=await query(0,'configure',{partner:3,variant:'force'});
 assert.ok(lobby.seats[2].bot && lobby.seats[2].ready);
 await Promise.all(guests.map(p=>query(p,'ready',{ready:true})));
 const pending=await query(0,'state');
 const id=pending.matchId;assert.ok(id);assert.equal(pending.dealing.round,1);
 const first=await query(0,'deal',{matchId:id,cut:7});assert.equal(first.game.round,1);
 let humanCards=0, botCards=0, finished=false;
 for(let step=0;step<800;step++){
  const views=await Promise.all(guests.map(p=>query(p,'state')));
  const game=views[0].game;
  assert.ok(views.every(v=>v.game.hands.slice(1).flat().every(c=>c===null)));
  if(game.phase==='end'){
   assert.equal(game.round,12);
   finished=true;
   break;
  }
  if(game.phase==='sides'){
   const chooser=views.findIndex(v=>v.game.chooser===0);
   assert.ok(chooser>=0);
   await query(chooser,'side',{symbol:'♣',matchId:id});
  }else if(game.phase==='play'){
   const player=views.findIndex(v=>v.game.turn===0);
   if(player<0){
    assert.ok(views[0].seats[game.turn].bot);
    if(botCards===0)restart();
    advance();
    const polls=await Promise.all(guests.map(p=>query(p,'state')));
    assert.ok(polls.every(v=>v.game.seen.length===game.seen.length+1));
    botCards++;
   }else{
    const mine=views[player].game;
    await query(player,'play',{matchId:id,round:mine.round,trickNo:mine.trickNo,card:Belka.pick(mine,1)});
    humanCards++;
   }
  }else if(game.phase==='result'){
   await query(0,'deal',{matchId:id,cut:2});
  }else{
   if(game.phase==='collect' && game.trickNo===8)assert.equal(game.score[0]+game.score[1],120);
   advance();
  }
 }
 assert.ok(finished);
 assert.equal(botCards,96);
 assert.equal(humanCards,288);
 await Promise.all(guests.map(p=>query(p,'rematch',{matchId:id})));
 const replay=await query(0,'state');
 assert.notEqual(replay.matchId,id);assert.equal(replay.dealing.round,1);
 assert.ok(replay.seats[2].bot);
 const started=await query(0,'deal',{matchId:replay.matchId,cut:0});assert.equal(started.game.round,1);
});
test('the host can add the last seat after all three guests are ready',async t=>{
 const {query,db}=matchServer();
 t.after(()=>db.close());
 await query(0,'create');
 await query(1,'join');
 await query(2,'join');
 for(const p of [0,1,2])assert.equal((await query(p,'ready',{ready:true})).game,null);
 const pending=await query(0,'addBot');assert.equal(pending.game,null);assert.equal(pending.dealing.round,1);
 const started=await query(0,'deal',{matchId:pending.matchId,cut:0});assert.equal(started.game.round,1);
});


test('cut cards move to the bottom, all four hands receive two-card packets, and lead starts left of dealer',()=>{
 for(let cut=0;cut<=31;cut++){
  const g=Belka.deal({cut,dealer:0});
  assert.equal(g.hands.length,4);
  assert.deepEqual(g.hands.map(h=>h.length),[8,8,8,8]);
  assert.equal(new Set(g.hands.flat()).size,32);
  assert.equal(g.turn,1);
  assert.equal(g.dealer,0);
  assert.equal(g.cut,cut);
  const next=Belka.deal({round:2,cut,dealer:1,seatSuits:['♣','♠','♥','♦'],eyes:['♣','♥']});
  assert.equal(next.turn,2);
  assert.equal(next.dealer,1);
  assert.equal(new Set(next.hands.flat()).size,32);
 }
});


test('online barrel deal gives eight cards to every seat and starts left of dealer',async t=>{
 const {query,db}=matchServer();t.after(()=>db.close());
 await query(0,'create');
 await Promise.all([1,2,3].map(p=>query(p,'join')));
 await Promise.all([0,1,2,3].map(p=>query(p,'ready',{ready:true})));
 const pending=await query(0,'state'),id=pending.matchId;
 const started=await query(0,'deal',{matchId:id,barrel:true});
 assert.equal(started.game.turn,1);
 const views=await Promise.all([0,1,2,3].map(p=>query(p,'state')));
 assert.ok(views.every(v=>v.game.hands[0].length===8));
 const all=views.map(v=>v.game.hands[0]).flat();
 assert.equal(all.length,32);
 assert.equal(new Set(all).size,32);
 assert.equal((await query(1,'state')).game.turn,0);
});
