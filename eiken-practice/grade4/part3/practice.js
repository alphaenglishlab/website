(()=>{
'use strict';
const $=id=>document.getElementById(id),audio=$('audio'), start=$('start'),check=$('check'),form=$('quiz'), status=$('status'), result=$('result');
const key=String(form.dataset.key), seconds=Number(form.dataset.seconds);
let playTicket=0;
let phase='ready', deadline=0, timer=0, marked=null;
const currentChoice=()=>new FormData(form).get('ans');
function tick(){
 if(phase!=='answering')return;
 const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
 $('seconds').textContent=String(left);
 if(left===0)finish(true);
}
function finish(auto){
 if(phase!=='answering')return;
 const selected=marked;
 for(const input of form.querySelectorAll('input[name=ans]'))input.checked=input.value===selected;
 phase='complete';clearInterval(timer);$('time').hidden=true;$('choices').disabled=true;check.disabled=true;
 status.textContent=auto?'解答時間が終わりました。':'解答を確定しました。';
 result.textContent=selected===null?'未解答です。正解：'+(Number(key)+1):selected===key?'正解です。':'不正解です。正解：'+(Number(key)+1);
 const review=$('review');if(review)review.hidden=false;
}
start.addEventListener('click',async()=>{
 if(phase!=='ready')return;
 const ticket=++playTicket;
 phase='loading';start.disabled=true;status.textContent='音声を読み込んでいます。';
 try {
  if(audio.error)audio.load();
  await audio.play();
 }
 catch {
  if(ticket===playTicket&&phase==='loading'){phase='ready';start.disabled=false;status.textContent='再生できませんでした。もう一度お試しください。';}
 }
});
audio.addEventListener('playing',()=>{
 if(phase==='loading'){phase='playing';status.textContent='放送中です。';}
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
audio.addEventListener('ended',()=>{
 if(phase!=='playing')return;
 phase='answering';check.disabled=false;
 status.textContent='解答時間です。';
 marked=currentChoice();
 $('time').hidden=false;deadline=performance.now()+seconds*1000;
 tick();timer=setInterval(tick,100);
});
audio.addEventListener('error',()=>{
 if(phase==='playing'){phase='error';check.disabled=true;$('choices').disabled=true;status.textContent='通信エラーで放送が停止しました。ページを開き直すと最初から練習できます。';}
});
form.addEventListener('submit',e=>{
 e.preventDefault();
 if(phase!=='answering')return;
 if(performance.now()>=deadline){finish(true);return;}
 if(marked===null){result.textContent='選択肢を選んでください。';return;}
 finish(false);
});
form.addEventListener('change',()=>{
 if(phase!=='answering')return;
 if(performance.now()>=deadline){finish(true);return;}
 marked=currentChoice();result.textContent='';
});
document.addEventListener('visibilitychange',tick);
})();
