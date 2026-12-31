'use strict';
for (const form of document.querySelectorAll('form')) {
 const items=[...form.querySelectorAll('fieldset')];
 const inputs=items.map(group=>[...group.querySelectorAll('input[type=radio]')]);
 const status=form.querySelector('[role=status]');
 const historyEnabled=form.dataset.gradeHistory==='v1';
 const historyKey='alphaToeicP34GradeV1';
 const item=historyEnabled?JSON.stringify([location.pathname,document.querySelector('#audio')?.getAttribute('src'),items.map((group,i)=>[group.dataset.key,group.querySelector('legend')?.textContent,inputs[i].map(input=>[input.value,input.parentElement.textContent.trim()])])]):'';
 function setHistoryGrade(record){
  if(!historyEnabled)return;
  try{
   const state={...(history.state||{})};
   if(record)state[historyKey]=record;
   else if(Object.hasOwn(state,historyKey))delete state[historyKey];
   else return;
   history.replaceState(state,'');
  }catch{/* Native grading remains available if history is unavailable. */}
 }
 const review=document.querySelector('#review');
 review?.addEventListener('toggle',()=>{
  const saved=history.state?.[historyKey];
  if(!review.hidden && saved?.item===item && Array.isArray(saved.choices))setHistoryGrade({...saved,open:review.open});
 });
 function render(chosen){
  let score=0,attempted=0;
  items.forEach((group,i)=>{
   const result=group.querySelector('.result');
   if(chosen[i]===null) {result.hidden=true;return;}
   attempted++;
   const good=chosen[i]===group.dataset.key;
   if(good) score++;
   result.hidden=false;result.textContent=good?'正解です。':'不正解です。正解：'+String.fromCharCode(65+Number(group.dataset.key));
  });
  status.textContent=`正解：${score}/${attempted}問（全${items.length}問）`;
  const review=document.querySelector('#review');if(review&&attempted===items.length)review.hidden=false;
 }
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const chosen=items.map(group=>group.querySelector('input:checked')?.value??null);
  if(!chosen.some(value=>value!==null)){status.textContent='選択肢を選んでください。';return;}
  render(chosen);
  setHistoryGrade({item,choices:chosen,open:!!review?.open});
 });
 form.addEventListener('change',()=>{
  setHistoryGrade(null);
  for(const r of form.querySelectorAll('.result'))r.hidden=true;
  const review=document.querySelector('#review');if(review){review.hidden=true;review.open=false;}
  status.textContent='';
 });
 if(historyEnabled){
  const prior=history.state?.[historyKey],choices=prior?.choices;
  const returning=performance.getEntriesByType('navigation')[0]?.type==='back_forward';
  if(returning && prior?.item===item && Array.isArray(choices) && choices.length===items.length &&
     choices.some(value=>value!==null) && choices.every((value,i)=>value===null||inputs[i].some(input=>input.value===value))){
   inputs.forEach((group,i)=>group.forEach(input=>input.checked=input.value===choices[i]));
   render(choices);
   if(review&&!review.hidden)review.open=prior.open===true;
   form.dataset.historyGradeRestored='true';
  }else setHistoryGrade(null);
 }
}
