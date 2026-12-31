'use strict';
const x=[...document.querySelectorAll('input[type=text]')], review=document.querySelector('#review'), result=document.querySelector('form .result'), audio=document.querySelector('audio');
const key='alpha-toeic-p2-dictation:v1:'+document.body.dataset.item;
const gradeKey=key+':submitted:v1';
const norm=s=>(s.normalize('NFKC').toLowerCase().replace(/’/g,"'").match(/[a-z]+(?:[-'][a-z]+)*|[0-9]+/g)||[]).join(' ');
let last;
try{last=JSON.parse(localStorage.getItem(key)||'null');}catch{}
if(Array.isArray(last)&&last.length===keys.length)x.forEach((input,i)=>{input.value=String(last[i]);});
const status=(i,text)=>{document.querySelector('#f'+(i+1)).textContent=text;};
const values=()=>x.map(input=>input.value);
const matches=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>typeof v==='string'&&v===b[i]);
const grade=()=>{
 let n=0;
 x.forEach((input,i)=>{const ok=norm(input.value)===norm(keys[i]);if(ok)n++;input.setAttribute('aria-invalid',String(!ok));status(i,ok?'正解':'要確認');});
 result.textContent=n+' / '+keys.length+' 正解';review.hidden=false;
};
const reviewVersion='review-history-20261231';
const validSubmission=submitted=>submitted&&matches(submitted.answers,keys)&&matches(submitted.inputs,values());
try{
 const submitted=JSON.parse(localStorage.getItem(gradeKey)||'null');
 if(Array.isArray(last)&&matches(last,values())&&validSubmission(submitted)){
  grade();
  review.open=submitted.reviewVersion===reviewVersion&&submitted.reviewOpen===true;
 }
}catch{}
const saveReview=()=>{
 try{
  const submitted=JSON.parse(localStorage.getItem(gradeKey)||'null');
  if(!review.hidden&&validSubmission(submitted)){
   localStorage.setItem(gradeKey,JSON.stringify({...submitted,reviewVersion,reviewOpen:review.open}));
  }
 }catch{}
};
review.addEventListener('toggle',saveReview);
window.addEventListener('pagehide',saveReview);
x.forEach(input=>input.addEventListener('input',()=>{
 x.forEach((field,i)=>{field.removeAttribute('aria-invalid');status(i,'');});
 result.textContent=review.hidden?'':'解答を変更しました。もう一度採点できます。';
 review.open=false;review.hidden=true;
 try{localStorage.removeItem(gradeKey);}catch{}
 try{localStorage.setItem(key,JSON.stringify(values()));}catch{}
}));
const form=document.querySelector('form');
x.forEach((input,i)=>{
 input.enterKeyHint=i<x.length-1?'next':'done';
 input.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.isComposing||event.keyCode===229)return;
  event.preventDefault();
  if(i<x.length-1)x[i+1].focus();
  else form.requestSubmit();
 });
});
form.addEventListener('submit',e=>{
 e.preventDefault();
 grade();
 try{
  localStorage.setItem(key,JSON.stringify(values()));
  localStorage.setItem(gradeKey,JSON.stringify({answers:keys,inputs:values(),reviewVersion,reviewOpen:review.open}));
 }catch{}
});
const button=document.querySelector('#play-body'), playState=document.querySelector('#play-state');
button.addEventListener('click',async()=>{
 if(!audio.paused){if(audio.alphaPauseSmooth)audio.alphaPauseSmooth();else audio.pause();return;}
 try{if(audio.ended)audio.currentTime=0;await audio.play();}
 catch{playState.textContent='再生できませんでした。';}
});
audio.addEventListener('play',()=>{button.textContent='一時停止';playState.textContent='再生中';});
audio.addEventListener('pause',()=>{button.textContent='会話を再生';if(!audio.ended)playState.textContent='一時停止中';});
audio.addEventListener('ended',()=>{button.textContent='会話を再生';playState.textContent='再生が終了しました。';});
window.addEventListener('pagehide',()=>audio.pause());
x.forEach(input=>{input.disabled=false;});
form.querySelector('button[type=submit]').disabled=false;
button.disabled=false;
