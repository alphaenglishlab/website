'use strict';
(() => {
  // Connect opt-in players before an intentional start, never on passive controls.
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
      '<p class="lc-buffer" role="status" hidden>指定した位置から再生できるよう、読み込んでいます。</p>' +
      '<p class="lc-error" role="status" hidden></p></div>';
    audio.after(box);
    const slider = box.querySelector('input'), back = box.querySelector('.lc-back'),
      rate = box.querySelector('.lc-rate'), clock = box.querySelector('output'), replay = box.querySelector('.lc-review'),
      error = box.querySelector('.lc-error'), buffer = box.querySelector('.lc-buffer');
    const stableRouting = audio.hasAttribute('data-listening-start');
    const reviewId = audio.dataset.listeningReview;
    const volumeEnabled = stableRouting && audio.dataset.listeningVolume === 'boost';
    const volumePanel = volumeEnabled ? document.createElement('div') : null;
    let volume, volumeReadout, volumeInfo, activateVolume, outputGain, volumeTicket = 0, selectedVolume = 1, requestedVolume = 1, volumeTimer, boostBlocked = false;
    if (volumeEnabled) {
      volumePanel.className = 'listening-volume';
      volumePanel.innerHTML = '<label for="' + uid + '-volume">音量</label>' +
        '<input id="' + uid + '-volume" type="range" min="0" max="150" step="5" value="100" aria-valuetext="100%">' +
        '<output for="' + uid + '-volume">100%</output><p role="status" hidden></p>' +
        '<button type="button" class="lc-volume-enable" hidden>音量調整を有効にする</button>';
      box.after(volumePanel);
      volume = volumePanel.querySelector('input');
      volumeReadout = volumePanel.querySelector('output');
      volumeInfo = volumePanel.querySelector('p');
      activateVolume = volumePanel.querySelector('button');
      volume.addEventListener('input', () => {
        // Even returning to the last applied value supersedes an older,
        // still-pending boost gesture.
        ++volumeTicket;
        clearTimeout(volumeTimer);
        requestedVolume = Math.min(1.5, Math.max(0, Number(volume.value) / 100));
        showVolume(requestedVolume);
        if (requestedVolume === selectedVolume) {
          volumeInfo.hidden = true;
          activateVolume.hidden = true;
          return;
        }
        // Mobile range input may fire before touch/pointer release grants
        // activation. If ready use the existing mixer, otherwise wait for a
        // trusted finishing gesture instead of starting an unresumable graph.
        if (outputGain && context?.state === 'running') changeVolume();
        else {
          volumeInfo.textContent = '音量を設定中…';
          volumeInfo.hidden = false;
        }
      });
      const commitVolume = () => {
        if (requestedVolume !== selectedVolume) changeVolume();
      };
      for (const event of ['change','pointerup','touchend','keyup','click'])
        volume.addEventListener(event, commitVolume);
      for (const event of ['pointercancel','touchcancel']) volume.addEventListener(event, () => {
        if (outputGain && context?.state === 'running') return;
        ++volumeTicket;
        clearTimeout(volumeTimer);
        requestedVolume = selectedVolume;
        showVolume(selectedVolume);
        volumeInfo.hidden = true;
        activateVolume.hidden = true;
      });
      activateVolume.addEventListener('click', changeVolume);
    }
    const review = reviewId ? document.getElementById(reviewId) : null;
    // Opt-in timed practice keeps its existing start/answer phase. Only the
    // post-grade review reuses the start button and can loop the full audio.
    const mainId = audio.dataset.listeningUnifiedReview;
    const main = stableRouting && review && mainId ? document.getElementById(mainId) : null;
    // Once the learner has graded, editing answers may hide the script but
    // must not hide or disable the only way to pause an active replay.
    let reviewUnlocked = false;
    function reviewAvailable() {
      if (main && !review.hidden) reviewUnlocked = true;
      return reviewUnlocked;
    }
    const independentLoop = audio.dataset.listeningDictationLoop === 'true' && audio.dataset.listeningControls === 'dictation';
    const loopAvailable = () => reviewAvailable() || independentLoop;
    let loopButton;
    if (main) {
      box.querySelector('summary').textContent = '再生位置・速度・ループ';
      loopButton = document.createElement('button');
      loopButton.type = 'button';
      loopButton.className = 'lc-loop';
      loopButton.hidden = true;
      loopButton.setAttribute('aria-pressed', 'false');
      back.parentElement.append(loopButton);
      loopButton.addEventListener('click', () => {
        if (!loopAvailable() || departure || parked || !loaded() || audio.error) return;
        audio.loop = !audio.loop;
        update();
      });
    }
    const loaded = () => Number.isFinite(audio.duration) && audio.duration > 0;
    const hasSource = () => !!(audio.getAttribute('src') || audio.querySelector('source[src]'));
    let isReviewPlay = false;
    let nativePlay;
    // The browser's built-in seekbar jumps before JavaScript can fade. Where
    // this was the only player (PDF companion), keep native controls as a
    // no-JS fallback and funnel normal use through the same smooth seek path.
    if (audio.dataset.listeningControls === 'native' && audio.controls) {
      nativePlay = document.createElement('button');
      nativePlay.type = 'button';
      nativePlay.className = 'listening-native-play';
      audio.before(nativePlay);
      nativePlay.addEventListener('click', async () => {
        if (departure || parked) return;
        error.hidden = true;
        if (!audio.paused) { smoothPause(); return; }
        try {
          if (audio.error) audio.load();
          await audio.play();
        } catch { box.open = true; error.textContent = '再生できませんでした。もう一度お試しください。'; error.hidden = false; }
      });
      audio.controls = false;
    }
    function update() {
      box.hidden = !hasSource();
      if (volumeEnabled) volumePanel.hidden = !hasSource();
      buffer.hidden = !pending?.buffering;
      if (nativePlay) {
        nativePlay.hidden = !hasSource();
        nativePlay.textContent = audio.paused ? '再生する' : '一時停止';
      }
      const seekable = loaded() && !audio.error;
      slider.disabled = back.disabled = !seekable;
      slider.max = seekable ? String(Math.max(0, audio.duration - 0.15)) : '0';
      slider.value = String(seekable ? ((pending?.position) ?? audio.currentTime) : 0);
      slider.setAttribute('aria-valuetext', format((pending?.position) ?? audio.currentTime));
      clock.value = format((pending?.position) ?? audio.currentTime) + ' / ' + format(audio.duration);
      back.disabled = !seekable || audio.currentTime <= 0;
      replay.hidden = !!main || !(review && !review.hidden);
      replay.disabled = !seekable;
      replay.textContent = isReviewPlay && !audio.paused ? '聞き直しを一時停止' : 'この位置から聞き直す';
      if (main) {
        const available = reviewAvailable();
        const canLoop = available || independentLoop;
        if (!canLoop && audio.loop) audio.loop = false;
        loopButton.hidden = !canLoop;
        loopButton.disabled = !seekable;
        loopButton.textContent = 'ループ再生：' + (audio.loop ? 'オン' : 'オフ');
        loopButton.setAttribute('aria-pressed', String(audio.loop));
        if (available) {
          main.disabled = !hasSource();
          main.textContent = running() ? '一時停止' : '聞き直す';
        }
      }
    }
    // A single transaction owns both position and speed changes. In particular, a
    // seeked event from an older touch/input must never unmute a newer seek.
    let mixer, resumeJob, pending = null, serial = 0, delay, fallbackFade, prepTimer;
    let departure, parked = false, parkDone, lifecycle = 0;
    let pauseDone = null, quietUntil = 0, releaseTimer;
    let pauseSource = null, pauseRate = null;
    let nativeBase = null, nativeCanFade, resetOnResume = false;
    const running = () => !audio.paused && !audio.ended;
    const sourceKey = () => audio.currentSrc || audio.getAttribute('src') || audio.querySelector('source')?.src;
    function fromSameOrigin() {
      try {
        return /^https?:$/.test(location.protocol) &&
          new URL(sourceKey(), location.href).origin === location.origin;
      } catch { return false; }
    }
    function connectMixer(explicitVolume = false) {
      // Never switch the active output path for a disclosure, seek or speed
      // change. A mobile browser can use different gain on the two paths.
      if (departure || parked || mixer || nativeBase !== null || !context || context.state !== 'running' ||
          !fromSameOrigin() || (stableRouting && !explicitVolume && !audio.paused)) return;
      try {
        const gain = context.createGain();
        let newOutputGain;
        if (volumeEnabled) {
          const level = context.createGain();
          // Allocate headroom before the curve. Its input spans ±2 in signal
          // units, so the 1.5× user gain never clips at the waveshaper input.
          const limiter = context.createWaveShaper();
          const lut = new Float32Array(16385);
          for (let i = 0; i < lut.length; ++i) {
            const signal = 4 * i / (lut.length - 1) - 2;
            const a = Math.abs(signal);
            lut[i] = Math.sign(signal) * (a <= .82 ? a : .82 + .16 * (1 - Math.exp(-((a - .82) / .16))));
          }
          limiter.curve = lut;
          level.gain.value = selectedVolume / 2;
          gain.connect(level);
          level.connect(limiter);
          limiter.connect(context.destination);
          newOutputGain = level.gain;
        } else gain.connect(context.destination);
        context.createMediaElementSource(audio).connect(gain);
        mixer = gain.gain;
        outputGain = newOutputGain;
        context.addEventListener('statechange', () => {
          if (!departure && !parked && resetOnResume && context.state === 'running' && !pending && !pauseDone) {
            resetOnResume = false;
            restoreOutput();
          }
        });
      } catch {
        // Media cannot connect to this graph; keep native playback usable.
        if (volumeEnabled) boostBlocked = true;
      }
    }
    function prepareMixer(explicitVolume = false) {
      if (departure || parked || (stableRouting && !explicitVolume && !audio.paused && !mixer)) return undefined;
      if (mixer && context.state === 'running') return undefined;
      if (!AudioContextClass || !fromSameOrigin()) return undefined;
      try {
        context ||= new AudioContextClass();
        if (context.state === 'running') {
          if (!explicitVolume) connectMixer();
          return undefined;
        }
        // Retry a suspended resume on a genuine user gesture even if a
        // previous range input left an older resume promise pending.
        if (!resumeJob || (explicitVolume && navigator.userActivation?.isActive)) {
          const started = lifecycle;
          const job = Promise.resolve(context.resume()).then(() => {
            if (started === lifecycle && !explicitVolume) connectMixer();
          }, () => {}).finally(() => { if (resumeJob === job) resumeJob = null; });
          resumeJob = job;
        }
        return resumeJob;
      } catch { return undefined; }
    }
    function showVolume(value) {
      volume.value = String(Math.round(value * 100));
      volumeReadout.textContent = volume.value + '%';
      volume.setAttribute('aria-valuetext', volume.value + '%');
    }
    function changeVolume() {
      if (departure || parked) { showVolume(selectedVolume); return; }
      const requested = requestedVolume;
      const ticket = ++volumeTicket;
      clearTimeout(volumeTimer);
      const prep = prepareMixer(true);
      function active() { return ticket === volumeTicket && !departure && !parked; }
      function unavailable() {
        if (!active()) return;
        if (!AudioContextClass || !fromSameOrigin() || boostBlocked) {
          requestedVolume = selectedVolume;
          showVolume(selectedVolume);
          volumeInfo.textContent = '教材内の音量調整はこの環境では使えません。端末の音量を調整してください。';
          volumeInfo.hidden = false;
          activateVolume.hidden = true;
          return;
        }
        volumeInfo.textContent = '音量はまだ変わっていません。下のボタンを押して音量調整を有効にしてください。';
        volumeInfo.hidden = false;
        activateVolume.hidden = false;
      }
      const apply = () => {
        if (!active()) return;
        if (context?.state === 'running' && !mixer) connectMixer(true);
        if (!outputGain || !mixer || context.state !== 'running') {
          unavailable();
          return;
        }
        clearTimeout(volumeTimer);
        const now = context.currentTime;
        if (outputGain.cancelAndHoldAtTime) outputGain.cancelAndHoldAtTime(now);
        else {
          const current = outputGain.value;
          outputGain.cancelScheduledValues(now);
          outputGain.setValueAtTime(current, now);
        }
        outputGain.linearRampToValueAtTime(requested / 2, now + .06);
        selectedVolume = requested;
        showVolume(requested);
        volumeInfo.hidden = true;
        activateVolume.hidden = true;
      };
      if (prep) {
        volumeTimer = setTimeout(unavailable, 850);
        prep.then(apply, unavailable);
      } else apply();
    }
    function ramp(to, ms) {
      if (mixer && context.state === 'running') {
        const now = context.currentTime;
        if (mixer.cancelAndHoldAtTime) mixer.cancelAndHoldAtTime(now);
        else {
          const current = mixer.value;
          mixer.cancelScheduledValues(now);
          mixer.setValueAtTime(current, now);
        }
        mixer.linearRampToValueAtTime(to, now + ms / 1000);
        return true;
      }
      // On some platforms the setter is ignored. Don't mute/unmute abruptly to
      // emulate a fade; that can itself make a click.
      if (mixer || nativeCanFade === false || !running()) return false;
      const original = audio.volume;
      if (nativeBase === null) {
        if (!original || audio.muted) return false;
        nativeBase = original;
      }
      const from = audio.volume, target = nativeBase * to;
      if (Math.abs(from - target) < .0001) {
        if (to === 1) nativeBase = null;
        return true;
      }
      clearInterval(fallbackFade);
      const start = performance.now();
      const step = () => {
        const f = Math.min(1, (performance.now() - start) / ms);
        const next = from + (target - from) * f;
        try {
          audio.volume = Math.min(1, Math.max(0, next));
          if (Math.abs(audio.volume - next) > .005) throw Error('unsupported volume');
        } catch {
          nativeCanFade = false;
          clearInterval(fallbackFade);
          restoreNative();
          return;
        }
        if (f >= 1) {
          clearInterval(fallbackFade);
          if (to === 1) nativeBase = null;
        }
      };
      fallbackFade = setInterval(step, 6);
      return true;
    }
    function restoreNative() {
      if (nativeBase !== null) {
        try { audio.volume = nativeBase; } catch {}
        nativeBase = null;
      }
    }
    function restoreOutput() {
      clearTimeout(releaseTimer);
      if (departure || parked) return;
      const quiet = quietUntil - performance.now();
      if (quiet > 0) {
        releaseTimer = setTimeout(restoreOutput, quiet + 1);
        return;
      }
      if (pending || pauseDone) return; // The newer transition owns the gain.
      if (nativeBase !== null) restoreNative();
      if (mixer) {
        if (context.state === 'running') ramp(1, 35);
        else resetOnResume = true;
      }
    }
    function cancelTimers() {
      ++serial;
      clearTimeout(delay);
      clearTimeout(prepTimer);
      clearInterval(fallbackFade);
    }
    function waitForMixer(prep, limit, start, current) {
      if (!prep) { start(); return; }
      let settled = false;
      const finish = () => {
        if (settled || current !== serial) return;
        settled = true;
        clearTimeout(prepTimer);
        start();
      };
      prepTimer = setTimeout(finish, limit);
      prep.then(finish);
    }
    const pauseSourceKey = () => JSON.stringify([sourceKey(), audio.getAttribute('src'), audio.querySelector('source')?.src]);
    function cancelPending(event) {
      if (departure || parked) return;
      const finish = pauseDone;
      pauseDone = null;
      cancelTimers();
      pending = null;
      const deferredRate = pauseRate;
      const sameSource = pauseSource === pauseSourceKey();
      pauseRate = pauseSource = null;
      if (event?.type === 'pause' && audio.paused && !audio.error && sameSource && deferredRate !== null) {
        applyRate(deferredRate);
      }
      restoreOutput();
      // A pause or source replacement must never leave controls showing a
      // requested rate that was not actually applied.
      rate.value = String(audio.playbackRate);
      update();
      finish?.();
    }
    function applyRate(value) {
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
      try { audio.playbackRate = value; } catch {}
    }
    function request(position, speed, debounce = 0) {
      if (departure || parked) return;
      if (pauseDone) {
        // Stop retains authority over trailing seeks. A newer explicit speed
        // choice is independent: hold it until this same source is paused.
        if (position === null && Number.isFinite(speed) && speed > 0 && pauseSource === pauseSourceKey()) pauseRate = speed;
        return;
      }
      if (position !== null && (!loaded() || !Number.isFinite(position))) return;
      const target = position === null ? null : Math.min(Math.max(0, position), Math.max(0, audio.duration - 0.15));
      if (target !== null && Math.abs(audio.currentTime - target) < 0.03 && !pending && speed === null) return;
      // Carry over the latest position/speed if the other control is changed
      // while a fade or drag is already in flight.
      const next = { src: sourceKey(), position: target ?? pending?.position ?? null, speed: speed ?? pending?.speed ?? null };
      cancelTimers();
      const current = serial;
      pending = next;
      const valid = () => current === serial && next.src === sourceKey();
      const initial = running();
      // Enter resume() during the gesture, rather than after a timeout. A
      // bounded fallback ensures operation on devices that decline Web Audio.
      const prep = initial ? prepareMixer() : undefined;
      const complete = (smoothed, usedNative) => {
        if (!valid()) return;
        pending = null;
        if (smoothed) {
          if (usedNative) {
            if (!ramp(1, 45)) restoreNative();
          } else ramp(1, 45);
        }
        rate.value = String(audio.playbackRate);
        update();
      };
      const change = (smoothed, usedNative) => {
        if (!valid()) return;
        if (next.speed !== null) applyRate(next.speed);
        if (next.position !== null) {
          try { audio.currentTime = next.position; }
          catch { complete(smoothed, usedNative); return; }
        }
        if (!smoothed || !running()) { complete(smoothed, usedNative); return; }
        const changedAt = performance.now();
        const baseline = next.position ?? audio.currentTime;
        const settle = () => {
          if (!valid()) return;
          const elapsed = performance.now() - changedAt;
          // "seeked" can precede delivery of usable audio, so wait for
          // continuous post-change media time rather than that event alone.
          const active = !audio.seeking && audio.readyState >= 3 &&
            audio.currentTime >= baseline + .022;
          if (elapsed >= 34 && active) {
            complete(true, usedNative);
            return;
          }
          // A fixed timeout must not unmute a still-stalled decoder. Keep this
          // transition interruptible: stop, error, a new seek, or a source
          // switch cancels it and restores the previous user volume.
          if (elapsed >= 950 && !next.buffering) {
            next.buffering = true;
            update();
          }
          delay = setTimeout(settle, next.buffering ? 75 : 12);
        };
        delay = setTimeout(settle, 30);
      };
      const start = () => {
        if (!valid()) return;
        if (!running()) { change(false, false); return; }
        const usingNative = !(mixer && context.state === 'running');
        const smoothed = ramp(0, 25);
        if (smoothed) delay = setTimeout(() => change(true, usingNative), usingNative ? 38 : 32);
        else change(false, false);
      };
      if (!initial) change(false, false);
      else {
        delay = setTimeout(() => {
          waitForMixer(prep, 190, start, current);
        }, debounce);
      }
      update();
    }
    function smoothPause(done = () => {}) {
      if (departure || parked || pauseDone) return;
      if (!running()) { audio.pause(); done(); return; }
      cancelTimers();
      const current = serial;
      pending = null;
      pauseDone = done;
      pauseSource = pauseSourceKey();
      pauseRate = null;
      const prep = prepareMixer();
      const finish = () => {
        if (current !== serial) return;
        pauseDone = null;
        // HTML pause state can change one render quantum before the mixer
        // has drained already queued media; don't unmute that outgoing tail.
        quietUntil = performance.now() + 72;
        audio.pause();
        cancelPending({type: 'pause'});
        done();
      };
      const start = () => {
        if (current !== serial) return;
        const useMixer = mixer && context.state === 'running';
        if (!ramp(0, 28)) { finish(); return; }
        if (!useMixer) { delay = setTimeout(finish, 42); return; }
        // The system clock can advance ahead of the mixer render clock.
        // Leave 16 ms after the nominal fade for rendered output to settle.
        const closeAt = context.currentTime + .044;
        const closeLimit = performance.now() + 105;
        const close = () => {
          if (current !== serial) return;
          if (context.state === 'running' && context.currentTime < closeAt &&
              performance.now() < closeLimit) delay = setTimeout(close, 8);
          else finish();
        };
        delay = setTimeout(close, 48);
      };
      waitForMixer(prep, 140, start, current);
    }
    // Observe native history traversal only; do not intercept navigation,
    // manipulate history, block unloading, or respond just to tab visibility.
    function discardPendingVolume() {
      if (!volumeEnabled) return;
      ++volumeTicket;
      clearTimeout(volumeTimer);
      requestedVolume = selectedVolume;
      showVolume(selectedVolume);
      volumeInfo.hidden = activateVolume.hidden = true;
    }
    function clearForDeparture() {
      discardPendingVolume();
      if (main) audio.loop = false;
      cancelTimers();
      clearTimeout(releaseTimer);
      ++lifecycle;
      resumeJob = null;
      pending = null;
      if (pauseDone) parkDone = pauseDone;
      pauseDone = null;
      pauseRate = pauseSource = null;
      rate.value = String(audio.playbackRate);
      update();
    }
    window.navigation?.addEventListener('navigate', event => {
      if (parked || event.navigationType !== 'traverse' ||
          event.destination.sameDocument || event.signal.aborted) return;
      // Same-origin traversal can provide early notice. Other browsers and
      // routes can go straight to pagehide, with no time for a ramp.
      const token = {};
      departure = token;
      clearForDeparture();
      if (running()) ramp(0, 24); // only an already available mixer/native path
      event.signal.addEventListener('abort', () => {
        if (departure !== token || parked) return;
        departure = null;
        clearInterval(fallbackFade);
        const finish = parkDone;
        parkDone = null;
        // Carry through an actual Stop click but never initiate playback.
        if (finish) smoothPause(finish);
        else restoreOutput();
        update();
      }, { once: true });
    });
    window.addEventListener('pagehide', () => {
      parked = true;
      departure = null;
      clearForDeparture();
      if (!audio.paused) audio.pause();
    });
    window.addEventListener('pageshow', () => {
      // A reconstructed history entry may get its range value restored by the
      // browser independently of this new player's selected gain. Keep the
      // displayed range and readout in sync without applying a restored value,
      // starting a mixer, or stealing a user gesture during the next frame.
      if (volumeEnabled) {
        const ticket = volumeTicket;
        requestAnimationFrame(() => {
          if (!parked && ticket === volumeTicket && requestedVolume === selectedVolume) {
            showVolume(selectedVolume);
          }
        });
      }
      // A fresh document restored from history can get a stale select value
      // independently of its media element. Reflect the actual rate only.
      if (audio.dataset.listeningRateSync === 'true') requestAnimationFrame(() => {
        if (!parked && !pending && !pauseDone) { rate.value = String(audio.playbackRate); if (audio.dataset.listeningSeekSync === "true" && loaded() && !audio.error) slider.value = String(audio.currentTime); }
      });
      if (!parked) return;
      if (!audio.paused) audio.pause();
      parked = false;
      departure = null;
      const finish = parkDone;
      parkDone = null;
      quietUntil = 0;
      restoreOutput();
      finish?.();
      update();
    });
    audio.addEventListener('play', () => { if (parked) audio.pause(); });
    // Pages with their own stop button can clean up only after the quiet pause.
    audio.alphaPauseSmooth = smoothPause;
    if (stableRouting) {
      for (const id of audio.dataset.listeningStart.trim().split(/\s+/)) {
        document.getElementById(id)?.addEventListener('click', () => {
          if (audio.paused) prepareMixer();
        }, true);
      }
      replay.addEventListener('click', () => {
        if (!replay.hidden && loaded() && audio.paused) prepareMixer();
      }, true);
    } else {
      // Keep the separate reading companion's existing behavior unchanged.
      box.querySelector('summary').addEventListener('click', () => prepareMixer());
      slider.addEventListener('pointerdown', () => prepareMixer());
      slider.addEventListener('keydown', () => prepareMixer());
    }
    slider.addEventListener('input', () => request(Number(slider.value), null, 55));
    slider.addEventListener('change', () => request(Number(slider.value), null));
    back.addEventListener('click', () => request((pending?.position ?? audio.currentTime) - 5, null));
    audio.addEventListener('pause', cancelPending);
    audio.addEventListener('emptied', cancelPending);
    audio.addEventListener('error', cancelPending);
    rate.addEventListener('change', () => request(null, Number(rate.value)));
    box.addEventListener('toggle', () => {
      if (box.open && audio.dataset.listeningSeekSync === "true" && !parked && !pending && !pauseDone && loaded() && !audio.error) slider.value = String(audio.currentTime);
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
    async function toggleReviewPlay() {
      if (departure || parked || !hasSource()) return;
      error.hidden = true;
      if (running()) { smoothPause(); return; }
      try {
        if (audio.error) audio.load();
        if (audio.ended || (loaded() && audio.currentTime >= audio.duration - .15)) audio.currentTime = 0;
        await audio.play();
        isReviewPlay = true;
        update();
      } catch {
        box.open = true;
        error.textContent = '聞き直しを開始できませんでした。もう一度お試しください。';
        error.hidden = false;
      }
    }
    if (main) main.addEventListener('click', event => {
      if (!reviewAvailable()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleReviewPlay();
    }, true);
    else replay.addEventListener('click', async () => {
      if (departure || parked || replay.hidden || !loaded()) return;
      error.hidden = true;
      if (isReviewPlay && !audio.paused) { smoothPause(); return; }
      if (audio.currentTime >= audio.duration - 0.15) audio.currentTime = 0;
      try { await audio.play(); isReviewPlay = true; update(); }
      catch { error.textContent = '聞き直しを開始できませんでした。もう一度お試しください。';error.hidden=false; }
    });
    for (const e of ['loadedmetadata','durationchange','timeupdate','seeked','play','pause','ended','error']) audio.addEventListener(e,update);
    new MutationObserver(() => {
      discardPendingVolume();
      update();
    }).observe(audio,{attributes:true,attributeFilter:['src']});
    update();
  }
  document.querySelectorAll('audio[data-listening-controls]').forEach(add);
})();
