const keys = ["before Dana gets back", "Her deputy can sign it"];
// Preserve the old exercise and any saved grade under its original storage key.
// Copy input as typed; never auto-fill previously visible words or migrate a grade.
(() => {
  const oldKey = 'alpha-toeic-p2-dictation:v1:9';
  const newKey = 'alpha-toeic-p2-dictation:v1:9:response-v2';
  const valid = a => Array.isArray(a) && a.length === keys.length && a.every(v => typeof v === 'string');
  try {
    const old = JSON.parse(localStorage.getItem(oldKey) || 'null');
    if (!valid(old)) return;
    if (localStorage.getItem(newKey) === null) localStorage.setItem(newKey, JSON.stringify(old));
    const saved = JSON.parse(localStorage.getItem(newKey) || 'null');
    if (valid(saved) && saved.every((v, i) => v === old[i]) && old.some(v => v.trim()) &&
        localStorage.getItem(newKey + ':submitted:v1') === null) {
      const notice = document.querySelector('#response-migration');
      notice.hidden = false;
      document.querySelector('form').addEventListener('submit', () => { notice.hidden = true; });
    }
  } catch {}
})();
