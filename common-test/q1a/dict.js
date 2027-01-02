'use strict';
(()=>{
const $=x=>document.getElementById(x), audio=$('audio');
let active=null,fields=[],draftKey='',hasCurrentGrade=false;
let nextQuestion=null,waitingToSwitch=false;
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
const raw=(key)=>{const v=read(key);return Array.isArray(v)?v:[]};
const values=()=>fields.map(x=>x.value);
const gradeKey=()=>draftKey+':submitted:v1';
const matches=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>typeof v==='string'&&v===b[i]);
function clearSubmitted(){try{localStorage.removeItem(gradeKey())}catch{}}
function persistSubmitted(draft){const review={version:1,en:active.en,blanks:active.blanks,draft};try{localStorage.setItem(gradeKey(),JSON.stringify(review))}catch{}}
function restoreSubmitted(){
 const draft=values(), review=read(gradeKey());
 if(review&&review.version===1&&review.en===active.en&&matches(review.blanks,active.blanks)&&matches(read(draftKey),draft)&&matches(review.draft,draft))renderGrade(draft);
}
function save(){try{localStorage.setItem(draftKey,JSON.stringify(values()))}catch{}}
function clearDiagnosis(){
 const list=$('diagnosis-list');list.replaceChildren();list.hidden=true;
 fields.forEach(f=>f.removeAttribute('aria-invalid'));
}
function diagnosisWord(word,expected=false){
 const span=document.createElement('span');
 const latin=/\p{Script=Latin}/u.test(word)&&!Array.from(word).some(c=>/\p{L}/u.test(c)&&! /\p{Script=Latin}/u.test(c));
 span.lang=expected||latin?'en':'';
 span.textContent=word;return span;
}
function showDiagnosis(result){
 const list=$('diagnosis-list'),cloze=active.blanks.length>0;
 (result.fields||[result]).forEach((group,i)=>{
  if(group.errors)fields[i].setAttribute('aria-invalid','true');
  if(!DictationGrade.tokens(fields[i].value).length){
   const li=document.createElement('li');
   li.textContent=(cloze?'空欄'+(i+1)+'：':'')+'未入力';
   list.append(li);return;
  }
  for(const op of group.ops){
   if(op.type==='match')continue;
   const li=document.createElement('li');
   li.append(cloze?'空欄'+(i+1)+'：':'');
   if(op.type==='replace')li.append('入力「',diagnosisWord(op.actual),'」 → 正解「',diagnosisWord(op.expected,true),'」');
   else if(op.type==='missing')li.append('抜けた語「',diagnosisWord(op.expected,true),'」');
   else li.append('余分な語「',diagnosisWord(op.actual),'」');
   list.append(li);
  }
 });
 list.hidden=!list.children.length;
}
function onInput(){
 clearSubmitted();save();
 clearDiagnosis();
 if(!hasCurrentGrade)return;
 hasCurrentGrade=false;
 $('review').hidden=true;$('review').open=false;
 $('score').textContent='解答を変更しました。もう一度採点できます。';
}
function activate(item){
 if(active===item)return;
 if(active)save();clearDiagnosis();audio.pause();audio.src='dict-'+item.n+'.wav';
 active=item;const originalKey='private-dnc-q1a-draft-'+item.n;
 draftKey=originalKey+(item.draftVersion?':'+item.draftVersion:'');
 const previous=item.draftVersion?raw(originalKey)[0]:null;
 $('previous-draft').hidden=typeof previous!=='string'||!previous.trim();
 $('previous-draft').open=false;
 $('previous-draft-text').textContent=typeof previous==='string'?previous:'';
 const holder=$('inputs');holder.replaceChildren();fields=[];let start=0;
 const add=(kind,i)=>{
  const f=document.createElement(kind);f.id='dict-input-'+(i+1);f.lang='en';
  const label=document.createElement('label');label.htmlFor=f.id;label.className='dict-sr';label.lang='ja';
  label.textContent=kind==='textarea'?'英文全体':'空欄'+(i+1);holder.append(label);
  f.autocomplete='off';f.spellcheck=false;f.autocapitalize='off';f.setAttribute('autocorrect','off');holder.append(f);fields.push(f);f.addEventListener('input',onInput);
  // Match the Eiken cloze flow without changing full-text textarea Enter/newlines.
  if(kind==='input'){
   f.enterKeyHint=i+1<item.blanks.length?'next':'done';
   f.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.isComposing||event.keyCode===229)return;
    event.preventDefault();
    if(fields[i+1])fields[i+1].focus();
    else $('grade').click();
   });
  }
 };
 if(item.blanks.length)item.blanks.forEach((s,i)=>{const at=item.en.indexOf(s,start);holder.append(document.createTextNode(item.en.slice(start,at)));add('input',i);fields[i].type='text';start=at+s.length;if(i===item.blanks.length-1)holder.append(document.createTextNode(item.en.slice(start)));});
 else add('textarea',0);
 raw(draftKey).forEach((v,i)=>{if(fields[i]&&typeof v==='string')fields[i].value=v;});
 $('instructions').textContent=item.blanks.length?'空欄に入る英語を入力してください。':'聞こえた英文をすべて入力してください。';
 hasCurrentGrade=false;$('score').textContent='';$('review').hidden=true;$('review').open=false;
 $('question-title').textContent='第'+item.n+'問';
 const next=ITEMS[ITEMS.indexOf(item)+1];
 $('next-row').hidden=!next;if(next)$('next-link').href=questionURL(next);
 document.querySelectorAll('#choices a').forEach(b=>b.removeAttribute('aria-current'));
 $('choice-'+item.n).setAttribute('aria-current','page');
 restoreSubmitted();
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
function questionURL(item){
 const u=new URL(location.href);u.searchParams.set('q',item.n);u.hash='';return u.pathname+u.search;
}
function fromURL(){
 const number=new URL(location.href).searchParams.get('q');
 return ITEMS.find(q=>String(q.n)===number)||ITEMS[0];
}
function follow(e,item,moveFocus=false){
 if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 if(fromURL()!==item)history.pushState(null,'',questionURL(item));
 chooseQuestion(item);
 if(moveFocus)$('choice-'+item.n).focus({preventScroll:true});
}
ITEMS.forEach(q=>{
 const a=document.createElement('a');a.id='choice-'+q.n;a.href=questionURL(q);
 a.textContent='第'+q.n+'問';a.onclick=e=>follow(e,q);$('choices').append(a);
});
$('next-link').onclick=e=>{const next=ITEMS[ITEMS.indexOf(active)+1];if(next)follow(e,next,true)};
window.addEventListener('popstate',()=>chooseQuestion(fromURL()));
$('play').onclick=async()=>{try{audio.currentTime=0;await audio.play()}catch{$('score').textContent='再生できませんでした。'}};
function renderGrade(draft){
 const blank=draft.every(v=>!DictationGrade.tokens(v).length);
 const r=active.blanks.length?DictationGrade.gradeBlanks(active.blanks,draft):DictationGrade.align(active.en,draft[0]);
 clearDiagnosis();showDiagnosis(r);
 hasCurrentGrade=true;$('score').textContent='正答率：'+r.score+'%'+(blank?'（未入力）':'');$('en').textContent=active.en;$('ja').textContent='（'+active.ja+'）';
 $('review').hidden=false;if(blank)$('review').open=true;
}
$('grade').onclick=()=>{const draft=values();renderGrade(draft);save();persistSubmitted(draft);};
activate(fromURL());
$('play').disabled=false;
$('grade').disabled=false;
})();
