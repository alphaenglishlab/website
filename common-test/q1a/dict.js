'use strict';
(()=>{
const $=x=>document.getElementById(x), audio=$('audio');
let active=null,fields=[],draftKey='',hasCurrentGrade=false;
let nextQuestion=null,waitingToSwitch=false;
const raw=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
function save(){try{localStorage.setItem(draftKey,JSON.stringify(fields.map(x=>x.value)))}catch{}}
function clearDiagnosis(){
 const list=$('diagnosis-list');list.replaceChildren();list.hidden=true;
 fields.forEach(f=>f.removeAttribute('aria-invalid'));
}
function showDiagnosis(result){
 const list=$('diagnosis-list'),cloze=active.blanks.length>0;
 (result.fields||[result]).forEach((group,i)=>{
  if(group.errors)fields[i].setAttribute('aria-invalid','true');
  for(const op of group.ops){
   if(op.type==='match')continue;
   const li=document.createElement('li');
   const detail=op.type==='replace'?'入力「'+op.actual+'」 → 正解「'+op.expected+'」':
    op.type==='missing'?'抜けた語「'+op.expected+'」':'余分な語「'+op.actual+'」';
   li.textContent=(cloze?'空欄'+(i+1)+'：':'')+detail;
   list.append(li);
  }
 });
 list.hidden=!list.children.length;
}
function onInput(){
 save();
 clearDiagnosis();
 if(!hasCurrentGrade)return;
 hasCurrentGrade=false;
 $('score').textContent='解答を変更しました。もう一度採点できます。';
}
function activate(item){
 if(active)save();clearDiagnosis();audio.pause();audio.src='dict-'+item.n+'.wav';
 active=item;draftKey='private-dnc-q1a-draft-'+item.n;
 const holder=$('inputs');holder.replaceChildren();fields=[];let start=0;
 const add=(kind,i)=>{
  const f=document.createElement(kind);f.setAttribute('aria-label',kind==='textarea'?'英文全体':'空欄'+(i+1));
  f.autocomplete='off';f.spellcheck=false;holder.append(f);fields.push(f);f.addEventListener('input',onInput);
 };
 if(item.blanks.length)item.blanks.forEach((s,i)=>{const at=item.en.indexOf(s,start);holder.append(document.createTextNode(item.en.slice(start,at)));add('input',i);fields[i].type='text';start=at+s.length;if(i===item.blanks.length-1)holder.append(document.createTextNode(item.en.slice(start)));});
 else add('textarea',0);
 raw(draftKey).forEach((v,i)=>{if(fields[i]&&typeof v==='string')fields[i].value=v;});
 $('instructions').textContent=item.blanks.length?'空欄に入る英語を入力してください。':'聞こえた英文をすべて入力してください。';
 hasCurrentGrade=false;$('score').textContent='';$('review').hidden=true;$('review').open=false;
 document.querySelectorAll('#choices button').forEach(b=>b.removeAttribute('aria-current'));
 $('choice-'+item.n).setAttribute('aria-current','true');
}
// Keep the outgoing source until the player's existing quiet pause completes.
function chooseQuestion(item){
 nextQuestion=item;
 if(waitingToSwitch)return;
 const apply=()=>{
  if(!nextQuestion||!audio.paused)return;
  audio.removeEventListener('pause',apply);
  const target=nextQuestion;
  nextQuestion=null;waitingToSwitch=false;
  activate(target);
 };
 if(audio.paused||typeof audio.alphaPauseSmooth!=='function'){
  if(!audio.paused)audio.pause();
  apply();return;
 }
 waitingToSwitch=true;
 // Also handle a Stop transition that's already in progress.
 audio.addEventListener('pause',apply);
 audio.alphaPauseSmooth(apply);
}
ITEMS.forEach(q=>{const b=document.createElement('button');b.type='button';b.id='choice-'+q.n;b.textContent='問'+q.n;b.onclick=()=>chooseQuestion(q);$('choices').append(b)});
$('play').onclick=async()=>{try{audio.currentTime=0;await audio.play()}catch{$('score').textContent='再生できませんでした。'}};
$('grade').onclick=()=>{
 if(!fields.some(f=>DictationGrade.tokens(f.value).length)){$('score').textContent='聞こえた英語を入力してください。';fields[0].focus();return}
 const values=fields.map(x=>x.value);
 const r=active.blanks.length?DictationGrade.gradeBlanks(active.blanks,values):DictationGrade.align(active.en,values[0]);
 clearDiagnosis();showDiagnosis(r);
 hasCurrentGrade=true;$('score').textContent='正答率：'+r.score+'%';$('en').textContent=active.en;$('ja').textContent='（'+active.ja+'）';
 $('review').hidden=false;save();
};
activate(ITEMS[0]);
})();
