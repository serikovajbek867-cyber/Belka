'use strict';
let connection=null,pollTimer=0,networkGeneration=0,lastRevision=0,netPending=false,disconnected=false;
function randomHex(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('')}
function codeForRoom(){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>alphabet[b%32]).join('')}
function stopRoomPolling(){networkGeneration++;clearTimeout(pollTimer);netPending=false;connection=null;lastRevision=0;disconnected=false;const n=el('net-status');if(n)n.hidden=true}
function errorKey(e){return phrases[e.message]?e.message:'serverBusy'}
async function sendRequest(session,body){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),10000);
 try{
  const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({...body,...session}),signal:ctrl.signal});
  const payload=await response.json();if(!response.ok)throw Error(payload.error||'serverBusy');return payload
 }finally{clearTimeout(timeout)}
}
function netStatus(key=''){disconnected=!!key;el('net-status').hidden=!key;el('net-status').textContent=key?t(key):''}
function remember(session){save('seat-'+session.code,session);save('last-seat',session.code)}
function restoreRoom(code){const s=read('seat-'+code,null);return s?.code===code&&s.token?s:null}
function setRoomUrl(code){try{const u=new URL(location.href);if(code)u.searchParams.set('room',code);else u.searchParams.delete('room');history.replaceState(null,'',u)}catch{}}
function applyRoom(view,initial=false){
 if(view.unchanged||view.revision<lastRevision)return;
 const prior=room,phaseBefore=mode,priorKey=dialogKey;
 lastRevision=view.revision;room=activeRoom=view;mode='room';
 if(view.game){const prevEvents=g?.events.length;g=view.game;if(!initial&&prior?.game&&g.events.length>prevEvents)beep(g.phase==='collect');
  if(g.phase==='end')recordResult('net',room.matchId);
  if(initial||!prior?.game||(prior?.game?.phase==='result'&&g.phase==='play')){if(el('dialog').open)closeDialog()}
  render();
  if(g.phase==='result'&&!['shuffle','deal'].includes(dialogKey))openDialog('shuffle');
 }else if(view.dealing){
  if(initial||!prior?.dealing){g=Belka.deal();g.hands=[[],[],[],[]];g.phase='shuffle';render();openDialog('shuffle')}
  else{render();if(!['shuffle','deal'].includes(dialogKey))openDialog('shuffle')}
 }else{
  if(initial||phaseBefore!=='room'){g=Belka.deal();g.hands=[[],[],[],[]];g.phase='lobby'}
  if(initial||phaseBefore!=='room'||priorKey==='lobby')openDialog('lobby');
  render();
 }
 if(priorKey==='chat'&&dialogKey==='chat'){const list=document.querySelector('.chatlog');if(list){list.innerHTML=chatLog();list.scrollTop=list.scrollHeight}}
}
function laterPoll(ms=1100){clearTimeout(pollTimer);if(connection)pollTimer=setTimeout(pollState,ms)}
async function pollState(){
 if(!connection)return;
 const gen=networkGeneration;const session=connection;
 try{
  const result=await sendRequest(session,{action:'state',revision:lastRevision});
  if(gen!==networkGeneration)return;
  netStatus();applyRoom(result);laterPoll(document.hidden?3500:1000);
 }catch(e){if(gen!==networkGeneration)return;
  const k=errorKey(e);
  if(['seatExpired','missing'].includes(k)){stopRoomPolling();save('seat-'+session.code,null);save('last-seat',null);setRoomUrl('');startGame('training');errorMsg=t(k);openDialog('friends',false);return}
  netStatus('reconnecting');laterPoll(2200)
 }
}
async function enterRoom(action,code){
 if(netPending)return;
 const joining=action==='join'||action==='resume';
 if(joining&&!/^[A-Z0-9]{6}$/.test(code)){errorMsg=t('invalid');openDialog('friends',false);return}
 const reserved=joining?restoreRoom(code):null;
 const pending=read('pending-entry',null);
 const retry=pending?.action===action&&(!joining||pending.session.code===code);
 const session=reserved||(retry?pending.session:{code:joining?code:codeForRoom(),token:randomHex(32)});
 save('pending-entry',{action,session});
 const req={action:reserved?'state':joining?'join':'create',name:nameDraft.trim()||t('changename')+' '+randomHex(2).slice(-3).toUpperCase(),avatar:prefs.avatar||'',id:randomHex(12)};
 netPending=true;
 try{
  let data;
  try{data=await sendRequest(session,req)}catch(e){if(errorKey(e)!=='serverBusy')throw e;data=await sendRequest(session,req)}
  clearTimeout(timer);stopRoomPolling();connection=session;remember(session);save('pending-entry',null);setRoomUrl(session.code);room=null;applyRoom(data,true);laterPoll();
 }catch(e){const k=errorKey(e);if(k!=='serverBusy')save('pending-entry',null);if(reserved&&['missing','seatExpired'].includes(k)){save('seat-'+code,null);save('last-seat',null)}errorMsg=t(k);openDialog('friends',false)}
 finally{netPending=false}
}
async function roomAction(action,values={}){
 if(!connection||netPending)return false;
 const gen=networkGeneration,session=connection;
 const req={action,id:randomHex(12),matchId:room?.matchId,...values};netPending=true;
 try{
  let data;try{data=await sendRequest(session,req)}catch(e){if(errorKey(e)!=='serverBusy')throw e;data=await sendRequest(session,req)}
  if(gen!==networkGeneration)return false;
  if(data.left){stopRoomPolling();save('seat-'+session.code,null);save('last-seat',null);room=activeRoom=null;setRoomUrl('');startGame('training');return true}
  netStatus();applyRoom(data);return true;
 }catch(e){if(gen!==networkGeneration)return false;const k=errorKey(e);if(el('dialog').open){errorMsg=t(k);if(dialogKey!=='chat')openDialog(dialogKey,false);else tell(errorMsg)}else tell(t(k));laterPoll(0);return false}
 finally{if(gen===networkGeneration)netPending=false}
}
function chatLog(){return room?.chat?.length?room.chat.map(m=>'<p><strong>'+esc(m.name)+'</strong> · '+esc(m.text)+'</p>').join(''):'<p>'+t('chatEmpty')+'</p>'}
document.addEventListener('visibilitychange',()=>{if(connection&&!document.hidden)laterPoll(0)});
window.addEventListener('online',()=>{if(connection)laterPoll(0)});

