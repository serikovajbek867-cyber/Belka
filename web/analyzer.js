'use strict';
window.runBelkaAnalysis=async function(){
 const out=document.getElementById('analysis-results');
 const countInput=document.getElementById('analysis-count');
 const levelNode=document.querySelector('[data-analysis="analysis-level"]');
 const count=Math.max(10,Math.min(100000,Math.floor(Number(countInput?.value)||1000)));
 const level=Math.max(0,Math.min(3,Number(levelNode?.value??2)));
 if(!out)return;
 let wins=[0,0],draws=0,done=0;
 function simulate(){
  let g=Belka.deal({round:1,force:false});
  while(g.phase!=='end'){
   if(g.phase==='play'){const p=g.turn,c=Belka.pick(g,level);if(!Belka.play(g,p,c))throw Error('Illegal bot move')}
   else if(g.phase==='collect')Belka.collect(g);
   else if(g.phase==='sides')Belka.setSide(g,g.chooser,Math.random()<.5?'♣':'♥');
   else if(g.phase==='result')g=Belka.next(g);
   else throw Error('Unexpected game phase: '+g.phase);
  }
  if(g.marks[0]===g.marks[1])draws++;else wins[g.marks[0]>g.marks[1]?0:1]++;
 }
 const chunk=Math.max(1,Math.min(100,Math.floor(count/100)));
 while(done<count){
  const stop=Math.min(count,done+chunk);
  while(done<stop){simulate();done++}
  out.innerHTML='<p>'+done.toLocaleString()+' / '+count.toLocaleString()+'</p>';
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 const pct=n=>(100*n/count).toFixed(1)+'%';
 out.innerHTML='<div><b>'+wins[0].toLocaleString()+'</b><small>'+phrases.analysisUs[0]+' · '+pct(wins[0])+'</small></div><div><b>'+wins[1].toLocaleString()+'</b><small>'+phrases.analysisThem[0]+' · '+pct(wins[1])+'</small></div><div><b>'+draws.toLocaleString()+'</b><small>'+phrases.analysisDraw[0]+' · '+pct(draws)+'</small></div><p class="note">'+phrases.analysisDone[0]+'. '+count.toLocaleString()+' '+phrases.sampleCount[0].toLowerCase()+'.</p>';
};