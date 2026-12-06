'use strict';
(() => {
  // Open the audio mixer only on an intentional seek-control interaction.
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context;
  const format = s => {
    const n = Math.floor(Math.max(0, Number.isFinite(s) ? s : 0));
    return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  };
  function add(audio, index) {
    const box = document.createElement('details');
    box.className = 'listening-controls';
    box.hidden = true;
    const uid = 'listening-controls-' + index;
    box.innerHTML = '<summary>再生位置・速度</summary><div class="lc-body">' +
      '<label for="' + uid + '-seek">再生位置</label>' +
      '<input id="' + uid + '-seek" type="range" min="0" max="0" step="0.1" value="0" disabled>' +
      '<output class="lc-time" for="' + uid + '-seek">0:00 / 0:00</output>' +
      '<div class="lc-row"><button type="button" class="lc-back" disabled>5秒戻す</button>' +
      '<label>再生速度<select class="lc-rate" aria-label="再生速度">' +
      '<option value="0.75">0.75倍</option><option value="0.85">0.85倍</option><option value="1" selected>1.0倍（標準）</option>' +
      '<option value="1.15">1.15倍</option><option value="1.25">1.25倍</option></select></label></div>' +
      '<button type="button" class="lc-review" hidden>この位置から聞き直す</button>' +
      '<p class="lc-error" role="status" hidden></p></div>';
    audio.after(box);
    const slider = box.querySelector('input'), back = box.querySelector('.lc-back'),
      rate = box.querySelector('.lc-rate'), clock = box.querySelector('output'), replay = box.querySelector('.lc-review'),
      error = box.querySelector('.lc-error');
    const reviewId = audio.dataset.listeningReview;
    const review = reviewId ? document.getElementById(reviewId) : null;
    const loaded = () => Number.isFinite(audio.duration) && audio.duration > 0;
    const hasSource = () => !!(audio.getAttribute('src') || audio.querySelector('source[src]'));
    let isReviewPlay = false;
    function update() {
      box.hidden = !hasSource();
      const seekable = loaded() && !audio.error;
      slider.disabled = back.disabled = !seekable;
      slider.max = seekable ? String(Math.max(0, audio.duration - 0.15)) : '0';
      slider.value = String(seekable ? (queuedTarget ?? audio.currentTime) : 0);
      slider.setAttribute('aria-valuetext', format(queuedTarget ?? audio.currentTime));
      clock.value = format(queuedTarget ?? audio.currentTime) + ' / ' + format(audio.duration);
      back.disabled = !seekable || audio.currentTime <= 0;
      replay.hidden = !(review && !review.hidden);
      replay.disabled = !seekable;
      replay.textContent = isReviewPlay && !audio.paused ? '聞き直しを一時停止' : 'この位置から聞き直す';
    }
    let mixer, serial = 0, settleTimer, fadeTimer, queuedTarget = null;
    function fromSameOrigin() {
      try { return /^https?:$/.test(location.protocol) &&
        new URL(audio.currentSrc || audio.src || audio.querySelector('source')?.src, location.href).origin === location.origin; }
      catch { return false; }
    }
    function seekMixer() {
      if (mixer || !AudioContextClass || !fromSameOrigin()) return;
      try {
        context ||= new AudioContextClass();
        if (context.state !== 'running') {
          context.resume().catch(() => {});
          return;
        }
        const gain = context.createGain();
        gain.connect(context.destination);
        const source = context.createMediaElementSource(audio);
        source.connect(gain);
        mixer = gain.gain;
      } catch { /* Keep native playback on browsers where mixer creation is unavailable. */ }
    }
    function ramp(to, seconds) {
      if (!mixer || context.state !== 'running') return;
      const now = context.currentTime;
      if (mixer.cancelAndHoldAtTime) mixer.cancelAndHoldAtTime(now);
      else {
        const current = mixer.value;
        mixer.cancelScheduledValues(now);
        mixer.setValueAtTime(current, now);
      }
      mixer.linearRampToValueAtTime(to, now + seconds);
    }
    function cancelPending() {
      ++serial;
      clearTimeout(settleTimer);
      clearTimeout(fadeTimer);
      queuedTarget = null;
      ramp(1, 0.022);
    }
    function seek(value) {
      if (!loaded() || !Number.isFinite(value)) return;
      const target = Math.min(Math.max(0, value), Math.max(0, audio.duration - 0.15));
      if (Math.abs(audio.currentTime - target) < 0.03 && queuedTarget === null) return;
      const playing = !audio.paused && !audio.ended;
      const current = ++serial;
      const src = audio.currentSrc;
      clearTimeout(settleTimer);
      clearTimeout(fadeTimer);
      queuedTarget = target;
      const smooth = playing && mixer && context.state === 'running';
      let done = false;
      const finish = () => {
        if (done || current !== serial || audio.currentSrc !== src) return;
        done = true;
        clearTimeout(settleTimer);
        queuedTarget = null;
        if (smooth) ramp(1, 0.024);
        update();
      };
      const jump = () => {
        if (current !== serial || src !== audio.currentSrc) return;
        audio.addEventListener('seeked', finish, {once:true});
        settleTimer = setTimeout(finish, 450);
        try { audio.currentTime = target; }
        catch { finish(); }
      };
      if (smooth) {
        ramp(0, 0.016);
        fadeTimer = setTimeout(jump, 22);
      } else jump();
      update();
    }
    // Create/resume while a real user gesture is available. During normal playback the
    // mixer changes no levels. Slider events while dragging are consolidated by seek().
    box.querySelector('summary').addEventListener('click', seekMixer);
    slider.addEventListener('pointerdown', seekMixer);
    slider.addEventListener('keydown', seekMixer);
    slider.addEventListener('input', () => { seekMixer(); seek(Number(slider.value)); });
    back.addEventListener('click', () => { seekMixer(); seek((queuedTarget ?? audio.currentTime) - 5); });
    audio.addEventListener('pause', cancelPending);
    audio.addEventListener('emptied', cancelPending);
    audio.addEventListener('error', cancelPending);
    rate.addEventListener('change', () => {
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
      try { audio.playbackRate = Number(rate.value); } catch {}
    });
    box.addEventListener('toggle', () => {
      if (box.open && hasSource() && !loaded() && audio.paused && !audio.error) audio.preload = 'metadata';
    });
    audio.addEventListener('emptied', () => {
      if (audio.dataset.listeningControls === 'dictation') {
        rate.value = '1';
        audio.playbackRate = 1;
      }
      update();
    });
    if (review) {
      const watch = new MutationObserver(update);
      watch.observe(review,{attributes:true,attributeFilter:['hidden']});
    }
    replay.addEventListener('click', async () => {
      if (replay.hidden || !loaded()) return;
      error.hidden = true;
      if (isReviewPlay && !audio.paused) { audio.pause(); return; }
      if (audio.currentTime >= audio.duration - 0.15) audio.currentTime = 0;
      try { await audio.play(); isReviewPlay = true; update(); }
      catch { error.textContent = '聞き直しを開始できませんでした。もう一度お試しください。';error.hidden=false; }
    });
    for (const e of ['loadedmetadata','durationchange','timeupdate','seeked','play','pause','ended','error']) audio.addEventListener(e,update);
    new MutationObserver(update).observe(audio,{attributes:true,attributeFilter:['src']});
    update();
  }
  document.querySelectorAll('audio[data-listening-controls]').forEach(add);
})();
