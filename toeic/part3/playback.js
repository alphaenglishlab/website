'use strict';
const start=document.querySelector('#start'), audio=document.querySelector('#audio'), status=document.querySelector('#play-status'), grade=document.querySelector('button[type="submit"]');
let phase='ready';
start.addEventListener('click',async()=>{
 if(phase!=='ready')return;
 phase='loading';start.disabled=true;status.textContent='音声を読み込んでいます。';
 try { if(audio.error)audio.load();await audio.play();phase='playing';status.textContent='放送中です。'; }
 catch {phase='ready';start.disabled=false;status.textContent='再生できませんでした。もう一度お試しください。';}
});
audio.addEventListener('ended',()=>{if(phase!=='playing')return;phase='ended';grade.disabled=false;status.textContent='放送が終了しました。採点できます。';});
audio.addEventListener('error',()=>{if(phase!=='playing')return;phase='error';status.textContent='放送が停止しました。ページを再読み込みしてお試しください。';});
