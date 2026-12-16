'use strict';
const x=[...document.querySelectorAll('input[type=text]')], review=document.querySelector('#review'), result=document.querySelector('form .result'), audio=document.querySelector('audio');
const key='alpha-toeic-p2-dictation:v1:'+document.body.dataset.item;
const norm=s=>(s.normalize('NFKC').toLowerCase().replace(/’/g,"'").match(/[a-z]+(?:[-'][a-z]+)*|[0-9]+/g)||[]).join(' ');
let last;
try{last=JSON.parse(localStorage.getItem(key)||'null');}catch{}
if(Array.isArray(last)&&last.length===keys.length)x.forEach((input,i)=>{input.value=String(last[i]);});
const status=(i,text)=>{document.querySelector('#f'+(i+1)).textContent=text;};
x.forEach(input=>input.addEventListener('input',()=>{
 x.forEach((field,i)=>{field.removeAttribute('aria-invalid');status(i,'');});
 result.textContent=review.hidden?'':'解答を変更しました。もう一度採点できます。';
 try{localStorage.setItem(key,JSON.stringify(x.map(j=>j.value)));}catch{}
}));
document.querySelector('form').addEventListener('submit',e=>{
 e.preventDefault();
 if(x.every(input=>!norm(input.value))){result.textContent='聞き取った語を入力してください。';return;}
 let n=0;
 x.forEach((input,i)=>{const ok=norm(input.value)===norm(keys[i]);if(ok)n++;input.setAttribute('aria-invalid',String(!ok));status(i,ok?'正解':'要確認');});
 result.textContent=n+' / '+keys.length+' 正解';review.hidden=false;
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
