'use strict';
(()=>{
 const $=i=>document.getElementById(i),a=$('audio'),btn=$('play'),form=$('quiz'),opts=$('opts'),grade=$('grade'),state=$('status'),review=$('review'),detail=$('review-content');
 let phase='ready',deadline=0,timer=0,task=0;
 const picked=()=>new FormData(form).get('pick');
 function showText(){
  const pair=(prefix,en,jp)=>{const d=document.createElement('div');d.className='review-pair';const p=document.createElement('p'),q=document.createElement('p');p.lang='en';p.textContent=prefix+en;q.textContent=jp;d.append(p,q);return d;};
  const i=window.QUESTION;
  detail.replaceChildren(pair('',i.number_line,'（第'+i.number+'問）'),pair('',i.prompt,i.jp),...i.choices.map((c,k)=>pair('ABC'[k]+'. ',c,i.translations[k])));
  review.hidden=false;
  document.body.classList.remove('broadcast-in-progress');
  const words=document.getElementById('key-words');
  words.replaceChildren();
  for(const [en,jp] of i.key_words){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.lang='en';dt.textContent=en;dd.textContent=jp;words.append(dt,dd);}

 }
 const gradeHistoryKey='alphaToeicP2GradeV1';
 const itemIdentity=()=>String(window.QUESTION.number);
 function renderGrade(choice,auto){
  phase='graded';clearInterval(timer);$('timer').hidden=true;
  for(const input of form.querySelectorAll('input[name=pick]'))input.checked=input.value===choice;
  opts.disabled=true;grade.disabled=true;
  $('left').textContent=auto?'0':$('left').textContent;
  state.textContent=auto?'解答時間が終わりました。':'解答を確定しました。';
  $('score').textContent=choice===null?'未解答です。正解：'+window.QUESTION.key:choice===window.QUESTION.key?'正解です。':'不正解です。正解：'+window.QUESTION.key;
  showText();
 }
 function finish(auto){
  if(phase!=='answering')return;
  const choice=picked();
  renderGrade(choice,auto);
  // Store only a completed result on this history entry. No new attempt or
  // storage outside the browser; a new visit/reload still starts fresh.
  try{
   const h=history.state;
   if(h===null||(typeof h==='object'&&!Array.isArray(h)))
    history.replaceState({...h,[gradeHistoryKey]:{item:itemIdentity(),choice,auto}},'');
  }catch{}
 }
 function restoreHistoryGrade(){
  try{
   const h=history.state;
   if(!h||typeof h!=='object'||Array.isArray(h)||!Object.prototype.hasOwnProperty.call(h,gradeHistoryKey))return;
   const nav=performance.getEntriesByType('navigation')[0]?.type;
   if(nav!=='back_forward'){
    const rest={...h};delete rest[gradeHistoryKey];history.replaceState(rest,'');return;
   }
   const r=h[gradeHistoryKey];
   if(r&&r.item===itemIdentity()&&typeof r.auto==='boolean'&&(r.choice===null||['A','B','C'].includes(r.choice)))renderGrade(r.choice,r.auto);
  }catch{}
 }
 restoreHistoryGrade();
 function tick(){if(phase!=='answering')return;const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));$('left').textContent=String(left);if(!left)finish(true);}
 function fail(token){if(token!==task||!['loading','playing'].includes(phase))return;phase='ready';opts.disabled=true;btn.disabled=false;state.textContent='再生できませんでした。もう一度お試しください。';}
 btn.addEventListener('click',async()=>{if(phase!=='ready')return;const token=++task;phase='loading';btn.disabled=true;state.textContent='読み込み中…';try{if(a.error)a.load();if(a.currentTime!==0)a.currentTime=0;a.playbackRate=1;await a.play();}catch{fail(token);}});
 a.addEventListener('playing',()=>{if(phase==='loading'){phase='playing';opts.disabled=false;state.textContent='放送中です。';}});
 a.addEventListener('error',()=>fail(task));
 a.addEventListener('ended',()=>{if(phase!=='playing')return;phase='answering';opts.disabled=false;grade.disabled=picked()===null;deadline=performance.now()+5000;$('timer').hidden=false;state.textContent='解答時間です。';tick();timer=setInterval(tick,80);});
 form.addEventListener('change',()=>{if(phase==='answering'){tick();if(phase==='answering')grade.disabled=picked()===null;}});
 form.addEventListener('submit',e=>{e.preventDefault();tick();if(phase==='answering'&&picked()!==null)finish(false);});
 document.addEventListener('visibilitychange',tick);
 addEventListener('pagehide',()=>{if(['loading','playing'].includes(phase)){++task;opts.disabled=true;phase='interrupted';}});
 addEventListener('pageshow',()=>{if(phase==='interrupted'){phase='ready';btn.disabled=false;btn.textContent='放送を最初から聞く';state.textContent='放送が中断されました。最初から聞き直せます。';}});
 if(phase==='ready')btn.disabled=false;
})();
