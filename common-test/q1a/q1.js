'use strict';
(()=>{
 const $=i=>document.getElementById(i),a=$('audio'),btn=$('play'),form=$('quiz'),opts=$('opts'),grade=$('grade'),state=$('status'),review=$('review'),detail=$('review-content');
 let phase='ready',deadline=0,timer=0,task=0;
 const picked=()=>new FormData(form).get('pick');
 function showText(){review.hidden=false;document.body.classList.remove('broadcast-in-progress');}
 function finish(auto){
  if(phase!=='answering')return;
  const choice=picked();phase='graded';clearInterval(timer);$('timer').hidden=true;opts.disabled=true;grade.disabled=true;
  $('left').textContent=auto?'0':$('left').textContent;
  state.textContent=auto?'解答時間が終わりました。':'解答を確定しました。';
  $('score').textContent=choice===null?'未解答です。正解：'+'2':choice==='2'?'正解です。':'不正解です。正解：'+'2';
  try{sessionStorage.setItem('private-dnc-q1a-dec12-q1',choice==='2'?'1':'0');}catch{}
  showText();
 }
 function tick(){if(phase!=='answering')return;const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));$('left').textContent=String(left);if(!left)finish(true);}
 function fail(token){if(token!==task||!['loading','playing'].includes(phase))return;phase='ready';opts.disabled=true;btn.disabled=false;state.textContent='再生できませんでした。もう一度お試しください。';}
 btn.addEventListener('click',async()=>{if(phase!=='ready')return;const token=++task;phase='loading';btn.disabled=true;state.textContent='読み込み中…';try{if(a.error)a.load();await a.play();}catch{fail(token);}});
 a.addEventListener('playing',()=>{if(phase==='loading'){phase='playing';opts.disabled=false;state.textContent='放送中です。';}});
 a.addEventListener('error',()=>fail(task));
 a.addEventListener('ended',()=>{if(phase!=='playing')return;phase='answering';opts.disabled=false;grade.disabled=picked()===null;deadline=performance.now()+6446;$('timer').hidden=false;state.textContent='解答時間です。';tick();timer=setInterval(tick,80);});
 form.addEventListener('change',()=>{if(phase==='answering'){tick();if(phase==='answering')grade.disabled=picked()===null;}});
 form.addEventListener('submit',e=>{e.preventDefault();tick();if(phase==='answering'&&picked()!==null)finish(false);});
 document.addEventListener('visibilitychange',tick);
 addEventListener('pagehide',()=>{if(['loading','playing'].includes(phase)){++task;opts.disabled=true;phase='interrupted';}});
 addEventListener('pageshow',()=>{if(phase==='interrupted'){phase='ready';btn.disabled=false;btn.textContent='放送を再開する';state.textContent='放送は一時停止しています。';}});
})();
