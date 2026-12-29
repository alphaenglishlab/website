'use strict';
const player=document.querySelector('#audio'), start=document.querySelector('#broadcast'), playStatus=document.querySelector('#player-state');
const form=document.querySelector('form'), review=document.querySelector('#review'), status=form.querySelector('[role=status]'), grade=form.querySelector('button');
const groups=[...form.querySelectorAll('fieldset')], keys=[2,3,1];
let done=false, generation=0;
function clear(){review.hidden=true;review.open=false;status.textContent='';for(const g of groups)g.querySelector('.result').hidden=true;}
form.addEventListener('change',clear);
form.addEventListener('submit',e=>{
  e.preventDefault();
  if(!done){status.textContent='放送が終わってから採点してください。';return;}
  const selected=groups.map(g=>g.querySelector(':checked'));
  if(selected.some(p=>!p)){clear();status.textContent='全3問に答えてください。';return;}
  let count=0;
  for(const [i,g] of groups.entries()){
    const p=g.querySelector('.result'), ok=Number(selected[i].value)===keys[i];
    if(ok)count++;
    p.textContent=ok?'正解です。':'不正解です。正解：'+String.fromCharCode(64+keys[i]);p.hidden=false;
  }
  status.textContent=count+' / 3 問正解';review.hidden=false;document.body.classList.add('review-unlocked');
});
start.addEventListener('click',async()=>{
  const id=++generation;start.disabled=true;
  try{await player.play();if(id===generation&&!done)playStatus.textContent='放送中';}
  catch{if(id===generation){start.disabled=false;playStatus.textContent='再生できませんでした。';}}
});
player.addEventListener('ended',()=>{if(done)return;done=true;grade.disabled=false;window.broadcastFinished=true;playStatus.textContent='放送が終了しました。';});
player.addEventListener('error',()=>{++generation;start.disabled=false;playStatus.textContent='音声を読み込めませんでした。';});
window.addEventListener('pagehide',()=>{++generation;if(!done){start.disabled=false;playStatus.textContent='放送は停止しました。';}player.pause();});
