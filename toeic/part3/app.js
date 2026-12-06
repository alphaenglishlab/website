'use strict';
for (const form of document.querySelectorAll('form')) {
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const items=[...form.querySelectorAll('fieldset')], chosen=items.map(group=>group.querySelector('input:checked'));
  const status=form.querySelector('[role=status]');
  if(!chosen.some(Boolean)){status.textContent='選択肢を選んでください。';return;}
  let score=0,attempted=0;
  items.forEach((group,i)=>{
   const result=group.querySelector('.result');
   if(!chosen[i]) {result.hidden=true;return;}
   attempted++;
   const good=chosen[i].value===group.dataset.key;
   if(good) score++;
   result.hidden=false;result.textContent=good?'正解です。':'不正解です。正解：'+String.fromCharCode(65+Number(group.dataset.key));
  });
  status.textContent=`正解：${score}/${attempted}問（全${items.length}問）`;
  const review=document.querySelector('#review');if(review&&attempted===items.length)review.hidden=false;
 });
 form.addEventListener('change',()=>{
  for(const r of form.querySelectorAll('.result'))r.hidden=true;
  const review=document.querySelector('#review');if(review){review.hidden=true;review.open=false;}
  form.querySelector('[role=status]').textContent='';
 });
}
