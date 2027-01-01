'use strict';
(()=>{
 const get=id=>document.getElementById(id),audio=get('audio'),play=get('play'),form=get('quiz'),status=get('state'),score=get('score');
 const keys=[2, 4, 1, 3], starts=[0.45, 27.87762, 56.70025, 85.28288], fields=Array.from(form.querySelectorAll('fieldset'));
 let phase='ready',serial=0,current=0;
 const preventSubmit=e=>e.preventDefault();
 form.addEventListener('submit',preventSubmit);
 function freeze(v){fields.forEach(f=>{f.disabled=v;});}
 function paint(){
  if(phase!=='running')return;
  let i=0;while(i<starts.length&&audio.currentTime>=starts[i])i++;
  if(i===current&&status.textContent.startsWith('放送中'))return;
  current=i;status.textContent=i?'放送中：問'+i+' / 4':'放送中';
 }
 function fail(ticket){
  if(ticket!==serial||!['loading','running'].includes(phase))return;
  phase='broken';freeze(true);play.hidden=false;play.disabled=false;
  play.textContent='放送を最初からやり直す';
  status.textContent='放送を再生できませんでした。やり直すと今回の解答は消えます。';
 }
 play.addEventListener('click',async()=>{
  if(!['ready','parked','broken'].includes(phase))return;
  if(phase==='broken'){form.reset();audio.load();current=0;}
  const ticket=++serial;phase='loading';play.disabled=true;status.textContent='放送を読み込んでいます。';
  try{await audio.play();}catch{fail(ticket);}
 });
 audio.addEventListener('playing',()=>{if(phase==='loading'){phase='running';freeze(false);play.hidden=true;paint();}});
 audio.addEventListener('timeupdate',paint);
 audio.addEventListener('waiting',()=>{if(phase==='running')status.textContent='放送を読み込んでいます。';});
 audio.addEventListener('error',()=>fail(serial));
 const historyKey='alphaCommonContinuousGradeV1',historyItem=location.pathname+'|'+audio.getAttribute('src')+'|'+keys.join(',')+'|20261229';
 function renderGrade(choices,complete){
  phase='graded';freeze(true);play.hidden=true;
  let total=0;
  for(const [j,key] of keys.entries()){
   const n=j+1,v=choices[j],right=v===String(key);total+=Number(right);
   const verdict=get('verdict-'+n);
   verdict.dataset.result=v===null?'unanswered':right?'correct':'incorrect';
   verdict.textContent=v===null?'未解答':right?'✓ 正解':'× 不正解';
   verdict.hidden=false;
   for(const input of fields[j].querySelectorAll('input[type="radio"]')){
    const selected=v===input.value,correct=input.value===String(key);
    if(!selected&&!correct)continue;
    const label=input.closest('label');
    label.dataset.result=correct?'correct':'incorrect';
    const mark=document.createElement('span');mark.className='choice-result';mark.lang='ja';
    mark.dataset.result=label.dataset.result;
    mark.textContent=correct?(selected?'✓ 正解・あなたの解答':'✓ 正解'):'× あなたの解答';
    label.append(mark);
   }
   get('review-'+n).hidden=false;
  }
  status.textContent='4問の放送が終わりました。';
  const perfect=total===keys.length;
  score.dataset.result=perfect?'perfect':total?'partial':'none';
  get('result-title').textContent=perfect?'全問正解！':'採点結果';
  get('result-points').textContent=total+'/4問 正解　'+(total*4)+'/16点';
  get('result-message').textContent=perfect?'すべて聞き取れました！':total===3?'あと1問！ 復習して満点を目指しましょう。':total===2?'半分正解です。聞き直してさらに伸ばしましょう。':total===1?'1問正解です。1問ずつ復習しましょう。':'聞き直して、次の挑戦につなげましょう。';
  if(complete){
   try{sessionStorage.setItem('private-dnc-q1a-dec12-continuous-v1',JSON.stringify({correct:total}));}catch{}
   try{history.replaceState({...history.state,[historyKey]:{item:historyItem,choices}},'');}catch{}
  }
  score.hidden=false;form.classList.add('graded');
  document.body.classList.add('graded');
  if(complete){score.focus({preventScroll:true});score.scrollIntoView({behavior:'instant',block:'start'});}
 }
 audio.addEventListener('ended',()=>{
  if(phase!=='running')return;
  const values=new FormData(form);
  renderGrade(keys.map((_,j)=>values.get('q'+(j+1))),true);
 });
 function restoreGrade(){
  try{
   const current=history.state,saved=current?.[historyKey];
   if(!saved)return;
   const choices=saved.choices;
   const groups=fields.map(f=>[...f.querySelectorAll('input[type="radio"]')]);
   const valid=saved.item===historyItem&&Array.isArray(choices)&&choices.length===keys.length&&choices.every((v,j)=>v===null||groups[j].some(i=>i.value===v));
   if(performance.getEntriesByType('navigation')[0]?.type==='back_forward'&&valid){
    groups.forEach((g,j)=>g.forEach(i=>{i.checked=i.value===choices[j];}));
    renderGrade(choices,false);
   }else{const next={...current};delete next[historyKey];history.replaceState(next,'');}
  }catch{}
 }
 addEventListener('pagehide',()=>{
  if(!['loading','running'].includes(phase))return;
  ++serial;phase='parked';freeze(true);audio.pause();
  play.hidden=false;play.disabled=false;play.textContent='放送を再開する';
  status.textContent='移動前の位置で一時停止しています。';
 });
 restoreGrade();
 if(phase==='ready')play.disabled=false;
})();
