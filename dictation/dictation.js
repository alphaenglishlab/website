
'use strict';
(function (root) {
  function tokens(value) {
    return value.normalize('NFKC').replace(/[’‘ʼ]/gu, "'")
      .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) || [];
  }
  function align(reference, input) {
    const gold = tokens(reference), answer = tokens(input);
    // Accept unambiguous missing apostrophes without confusing distinct words.
    const scoreKey = x => {
      const word = x.toLowerCase();
      if (word === 'wasnt') return "wasn't";
      if (word === 'didnt') return "didn't";
      return word;
    };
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
  function exercise(item) {
    if (item.sentenceCount === 1) return { format:'full', parts:[], targets:[item.text] };
    if (!Number.isInteger(item.sentenceCount) || item.sentenceCount < 2 || !Array.isArray(item.blanks) || item.blanks.length < 1)
      throw new Error('Missing exercise format: ' + item.id);
    const parts = [], targets = [];
    let cursor = 0;
    for (const b of item.blanks) {
      if (!Number.isInteger(b.start) || !Number.isInteger(b.end) || b.start < cursor || b.end <= b.start || b.end > item.text.length)
        throw new Error('Invalid blank: ' + item.id);
      parts.push(item.text.slice(cursor,b.start));
      const phrase = item.text.slice(b.start,b.end);
      if (!tokens(phrase).length) throw new Error('Empty blank: ' + item.id);
      targets.push(phrase);
      cursor = b.end;
    }
    parts.push(item.text.slice(cursor));
    return { format:'cloze', parts, targets };
  }
  function gradeBlanks(targets, answers) {
    if (targets.length !== answers.length) throw new Error('Mismatched blank count');
    const fields = targets.map((target,i) => align(target,answers[i]));
    const words = fields.reduce((n,f) => n+f.words,0);
    const errors = fields.reduce((n,f) => n+f.errors,0);
    return { fields, words, errors, score: words ? Math.max(0, Math.round(100*(words-errors)/words)) : 0,
      correct: fields.filter(f => f.errors===0).length };
  }
  const api = { tokens, align, exercise, gradeBlanks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DictationGrade = api;
})(typeof globalThis === 'undefined' ? this : globalThis);


window.AlphaDictation=[{"id":"3-01","level":"3","text":"Ben went to the library after school to return a book. It started raining while he was there, so he called his mom and asked her to pick him up.","translation":"ベンは放課後、本を返しに図書館へ行きました。図書館にいる間に雨が降り始めたので、お母さんに電話して迎えに来てくれるよう頼みました。","note":"while he was there の there は図書館を指します。pick him up は「彼を迎えに行く」という意味です。","audio":{"path":"audio/3-01-levelled.wav"},"words":30,"sentenceCount":2,"blanks":[{"start":40,"end":46,"note":"return a book は「本を返す」。図書館に行った目的を聞き取る箇所です。"},{"start":132,"end":143,"note":"「彼を迎えに行く」。代名詞 him を含めて、pick him up をひとまとまりで聞き取ります。"}]},{"id":"3-02","level":"3","text":"Mia usually walks to school with her sister. On Friday, their dad drove them because they had to take two big boxes to school for the festival. One was full of books.","translation":"ミアはふだん、姉妹と歩いて学校へ行きます。金曜日は、お祭りのために大きな箱を二つ学校に持っていかなければならなかったので、お父さんが二人を車で送りました。箱の一つには本がぎっしり入っていました。","note":"drove them は「二人を車で送った」という意味です。One は前に出てきた二つの箱のうち一つを指します。","audio":{"path":"audio/3-02-levelled.wav"},"words":32,"sentenceCount":3,"blanks":[{"start":4,"end":11,"note":"「ふだんは」。金曜日だけ違う行動をした、という対比の目印です。"},{"start":90,"end":101,"note":"「持っていかなければならなかった」。いつもの登校と違った理由です。"},{"start":152,"end":159,"note":"full of books は「本でいっぱい」。of を含めて聞き取ります。"}]},{"id":"3-03","level":"3","text":"Last Saturday, Noah wanted to make sandwiches for his family, but there wasn't any bread at home. He found some rice and eggs instead, so he made fried rice for lunch.","translation":"先週の土曜日、ノアは家族にサンドイッチを作ろうと思いましたが、家にパンがありませんでした。代わりにごはんと卵があったので、昼食にチャーハンを作りました。","note":"there wasn't any bread の wasn't を落とすと意味が逆になります。instead は「その代わりに」です。","audio":{"path":"audio/3-03-levelled.wav"},"words":31,"sentenceCount":2,"blanks":[{"start":72,"end":82,"note":"was not の短縮形に注意。パンが「なかった」という話の転換点です。"},{"start":126,"end":133,"note":"「その代わりに」。最初の予定と、実際に使った材料をつなぐ語です。"},{"start":146,"end":156,"note":"「チャーハン」。予定していた料理と、実際に作った料理を区別します。"}]},{"id":"3-04","text":"Nina takes the bus to school every day. On Tuesday, her bus didn't come, so she had to walk. She met a friend on the way and they walked together.","sentenceCount":3,"blanks":[{"start":60,"end":71},{"start":97,"end":109}],"level":"3","translation":"ニーナは毎日バスで学校に行きます。火曜日はバスが来なかったので、歩いて行かなければなりませんでした。途中で友達に会い、二人で一緒に歩いて行きました。","audio":{"path":"audio/3-04-levelled.wav"},"words":30},{"id":"pre2-01","level":"pre2","text":"Last month, Nina volunteered at a local animal shelter. She expected to spend the afternoon walking dogs, but the weather was too hot. Instead, a staff member showed her how to prepare food for the animals indoors. Nina enjoyed the work so much that she signed up for another shift.","translation":"先月、ニーナは地元の動物保護施設でボランティアをしました。午後は犬を散歩させるつもりでしたが、暑すぎました。代わりに、スタッフが屋内で動物たちの餌を用意する方法を教えてくれました。ニーナは仕事がとても楽しかったので、別のシフトにも申し込みました。","audio":{"path":"audio/pre2-01-levelled.wav"},"words":50,"sentenceCount":4,"blanks":[{"start":60,"end":77},{"start":170,"end":184},{"start":254,"end":267}]},{"text":"For years, the town saw the wetland beside the river as useless land. Drainage channels kept most of it dry, and maintenance crews cut back the reeds before they could spread. When the town restored the wetland, its main objective was to slow the flow of rainwater into the river. The crew blocked some drainage channels and left others open to prevent water from reaching nearby gardens. They also planted native vegetation around shallow pools and created a habitat for amphibians and insects. The first summer, the area still flooded, but the water drained away more slowly than it had before. At first, visitors complained that the path was muddy and that the pools looked untidy. Rather than draining the site again, the town raised part of the footpath and put up signs explaining the project. This allowed people to keep using the area without undoing the changes that made it a wetland.","translation":"町は長年、川沿いの湿地を役に立たない土地とみなしていました。排水路のおかげで湿地の大部分は乾いており、管理作業員はヨシが広がる前に刈り取っていました。町が湿地を再生した主な目的は、雨水が川へ流れ込む勢いを抑えることでした。\n作業員は、近くの庭に水が流れ込まないように、排水路の一部をふさぎ、残りは開けたままにしました。また、浅い池の周りに在来の植物を植え、両生類や昆虫がすめる環境をつくりました。最初の夏も一帯は冠水しましたが、水の引き方は以前よりゆっくりでした。\n当初、訪れた人たちからは、道がぬかるみ、池が手入れされていないように見えるという不満が出ました。そこで町は、再び水を抜く代わりに、歩道の一部をかさ上げし、事業について説明する看板を立てました。こうして、湿地を再生するために施した変更を元に戻さなくても、人々は引き続きその場所を利用できるようになりました。","sentenceCount":9,"id":"pre1-p2-01","level":"pre1","part":2,"partNumber":1,"audio":{"path":"audio/pre1-p2-01-levelled.wav"},"blanks":[{"start":216,"end":242},{"start":325,"end":341},{"start":685,"end":720},{"start":843,"end":870}]},{"id":"2-p1-02","level":"2","part":1,"partNumber":2,"text":"Priya, the town is considering cutting the evening bus service. Have you filled out the survey yet?\nNot yet. I don't ride it myself, but several people on my team rely on it to get home from work.\nCould you forward them the link? The deadline is tomorrow, and only a few passengers have responded so far.\nSure, I'll send it right after our meeting.","words":65,"audio":{"path":"audio/2-p1-02-a3d1c056b51b.wav"},"sentenceCount":7,"blanks":[{"start":19,"end":38},{"start":163,"end":173},{"start":282,"end":303}],"translation":"プリヤ、町が夜のバスの運行を減らすかどうか検討してるんだって。アンケートにはもう答えた？\nまだ。私は乗らないけど、職場のチームには帰宅するのにそのバスを使っている人が何人かいるよ。\nその人たちにリンクを転送してくれる？ 締め切りが明日なのに、乗客からの回答がまだ少ないんだ。\nいいよ。会議が終わったらすぐ送るね。"},{"id":"2-p1-04","level":"2","part":1,"partNumber":4,"text":"Rina, I thought we'd hang the photographs in the main hallway. Is there a reason you moved the display?\nThe afternoon sun shines directly on that wall. It makes the pictures difficult to see, even with the blinds partly closed.\nCould we move them back and close the blinds completely?\nThat would leave the hallway too dark. The smaller room upstairs has lights we can adjust.","words":66,"audio":{"path":"audio/2-p1-04-9f23d24eef89.wav"},"sentenceCount":7,"blanks":[{"start":21,"end":41},{"start":197,"end":226},{"start":296,"end":322}],"translation":"リナ、写真はメインの廊下に飾ると思ってた。展示場所を変えたのはどうして？\nあの壁には午後の日差しが直接当たるの。ブラインドを少し閉めても、写真が見づらいのよ。\n写真を元に戻して、ブラインドを全部閉めたらどう？\nそれだと廊下が暗くなりすぎるよ。上の階の小さい部屋なら、照明の明るさを調節できるの。"},{"id":"2-p2-03","level":"2","text":"A town library offered free computer lessons on weekday mornings, but few people who worked full time could attend. The librarian considered moving all the lessons to Saturday. Before making that decision, she asked the current students about their schedules. Many said weekends were difficult for them, so the library kept one morning class and added an evening class instead of replacing the original program.","words":65,"audio":{"path":"audio/2-p2-03-f8a5600358b3.wav"},"sentenceCount":4,"blanks":[{"start":70,"end":114},{"start":210,"end":258},{"start":369,"end":410}],"translation":"ある町の図書館では平日の午前中に無料のパソコン講座を開いていましたが、フルタイムで働く人はほとんど参加できませんでした。司書はすべての講座を土曜日に移そうかと考えました。決める前に、受講中の人に都合を聞きました。週末は参加しにくいという人が多かったため、図書館は従来の講座をすべて置き換えるのではなく、午前のクラスを一つ残し、夕方のクラスを加えました。","part":2,"partNumber":3}];
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const items = (window.AlphaDictation || []).filter(item => item.id !== 'pre1-p2-01'); // withdrawn; keep prior history/data intact
  const audio = $('audio'), answer = $('answer');
  // Continuous practice is separate from the existing exactly-two-play mode.
  // Place the switch beside speed and seek, not as another play button.
  const loopButton = document.createElement('button');
  loopButton.type = 'button';
  loopButton.id = 'loop-playback';
  loopButton.className = 'muted';
  const loopRow = document.querySelector('#practice-card .listening-controls .lc-row');
  (loopRow || $('stop').parentElement).append(loopButton);
  const storeKey = 'alpha-eiken-dictation-private-p3-preview-v1';
  let current, activeExercise, blankFields = [], active = false, remaining = 0, timer, ticket = 0, ready = false, sessionError = false, stopping = false, repeatSession = false;
  let exerciseReady = false;
  const attemptKey = () => current.id + (activeExercise.format === 'cloze' ? ':cloze:v1' : ':full:v1');
  const itemKey = key => storeKey + ':item:' + key;
  const saved = Object.create(null);
  // A submitted review is restored only for the same draft and current exercise.
  // Recompute diagnostics instead of persisting scores or HTML.
  let displayedGradeKey = null;
  const matches = (a,b) => Array.isArray(a) && a.length === b.length &&
    a.every((value,i) => typeof value === 'string' && value === b[i]);
  function makeReview(draft) {
    return { version:1, text:current.text, targets:activeExercise.targets, draft:draft.slice() };
  }
  function gradeDraft(draft) {
    return activeExercise.format==='cloze'
      ? DictationGrade.gradeBlanks(activeExercise.targets,draft)
      : DictationGrade.align(current.text,draft[0]);
  }
  function restoreGradedReview() {
    const p = progress(), review = p.submittedReview, draft = readAnswers();
    if (!review || review.version !== 1 || review.text !== current.text ||
        !matches(review.targets,activeExercise.targets) || !matches(p.draft,draft) || !matches(review.draft,draft)) return;
    result(gradeDraft(draft), false);
  }
  let storageOk = true;
  function storageUnavailable() {
    storageOk = false;
    document.querySelector('footer p').textContent = 'このブラウザでは学習履歴を保存できません。';
  }
  function storedObject(key) {
    let raw;
    try { raw = localStorage.getItem(key); } catch {
      storageUnavailable();
      return null;
    }
    if (raw === null) return null;
    try {
      const value = JSON.parse(raw);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch { return null; }
  }
  const progress = () => {
    const key = attemptKey();
    if (storageOk) {
      const own = storedObject(itemKey(key));
      if (own) return own;
      // Keep the old combined record available to items that have not been saved in this version.
      const prior = storageOk ? storedObject(storeKey)?.[key] : null;
      if (prior && typeof prior === 'object' && !Array.isArray(prior)) return prior;
    }
    return saved[key] || {};
  };
  function save(patch, previous = progress()) {
    const key = attemptKey();
    const next = { ...previous, ...patch };
    saved[key] = next;
    if (storageOk) {
      try { localStorage.setItem(itemKey(key), JSON.stringify(next)); } catch { storageUnavailable(); }
    }
  }
  function record() {
    const p = progress();
    $('record').textContent = p.attempts ? '採点済み：' + p.attempts + '回｜最高：' + p.best + '%' : 'まだ採点していません。';
  }
  function playbackAllowed() {
    return ready && !active;
  }
  function controls() {
    const canPlay = playbackAllowed();
    $('play').disabled = !canPlay;
    $('repeat').disabled = !canPlay;
    $('stop').disabled = !active || stopping;
    loopButton.disabled = !ready || stopping || repeatSession;
    loopButton.setAttribute('aria-pressed', String(audio.loop));
    loopButton.textContent = 'ループ再生：' + (audio.loop ? 'オン' : 'オフ');
    $('grade').disabled = $('retry').disabled = !exerciseReady;
    $('reveal').disabled = !exerciseReady || !$('result').hidden;
    $('next-question').disabled = !exerciseReady || $('result').hidden;
    if (sessionError) $('audio-status').textContent = '音声を再生できませんでした。接続を確認して、再生ボタンを押してください。';
    else if (!ready) $('audio-status').textContent = 'この問題の音声を読み込めませんでした。';
    else if (active) $('audio-status').textContent = '音声を再生しています。';
    else $('audio-status').textContent = '音声を再生できます。';
  }
  function stop(smooth = false) {
    if (smooth && stopping) return;
    const sequence = ++ticket;
    clearTimeout(timer);
    remaining = 0;
    const finish = () => {
      if (sequence !== ticket) return;
      active = stopping = repeatSession = false;
      try { audio.currentTime = 0; } catch {}
      controls();
    };
    if (smooth && !audio.paused && typeof audio.alphaPauseSmooth === 'function') {
      stopping = true;
      controls();
      audio.alphaPauseSmooth(finish);
    } else {
      audio.pause();
      finish();
    }
  }
  function audioPath(source) {
    const extra = ["audio/2-p1-02-a3d1c056b51b.wav", "audio/2-p1-04-9f23d24eef89.wav", "audio/2-p2-03-f8a5600358b3.wav"];
    if (extra.includes(source?.path)) return source.path;
    return /^audio\/(?:3-0[1-4]|pre2-01|pre1-p2-01)-levelled\.wav$/.test(source?.path || '') ? source.path : null;
  }
  function fields() { return activeExercise.format === 'cloze' ? blankFields : [answer]; }
  function readAnswers() { return fields().map(input => input.value); }
  function focusFirst() { fields()[0]?.focus(); }
  function renderExercise() {
    const cloze = activeExercise.format === 'cloze', passage = $('cloze-passage');
    $('full-input').hidden = cloze;
    $('cloze-input').hidden = !cloze;
    answer.disabled = cloze;
    blankFields = [];
    passage.replaceChildren();
    $('format-aid').textContent = cloze
      ? '空欄 ' + activeExercise.targets.length + 'か所だけ入力します。音声は英文全体が流れます。'
      : '聞こえた一文をすべて入力します。';
    if (!cloze) return;
    activeExercise.targets.forEach((_,i) => {
      passage.append(document.createTextNode(activeExercise.parts[i]));
      const box = document.createElement('span'), label = document.createElement('label'), field = document.createElement('input');
      box.className = 'blank';
      field.id = 'blank-' + (i+1);
      label.htmlFor = field.id;
      label.textContent = '空欄 ' + (i+1);
      label.lang = 'ja';
      field.type = 'text';
      field.lang = 'en';
      field.maxLength = 120;
      field.spellcheck = false;
      field.autocomplete = 'off';
      field.autocapitalize = 'off';
      field.setAttribute('autocorrect','off');
      field.enterKeyHint = i+1<activeExercise.targets.length ? 'next' : 'done';
      field.setAttribute('aria-describedby','grading-info');
      field.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        if (i+1<activeExercise.targets.length) blankFields[i+1]?.focus();
        else $('attempt').requestSubmit();
      });
      box.append(label,field);
      passage.append(box);
      blankFields.push(field);
    });
    passage.append(document.createTextNode(activeExercise.parts.at(-1)));
  }
  function resetAttempt(loadDraft) {
    sessionError = false;
    stop();
    const draft = loadDraft && Array.isArray(progress().draft) ? progress().draft : [];
    fields().forEach((input,i) => { input.value = typeof draft[i] === 'string' ? draft[i].slice(0,input.maxLength) : ''; });
    if (!loadDraft) {
      save({ draft: [], submittedReview: null });
    }
    displayedGradeKey = null;
    $('result').hidden = true;
    $('notice').textContent = '';
    record();
    if (loadDraft) restoreGradedReview();
    controls();
  }
  const selector = $('item'), picker = $('question-picker'), nextButton = $('next-question');
  const gradeText = option => option.textContent.replace(/（[^）]*）/g, '');
  const currentOption = () => selector.options[selector.selectedIndex];
  function syncPicker() {
    for (const b of picker.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === selector.value));
    $('current-question').textContent = currentOption()?.textContent || '';
    nextButton.textContent = selector.selectedIndex + 1 < selector.options.length ? '次の問題へ' : '問題選択へ戻る';
  }
  function renderPicker(choices) {
    picker.replaceChildren();
    picker.hidden = !choices.length;
    let row, lastPart;
    choices.forEach((item, i) => {
      const part = item.level==='2' ? item.part : null;
      if (!row || lastPart !== part) {
        if (part) {
          const groupTitle = document.createElement('p');
          groupTitle.className='picker-part';
          groupTitle.textContent='第'+part+'部';
          picker.append(groupTitle);
        }
        row = document.createElement('div');
        row.className = 'picker-row';
        picker.append(row);
        lastPart=part;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.value = item.id;
      b.textContent = '第'+(part ? item.partNumber : i+1)+'問';
      if(part) b.setAttribute('aria-label', '第'+part+'部・'+b.textContent);
      row.append(b);
    });
  }
  picker.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.value === current?.id) return;
    selector.value = button.value;
    selectItem();
  });
  nextButton.addEventListener('click', () => {
    if (selector.selectedIndex + 1 < selector.options.length) {
      selector.selectedIndex++;
      selectItem();
      $('play-title').focus();
    } else {
      picker.querySelector('[aria-pressed="true"]')?.focus();
    }
  });
  function selectItem() {
    exerciseReady = false;
    stop();
    audio.loop = false;
    current = items.find(item => item.id === $('item').value);
    activeExercise = DictationGrade.exercise(current);
    renderExercise();
    const source = audioPath(current.audio);
    ready = Boolean(source);
    audio.removeAttribute('src');
    if (source) audio.src = source;
    audio.load();
    resetAttempt(true);
    syncPicker();
    exerciseReady = true;
    controls();
  }
  function populateItems() {
    const level = $('level'), select = $('item');
    const choices = items.filter(item => item.level === level.value);
    select.replaceChildren();
    $('result').hidden = true;
    $('practice-card').hidden = !choices.length;
    renderPicker(choices);
    if (!choices.length) {
      exerciseReady = false;
      ready = false;
      audio.loop = false;
      stop();
      current = null;
      audio.removeAttribute('src');
      audio.load();
      select.add(new Option('問題はまだありません', ''));
      select.disabled = true;
      $('record').textContent = '';
      const available = [...level.options].filter(option => items.some(item => item.level === option.value)).map(gradeText);
      $('level-status').textContent = items.length
        ? gradeText(level.selectedOptions[0]) + 'の教材は準備中です。公開中：' + available.join('・') + '。'
        : '教材を読み込めませんでした。ページを再読み込みしてお試しください。';
      return;
    }
    select.disabled = false;
    $('level-status').textContent = gradeText(level.selectedOptions[0]) + 'の問題が' + choices.length + '問あります。';
    choices.forEach((item, i) => select.add(new Option(item.level==='2' ? '第'+item.part+'部・第'+item.partNumber+'問' : '第' + (i+1) + '問', item.id)));
    selectItem();
  }
  function playbackFailure() {
    sessionError = true;
    stop();
  }
  async function playOne(sequence) {
    try {
      await audio.play();
      if (sequence !== ticket) return;
      controls();
    } catch {
      if (sequence === ticket) playbackFailure();
    }
  }
  function begin(count) {
    if (!playbackAllowed()) return;
    sessionError = false;
    // A failed media resource remains failed until its selection is reset.
    if (audio.error) audio.load();
    active = true;
    repeatSession = count === 2;
    if (repeatSession) {
      audio.loop = false;
      // Two-play practice means two complete passes, even after a paused seek.
      audio.currentTime = 0;
    }
    remaining = count - 1;
    const sequence = ++ticket;
    controls();
    return playOne(sequence);
  }
  // A two-play session must not fire its second play after a history restore.
  // Keep the exercise/answer and media position, but discard session timers.
  window.addEventListener('pagehide', () => {
    ++ticket;
    clearTimeout(timer);
    remaining = 0;
    active = stopping = repeatSession = false;
    audio.loop = false;
  });
  window.addEventListener('pageshow', () => {
    // A fresh history entry can restore the hidden selector after initialization.
    if (current && selector.value !== current.id && items.some(item => item.id === selector.value && item.level === $('level').value)) selectItem();
    else controls();
  });
  audio.addEventListener('ended', () => {
    if (!active) return;
    if (remaining > 0) {
      --remaining;
      const sequence = ticket;
      timer = setTimeout(() => {
        if (!active || sequence !== ticket) return;
        audio.currentTime = 0;
        playOne(sequence);
      }, 900);
    } else stop();
  });
  audio.addEventListener('error', () => { if (ready && audio.getAttribute('src')) playbackFailure(); });
  // Mark the English runs in otherwise Japanese review messages.
  function reviewEnglish(value, entered = false) {
    const span = document.createElement('span');
    span.lang = entered && !/^[\p{Script=Latin}\p{N}']+$/u.test(value) ? '' : 'en';
    span.textContent = value;
    return span;
  }
  function showBlankAnswers(data) {
    const review=$('blank-review'), list=$('blank-responses');
    const cloze=activeExercise.format==='cloze';
    review.hidden=!cloze;
    list.replaceChildren();
    if(!cloze) return;
    activeExercise.targets.forEach((target,i) => {
      const row=document.createElement('li'), label=document.createElement('strong');
      const f=data?.fields[i];
      label.append('空欄 '+(i+1)+'：', reviewEnglish(target));
      row.append(label);
      if(f){
        const status=document.createElement('p');
        const ops=f.ops.filter(x=>x.type!=='match');
        if (!ops.length) status.textContent='正解';
        ops.forEach((op,index)=>{
          if(index) status.append(' / ');
          if(op.type==='replace') status.append('違い：',reviewEnglish(op.actual,true),' → ',reviewEnglish(op.expected));
          else if(op.type==='missing') status.append('抜け：',reviewEnglish(op.expected));
          else status.append('余分：',reviewEnglish(op.actual,true));
        });
        row.append(status);
      }
      list.append(row);
    });
  }
  function result(data, focus = true) {
    displayedGradeKey = data ? attemptKey() : null;
    const cloze=activeExercise.format==='cloze';
    showBlankAnswers(data);
    $('score').textContent = data ? '一致度：' + data.score + '%' : '正解を表示しています。';
    const counts = { replace:0, missing:0, extra:0 };
    $('diff').replaceChildren();
    if (data) for (const op of cloze ? data.fields.flatMap(f=>f.ops) : data.ops) {
      if (op.type in counts) ++counts[op.type];
      if (cloze) continue;
      const li = document.createElement('li');
      li.className = op.type;
      li.lang = op.type === 'match' ? 'en' : 'ja';
      li.textContent = op.type === 'match' ? op.actual :
        op.type === 'replace' ? '違い：' + op.actual + ' → ' + op.expected :
          op.type === 'missing' ? '抜け：' + op.expected : '余分：' + op.actual;
      $('diff').append(li);
    }
    $('counts').textContent = data ? (cloze ? data.correct + '/' + data.fields.length + 'か所正解｜' : '') + '違い ' + counts.replace + '｜抜け ' + counts.missing + '｜余分 ' + counts.extra : '';
    $('correct').textContent = current.text;
    const ja = typeof current.translation === 'string' ? current.translation.trim() : '';
    $('translation').textContent = ja ? '（' + ja + '）' : '';
    $('translation-panel').hidden = !ja;
    $('result').hidden = false;
    if (focus) $('result').focus();
    controls();
  }
  const requestedLevel = new URLSearchParams(location.search).get('grade');
  $('level').value = [...$('level').options].some(option => option.value === requestedLevel)
    ? requestedLevel : (items[0]?.level || '3');
  $('level').addEventListener('change', populateItems);
  $('item').addEventListener('change', selectItem);
  $('play').addEventListener('click', () => begin(1));
  $('repeat').addEventListener('click', () => begin(2));
  $('stop').addEventListener('click', () => stop(true));
  loopButton.addEventListener('click', () => {
    if (loopButton.disabled) return;
    audio.loop = !audio.loop;
    controls();
  });
  $('retry').addEventListener('click', () => { resetAttempt(false); focusFirst(); });
  $('reveal').addEventListener('click', () => { if ($('result').hidden) result(null); });
  window.addEventListener('storage', event => {
    if (storageOk && current && (event.key === itemKey(attemptKey()) || event.key === storeKey)) record();
  });
  $('attempt').addEventListener('input', () => {
    if (current) {
      if (displayedGradeKey === attemptKey() && !$('result').hidden) {
        // Keep the already revealed reference, but never show stale answer diagnostics.
        result(null, false);
        $('score').textContent = '入力を変更しました。もう一度採点してください。';
      }
      save({ draft: readAnswers(), submittedReview: null });
    }
    $('notice').textContent = '';
  });
  $('attempt').addEventListener('submit', event => {
    event.preventDefault();
    if (!current) return;
    const drafts=readAnswers();
    const output = gradeDraft(drafts);
    const p = progress();
    save({ best: Math.max(p.best || 0, output.score), attempts: (Number(p.attempts) || 0) + 1, draft: drafts, submittedReview: makeReview(drafts) }, p);
    record();
    result(output);
  });
  populateItems();
})();


