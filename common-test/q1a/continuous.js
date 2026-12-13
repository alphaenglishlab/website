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
 audio.addEventListener('ended',()=>{
  if(phase!=='running')return;
  const values=new FormData(form);
  phase='graded';freeze(true);play.hidden=true;
  let total=0;
  for(const [j,key] of keys.entries()){
   const n=j+1,v=values.get('q'+n),right=v===String(key);total+=Number(right);
   document.querySelector('[data-verdict="'+n+'"]').textContent=v===null?'未解答。':right?'正解。':'不正解。';
   get('review-'+n).hidden=false;
  }
  status.textContent='4問の放送が終わりました。';
  score.textContent='正解：'+total+'/4問　得点：'+(total*4)+'/16点';score.hidden=false;
  document.body.classList.add('graded');
 });
 addEventListener('pagehide',()=>{
  if(!['loading','running'].includes(phase))return;
  ++serial;phase='parked';freeze(true);audio.pause();
  play.hidden=false;play.disabled=false;play.textContent='放送を再開する';
  status.textContent='移動前の位置で一時停止しています。';
 });
})();
