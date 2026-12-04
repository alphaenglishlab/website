
'use strict';
(function (root) {
  function tokens(value) {
    return value.normalize('NFKC').replace(/[’‘ʼ]/gu, "'")
      .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) || [];
  }
  function align(reference, input) {
    const gold = tokens(reference), answer = tokens(input);
    // Treat the unambiguous missing apostrophe in wasn't as typography, not lost negation.
    const scoreKey = x => x.toLowerCase() === 'wasnt' ? "wasn't" : x.toLowerCase();
    const a = gold.map(scoreKey), b = answer.map(scoreKey);
    const rows = a.length + 1, cols = b.length + 1;
    const cost = Array.from({ length: rows }, () => new Uint16Array(cols));
    for (let i = 1; i < rows; ++i) cost[i][0] = i;
    for (let j = 1; j < cols; ++j) cost[0][j] = j;
    for (let i = 1; i < rows; ++i) for (let j = 1; j < cols; ++j) {
      cost[i][j] = Math.min(cost[i-1][j] + 1, cost[i][j-1] + 1,
        cost[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    }
    const ops = [];
    let i = a.length, j = b.length;
    const errors = cost[i][j];
    while (i || j) {
      if (i && j && a[i-1] === b[j-1] && cost[i][j] === cost[i-1][j-1]) {
        ops.push({ type: 'match', expected: gold[--i], actual: answer[--j] });
      } else if (i && j && cost[i][j] === cost[i-1][j-1] + 1) {
        ops.push({ type: 'replace', expected: gold[--i], actual: answer[--j] });
      } else if (i && cost[i][j] === cost[i-1][j] + 1) {
        ops.push({ type: 'missing', expected: gold[--i] });
      } else {
        ops.push({ type: 'extra', actual: answer[--j] });
      }
    }
    return { ops: ops.reverse(), errors, words: a.length,
      score: a.length ? Math.max(0, Math.round(100 * (a.length - errors) / a.length)) : 0 };
  }
  function playbackAllowed(mode, used, playing, ready) {
    return Boolean(ready && !playing && (mode === 'practice' || used === 0));
  }
  const api = { tokens, align, playbackAllowed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DictationGrade = api;
})(typeof globalThis === 'undefined' ? this : globalThis);


window.AlphaDictation=[{"id":"3-01","level":"3","text":"Ben went to the library after school to return a book. It started raining while he was there, so he called his mom and asked her to pick him up.","translation":"ベンは放課後、本を返しに図書館へ行きました。図書館にいる間に雨が降り始めたので、お母さんに電話して迎えに来てくれるよう頼みました。","note":"while he was there の there は図書館を指します。pick him up は「彼を迎えに行く」という意味です。","audio":{"path":"audio/3-01.mp3"},"words":30},{"id":"3-02","level":"3","text":"Mia usually walks to school with her sister. On Friday, their dad drove them because they had to take two big boxes to school for the festival. One was full of books.","translation":"ミアはふだん、姉妹と歩いて学校へ行きます。金曜日は、お祭りのために大きな箱を二つ学校に持っていかなければならなかったので、お父さんが二人を車で送りました。箱の一つには本がぎっしり入っていました。","note":"drove them は「二人を車で送った」という意味です。One は前に出てきた二つの箱のうち一つを指します。","audio":{"path":"audio/3-02.mp3"},"words":32},{"id":"3-03","level":"3","text":"Last Saturday, Noah wanted to make sandwiches for his family, but there wasn't any bread at home. He found some rice and eggs instead, so he made fried rice for lunch.","translation":"先週の土曜日、ノアは家族にサンドイッチを作ろうと思いましたが、家にパンがありませんでした。代わりにごはんと卵があったので、昼食にチャーハンを作りました。","note":"there wasn't any bread の wasn't を落とすと意味が逆になります。instead は「その代わりに」です。","audio":{"path":"audio/3-03.mp3"},"words":31}];
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const items = window.AlphaDictation || [];
  const audio = $('audio'), answer = $('answer');
  const storeKey = 'alpha-eiken-dictation-private-p3-preview-v1';
  let saved = Object.create(null), storageOk = true;
  try {
    const loaded = JSON.parse(localStorage.getItem(storeKey) || '{}');
    if (loaded && typeof loaded === 'object' && !Array.isArray(loaded)) saved = loaded;
  } catch { storageOk = false; }
  if (!storageOk) document.querySelector('footer p').textContent = 'このブラウザでは学習履歴を保存できません。';
  let current, mode = 'practice', used = 0, active = false, remaining = 0, timer, ticket = 0, ready = false, sessionError = false;
  const progress = () => {
    const data = saved[current.id];
    return data && typeof data === 'object' ? data : {};
  };
  function save(patch) {
    saved[current.id] = { ...progress(), ...patch };
    if (storageOk) {
      try { localStorage.setItem(storeKey, JSON.stringify(saved)); } catch {
        storageOk = false;
        document.querySelector('footer p').textContent = 'このブラウザでは学習履歴を保存できません。';
      }
    }
  }
  function record() {
    const p = progress();
    $('record').textContent = p.attempts ? '採点済み：' + p.attempts + '回｜最高：' + p.best + '%' : 'まだ採点していません。';
  }
  function playbackAllowed() {
    return ready && !sessionError && !active && (mode === 'practice' || used < maxPlays());
  }
  function maxPlays() { return mode === 'part3' ? 2 : 1; }
  function controls() {
    const canPlay = playbackAllowed();
    $('play').disabled = !canPlay;
    $('repeat').disabled = !canPlay || mode !== 'practice';
    $('stop').disabled = !active;
    $('reveal').disabled = mode !== 'practice' || !$('result').hidden;
    if (sessionError) $('audio-status').textContent = '音声の読み込みまたは再生ができませんでした。「新しく挑戦」で再試行できます。';
    else if (!ready) $('audio-status').textContent = 'この問題の音声を読み込めませんでした。';
    else if (active) $('audio-status').textContent = '音声を再生しています。';
    else if (mode !== 'practice' && used >= maxPlays()) $('audio-status').textContent = 'この挑戦の再生は終了しました。';
    else if (mode !== 'practice') $('audio-status').textContent = '残りの再生回数：' + (maxPlays() - used);
    else $('audio-status').textContent = '音声を再生できます。';
  }
  function stop() {
    ++ticket;
    clearTimeout(timer);
    active = false;
    remaining = 0;
    audio.pause();
    try { audio.currentTime = 0; } catch {}
    controls();
  }
  function audioPath(source) {
    return /^audio\/3-0[1-3]\.mp3$/.test(source?.path || '') ? source.path : null;
  }
  function resetAttempt(loadDraft) {
    used = 0;
    sessionError = false;
    stop();
    answer.value = loadDraft && typeof progress().draft === 'string' ? progress().draft.slice(0, 1200) : '';
    if (!loadDraft) save({ draft: '' });
    $('result').hidden = true;
    $('notice').textContent = '';
    record();
    controls();
  }
  function selectItem() {
    stop();
    current = items.find(item => item.id === $('item').value);
    const source = audioPath(current.audio);
    ready = Boolean(source);
    audio.removeAttribute('src');
    if (source) audio.src = source;
    audio.load();
    resetAttempt(true);
  }
  function populateItems() {
    const level = $('level'), select = $('item');
    const choices = items.filter(item => item.level === level.value);
    select.replaceChildren();
    $('result').hidden = true;
    $('mode-selector').hidden = !choices.length;
    $('practice-card').hidden = !choices.length;
    if (!choices.length) {
      stop();
      ready = false;
      current = null;
      audio.removeAttribute('src');
      audio.load();
      select.add(new Option('問題はまだありません', ''));
      select.disabled = true;
      $('record').textContent = '';
      $('level-status').textContent = level.selectedOptions[0].textContent.replace('（準備中）', '') + 'の教材は準備中です。今は3級の3問を試せます。';
      return;
    }
    select.disabled = false;
    $('level-status').textContent = '3級の練習問題3問を使えます。';
    choices.forEach((item, i) => select.add(new Option('第' + String(i+1).padStart(2,'0') + '問', item.id)));
    selectItem();
  }
  function playbackFailure() {
    sessionError = true;
    stop();
  }
  async function playOne(first, sequence) {
    try {
      await audio.play();
      if (sequence !== ticket) return;
      ++used;
      controls();
    } catch {
      if (sequence === ticket) playbackFailure();
    }
  }
  function begin(count) {
    if (!playbackAllowed()) return;
    active = true;
    remaining = count - 1;
    const sequence = ++ticket;
    controls();
    return playOne(true, sequence);
  }
  audio.addEventListener('ended', () => {
    if (active && remaining > 0) {
      --remaining;
      const sequence = ticket;
      timer = setTimeout(() => {
        if (!active || sequence !== ticket) return;
        audio.currentTime = 0;
        playOne(false, sequence);
      }, 900);
    } else stop();
  });
  audio.addEventListener('error', () => { if (ready && audio.getAttribute('src')) playbackFailure(); });
  function result(data) {
    $('score').textContent = data ? '一致度：' + data.score + '%' : '正解を表示しています。';
    const counts = { replace:0, missing:0, extra:0 };
    $('diff').replaceChildren();
    if (data) for (const op of data.ops) {
      if (op.type in counts) ++counts[op.type];
      const li = document.createElement('li');
      li.className = op.type;
      li.lang = op.type === 'match' ? 'en' : 'ja';
      li.textContent = op.type === 'match' ? op.actual :
        op.type === 'replace' ? '違い：' + op.actual + ' → ' + op.expected :
          op.type === 'missing' ? '抜け：' + op.expected : '余分：' + op.actual;
      $('diff').append(li);
    }
    $('counts').textContent = data ? '違い ' + counts.replace + '｜抜け ' + counts.missing + '｜余分 ' + counts.extra : '';
    $('correct').textContent = current.text;
    $('translation').textContent = current.translation;
    $('note').textContent = current.note;
    $('result').hidden = false;
    $('result').focus();
    controls();
  }
  $('level').value = items[0]?.level || '3';
  $('level').addEventListener('change', populateItems);
  $('item').addEventListener('change', selectItem);
  document.querySelectorAll('[name=mode]').forEach(input => input.addEventListener('change', event => {
    mode = event.target.value;
    stop(); // Changing modes stops playback, but never grants a second exam playback.
  }));
  $('play').addEventListener('click', () => begin(1));
  $('repeat').addEventListener('click', () => { if (mode === 'practice') begin(2); });
  $('stop').addEventListener('click', stop);
  $('retry').addEventListener('click', () => { resetAttempt(false); answer.focus(); });
  $('reveal').addEventListener('click', () => { if (mode === 'practice' && $('result').hidden) result(null); });
  answer.addEventListener('input', () => { save({ draft: answer.value }); $('notice').textContent = ''; });
  $('attempt').addEventListener('submit', event => {
    event.preventDefault();
    if (!current) return;
    if (!DictationGrade.tokens(answer.value).length) {
      $('notice').textContent = '聞こえた英文を入力してください。';
      answer.focus();
      return;
    }
    const output = DictationGrade.align(current.text, answer.value);
    const p = progress();
    save({ best: Math.max(p.best || 0, output.score), attempts: (Number(p.attempts) || 0) + 1, draft: answer.value });
    record();
    result(output);
  });
  if (items.length) populateItems();
})();


