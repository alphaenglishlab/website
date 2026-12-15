
'use strict';
(function (root) {
  function tokens(value) {
    return value.normalize('NFKC').replace(/[’‘ʼ]/gu, "'")
      .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) || [];
  }
  function align(reference, input) {
    const gold = tokens(reference), answer = tokens(input);
    const a = gold.map(x => x.toLowerCase()), b = answer.map(x => x.toLowerCase());
    // Allow only a missing apostrophe in these contractions, and only when
    // the prompt expects that contraction. Do not equate well with we'll.
    const same = (expected, actual) => expected === actual ||
      (expected === "wasn't" && actual === 'wasnt') ||
      (expected === "there's" && actual === 'theres');
    const rows = a.length + 1, cols = b.length + 1;
    const cost = Array.from({ length: rows }, () => new Uint16Array(cols));
    for (let i = 1; i < rows; ++i) cost[i][0] = i;
    for (let j = 1; j < cols; ++j) cost[0][j] = j;
    for (let i = 1; i < rows; ++i) for (let j = 1; j < cols; ++j) {
      cost[i][j] = Math.min(cost[i-1][j] + 1, cost[i][j-1] + 1,
        cost[i-1][j-1] + (same(a[i-1], b[j-1]) ? 0 : 1));
    }
    const ops = [];
    let i = a.length, j = b.length;
    const errors = cost[i][j];
    while (i || j) {
      if (i && j && same(a[i-1], b[j-1]) && cost[i][j] === cost[i-1][j-1]) {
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
