'use strict';
const start=document.querySelector('#start'), audio=document.querySelector('#audio'), status=document.querySelector('#play-status'), grade=document.querySelector('button[type="submit"]');
let playTicket=0;
let phase='ready';
start.disabled=false;
// A completed result restored by app.js is already past the broadcast.
if(document.querySelector('form[data-history-grade-restored="true"]')){
 phase='ended';grade.disabled=false;
 const review=document.querySelector('#review');
 start.disabled=!review||review.hidden;
 if(!start.disabled)start.textContent='聞き直す';
 status.textContent='放送が終了しました。採点できます。';
}
start.addEventListener('click',async()=>{
 if(phase!=='ready')return;
 const ticket=++playTicket;
 phase='loading';start.disabled=true;status.textContent='音声を読み込んでいます。';
 try { if(audio.error)audio.load();await audio.play();if(ticket!==playTicket)return;phase='playing';status.textContent='放送中です。'; }
 catch {if(ticket!==playTicket)return;phase='ready';start.disabled=false;status.textContent='再生できませんでした。もう一度お試しください。';}
});
// Only an interrupted broadcast can be started again after history returns.
// Keep the media position; never auto-play or reset an answer clock/result.
window.addEventListener('pagehide',()=>{
 if(phase!=='loading' && (phase!=='playing' || audio.ended))return;
 ++playTicket;
 phase='interrupted';
});
window.addEventListener('pageshow',()=>{
 if(phase!=='interrupted')return;
 phase='ready';
 start.disabled=false;
 start.textContent=audio.currentTime>0?'放送を再開する':'放送を始める';
 status.textContent='放送は一時停止しています。続けるにはボタンを押してください。';
});
audio.addEventListener('ended',()=>{if(phase!=='playing')return;phase='ended';grade.disabled=false;status.textContent='放送が終了しました。採点できます。';});
audio.addEventListener('error',()=>{if(phase!=='playing')return;phase='error';status.textContent='放送が停止しました。ページを再読み込みしてお試しください。';});
