'use strict';
const player=document.querySelector('#audio'), start=document.querySelector('#broadcast'), playStatus=document.querySelector('#player-state');
const form=document.querySelector('form'), review=document.querySelector('#review'), status=form.querySelector('[role=status]'), grade=form.querySelector('button');
const groups=[...form.querySelectorAll('fieldset')], keys=[2,3,1];
let done=false, generation=0;
const gradeHistoryKey='alphaToeicP4SecondGradeV1',gradeHistoryItem=location.pathname+'|'+player.getAttribute('src')+'|'+keys.join(',')+'|20261229';
function clearGradeHistory(){
  try{const current=history.state;if(!current?.[gradeHistoryKey])return;const next={...current};delete next[gradeHistoryKey];history.replaceState(next,'');}catch{}
}
function clear(){review.hidden=true;review.open=false;status.textContent='';for(const g of groups)g.querySelector('.result').hidden=true;clearGradeHistory();}
function renderGrade(choices){
  let count=0;
  for(const [i,g] of groups.entries()){
    const p=g.querySelector('.result'), ok=Number(choices[i])===keys[i];
    if(ok)count++;
    p.textContent=ok?'正解です。':'不正解です。正解：'+String.fromCharCode(64+keys[i]);p.hidden=false;
  }
  status.textContent=count+' / 3 問正解';review.hidden=false;document.body.classList.add('review-unlocked');
}
review.addEventListener('toggle',()=>{
  const saved=history.state?.[gradeHistoryKey];
  if(!review.hidden&&saved?.item===gradeHistoryItem&&Array.isArray(saved.choices)){
    try{history.replaceState({...history.state,[gradeHistoryKey]:{...saved,open:review.open}},'');}catch{}
  }
});
form.addEventListener('change',clear);
form.addEventListener('submit',e=>{
  e.preventDefault();
  if(!done){status.textContent='放送が終わってから採点してください。';return;}
  const selected=groups.map(g=>g.querySelector(':checked'));
  if(selected.some(p=>!p)){clear();status.textContent='全3問に答えてください。';return;}
  const choices=selected.map(p=>p.value);
  renderGrade(choices);
  try{history.replaceState({...history.state,[gradeHistoryKey]:{item:gradeHistoryItem,choices,open:review.open}},'');}catch{}
});
function restoreGrade(){
  try{
    const saved=history.state?.[gradeHistoryKey];if(!saved)return;
    const choices=saved.choices,inputs=groups.map(g=>[...g.querySelectorAll('input[type="radio"]')]);
    const valid=saved.item===gradeHistoryItem&&Array.isArray(choices)&&choices.length===keys.length&&choices.every((v,i)=>inputs[i].some(x=>x.value===v));
    if(performance.getEntriesByType('navigation')[0]?.type==='back_forward'&&valid){
      inputs.forEach((g,i)=>g.forEach(x=>{x.checked=x.value===choices[i];}));
      done=true;window.broadcastFinished=true;grade.disabled=false;start.disabled=true;playStatus.textContent='放送が終了しました。';
      renderGrade(choices);
      review.open=saved.open===true;
    }else clearGradeHistory();
  }catch{}
}
start.addEventListener('click',async()=>{
  const id=++generation;start.disabled=true;
  try{if(player.error)player.load();await player.play();if(id===generation&&!done)playStatus.textContent='放送中';}
  catch{if(id===generation){start.disabled=false;playStatus.textContent='再生できませんでした。';}}
});
player.addEventListener('ended',()=>{if(done)return;done=true;grade.disabled=false;window.broadcastFinished=true;playStatus.textContent='放送が終了しました。';});
player.addEventListener('error',()=>{++generation;start.disabled=false;playStatus.textContent='音声を読み込めませんでした。';});
window.addEventListener('pagehide',()=>{++generation;if(!done){start.disabled=false;playStatus.textContent='放送は停止しました。';}player.pause();});

// Reflect the actual cursor after history navigation without changing playback.
window.addEventListener('pageshow',()=>{
  if(done || !player.paused || player.error)return;
  if(player.currentTime>0){
    start.textContent='放送を再開する';
    playStatus.textContent='放送は一時停止しています。続けるにはボタンを押してください。';
  }else start.textContent='放送を始める';
});

start.disabled=false;
restoreGrade();
