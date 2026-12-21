/**
 * Smart Dual-Mode Presentation Controller
 * - Automatically steps through interactive sub-tabs on Slides 5, 6, 7 when advancing (Click-free!)
 * - Supports both Wireless Clicker / Keyboard (Arrow, Space, PageUp/Down) AND Scroll Wheel smoothly
 */
(function () {
  'use strict';

  const deck = document.getElementById('deck');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const totalSlides = slides.length;
  const counterEl = document.getElementById('slide-counter');
  const progressFill = document.getElementById('progress-fill');
  const dotNav = document.getElementById('dot-nav');
  const prevBtn = document.getElementById('btn-prev');
  const nextBtn = document.getElementById('btn-next');
  const fsBtn = document.getElementById('btn-fullscreen');
  const ovBtn = document.getElementById('btn-overview');
  const ovModal = document.getElementById('overview-modal');
  const ovClose = document.getElementById('ov-close');
  const ovGrid = document.getElementById('overview-grid');
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-cap');

  // Auto-steppable sub-tabs per slide index (0-based)
  const SLIDE_STEPS = {
    4: ['walk', 'hand'],                    // Slide 5: CES 2026 Walk -> CES 2027 Dexterous Gripper
    5: ['all', 'brain', 'body', 'field'],   // Slide 6: ALL -> BRAIN -> BODY -> FIELD
    6: ['b2b', 'b2c']                       // Slide 7: B2B Factory -> B2C Home
  };

  // Current sub-step index for each multi-step slide
  const subStepState = { 4: 0, 5: 0, 6: 0 };

  const canvas = document.getElementById('robot-canvas');
  let stage = null;
  try {
    stage = new window.RobotStage(canvas);
    window.__robotStage = stage;
  } catch (err) {
    console.error('WebGL initialization failed:', err);
  }

  let currentIdx = 0;
  let marketAnimated = false;
  let lastWheelStepTime = 0;
  let isProgrammaticScroll = false;

  // Build Dot Nav & Overview Modal
  slides.forEach((sl, idx) => {
    const title = sl.dataset.title || `Slide ${idx + 1}`;
    const dot = document.createElement('button');
    dot.className = 'dot-btn' + (idx === 0 ? ' active' : '');
    dot.title = `${String(idx + 1).padStart(2, '0')}. ${title}`;
    dot.setAttribute('aria-label', dot.title);
    dot.addEventListener('click', () => goToSlide(idx, 'start'));
    dotNav.appendChild(dot);

    const ovItem = document.createElement('button');
    ovItem.className = 'ov-item' + (idx === 0 ? ' current' : '');
    ovItem.innerHTML = `<span class="ov-num">SLIDE ${String(idx + 1).padStart(2, '0')}</span><div class="ov-title">${title}</div>`;
    ovItem.addEventListener('click', () => {
      closeOverview();
      goToSlide(idx, 'start');
    });
    ovGrid.appendChild(ovItem);
  });

  const dotBtns = Array.from(dotNav.querySelectorAll('.dot-btn'));
  const ovItems = Array.from(ovGrid.querySelectorAll('.ov-item'));

  const s5VideoCol = document.getElementById('s5-video-col');
  const s7VidTitle = document.getElementById('s7-vid-title');
  const s7VidSub   = document.getElementById('s7-vid-sub');

  // ================= Real-Footage Multi-Segment Video Controller =================
  const stageVideos = {
    s5: { el: document.getElementById('vid-s5'), segments: [[5.0, 23.0]], segIdx: 0 },
    s7: { el: document.getElementById('vid-s7'), segments: [[14.0, 26.0], [42.0, 47.0]], segIdx: 0 }
  };

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function parseSegments(str) {
    return (str || '0-999').split(',').map((part) => {
      const [a, b] = part.split('-').map(Number);
      return [isFinite(a) ? a : 0, isFinite(b) ? b : 999];
    });
  }

  Object.entries(stageVideos).forEach(([key, cfg]) => {
    const v = cfg.el;
    if (!v) return;
    cfg.segments = parseSegments(v.dataset.segments);
    const timeEl = document.querySelector(`[data-time-for="${v.id}"]`);

    v.addEventListener('loadedmetadata', () => {
      const first = cfg.segments[0];
      if (first && v.currentTime < first[0] - 0.2) {
        try { v.currentTime = first[0]; } catch (_) {}
      }
      if (timeEl && first) timeEl.textContent = fmtTime(first[0]);
    });

    v.addEventListener('timeupdate', () => {
      const seg = cfg.segments[cfg.segIdx] || cfg.segments[0];
      if (!seg) return;
      if (timeEl) timeEl.textContent = fmtTime(v.currentTime);
      if (v.currentTime >= seg[1] - 0.08 || v.currentTime < seg[0] - 0.4) {
        cfg.segIdx = (cfg.segIdx + 1) % cfg.segments.length;
        const nextSeg = cfg.segments[cfg.segIdx];
        v.currentTime = nextSeg[0];
      }
    });

    v.addEventListener('ended', () => {
      cfg.segIdx = 0;
      v.currentTime = cfg.segments[0][0];
      v.play().catch(() => {});
    });

    // Click video to toggle play/pause cleanly
    v.addEventListener('click', () => {
      if (v.paused) v.play().catch(() => {});
      else v.pause();
    });
  });

  // Mute / Unmute toggle pills
  document.querySelectorAll('.sv-mute-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = document.getElementById(btn.dataset.muteFor);
      if (!v) return;
      v.muted = !v.muted;
      btn.textContent = v.muted ? 'SOUND OFF' : 'SOUND ON';
      btn.classList.toggle('unmuted', !v.muted);
    });
  });

  function setVideoActive(key, shouldPlay, forceRestart = false) {
    const cfg = stageVideos[key];
    if (!cfg || !cfg.el) return;
    const v = cfg.el;
    if (shouldPlay) {
      const seg = cfg.segments[cfg.segIdx] || cfg.segments[0];
      if (forceRestart || v.currentTime < seg[0] || v.currentTime >= seg[1] - 0.1) {
        cfg.segIdx = 0;
        try { v.currentTime = cfg.segments[0][0]; } catch (_) {}
      }
      v.play().catch(() => {});
    } else {
      if (!v.paused) v.pause();
    }
  }

  function syncStageVideos() {
    const s5ShowVideo = (currentIdx === 4 && SLIDE_STEPS[4][subStepState[4]] === 'walk');
    if (s5VideoCol) s5VideoCol.classList.toggle('is-visible', s5ShowVideo);
    setVideoActive('s5', s5ShowVideo);
    setVideoActive('s7', currentIdx === 6);
  }

  // ================= Sub-Step Apply Helpers =================
  function applySubStep(slideIdx, stepIdx) {
    const steps = SLIDE_STEPS[slideIdx];
    if (!steps) return;
    const clamped = Math.max(0, Math.min(steps.length - 1, stepIdx));
    subStepState[slideIdx] = clamped;
    const val = steps[clamped];

    if (slideIdx === 4) {
      document.querySelectorAll('[data-s5-mode]').forEach((b) => {
        b.classList.toggle('active', b.dataset.s5Mode === val);
      });
      const s5Cols = slides[4].querySelectorAll('.s5-step-col');
      s5Cols.forEach((c) => c.classList.toggle('step-focused', c.dataset.step === val));
      if (stage) stage.setSubFocus('s5', val);
      syncStageVideos();
    } else if (slideIdx === 5) {
      document.querySelectorAll('[data-s6-focus]').forEach((b) => {
        b.classList.toggle('active', b.dataset.s6Focus === val);
      });
      document.querySelectorAll('.layer-row').forEach((row) => {
        row.classList.toggle('active-layer', row.dataset.layer === val);
      });
      if (stage) stage.setSubFocus('s6', val);
    } else if (slideIdx === 6) {
      document.querySelectorAll('[data-s7-mode]').forEach((b) => {
        b.classList.toggle('active', b.dataset.s7Mode === val);
      });
      if (stage) stage.setSubFocus('s7', val);
      // Switch Unitree H2-X real-footage clip segments dynamically between B2B extreme power & B2C home security!
      if (stageVideos.s7 && stageVideos.s7.el) {
        if (val === 'b2b') {
          stageVideos.s7.segments = [[14.0, 26.0], [42.0, 47.0]];
          if (s7VidTitle) s7VidTitle.textContent = 'Unitree H2-X — 4m 낙하 충격 흡수 · 8시간 내구 · 차량 리프팅';
          if (s7VidSub) s7VidSub.textContent = '중국 휴머노이드의 무배속 극한 하드웨어 완성도 (00:14–00:26 / 00:42–00:47)';
        } else {
          stageVideos.s7.segments = [[31.0, 40.0]];
          if (s7VidTitle) s7VidTitle.textContent = 'Unitree H2-X — B2C 주택 테라스 보안·가정 대응 실사';
          if (s7VidSub) s7VidSub.textContent = '주거 공간 내 실시간 인지·대응 시나리오 시연 (00:31–00:40)';
        }
        stageVideos.s7.segIdx = 0;
        if (currentIdx === 6) setVideoActive('s7', true, true);
      }
    }

    updateCounter();
  }

  function updateCounter() {
    const base = `${String(currentIdx + 1).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;
    const steps = SLIDE_STEPS[currentIdx];
    if (steps) {
      counterEl.textContent = `${base}  ·  ${subStepState[currentIdx] + 1}/${steps.length}`;
    } else {
      counterEl.textContent = base;
    }
    prevBtn.disabled = (currentIdx === 0 && !steps);
    const isVeryLast = (currentIdx === totalSlides - 1);
    nextBtn.disabled = isVeryLast;
  }

  // ================= Smart Step Forward / Backward =================
  function stepForward() {
    const steps = SLIDE_STEPS[currentIdx];
    if (steps && subStepState[currentIdx] < steps.length - 1) {
      applySubStep(currentIdx, subStepState[currentIdx] + 1);
      return;
    }
    if (currentIdx < totalSlides - 1) {
      goToSlide(currentIdx + 1, 'start');
    }
  }

  function stepBackward() {
    const steps = SLIDE_STEPS[currentIdx];
    if (steps && subStepState[currentIdx] > 0) {
      applySubStep(currentIdx, subStepState[currentIdx] - 1);
      return;
    }
    if (currentIdx > 0) {
      goToSlide(currentIdx - 1, 'end');
    }
  }

  function goToSlide(idx, edge = 'start') {
    const clamped = Math.max(0, Math.min(totalSlides - 1, idx));
    const steps = SLIDE_STEPS[clamped];
    if (steps) {
      applySubStep(clamped, edge === 'end' ? steps.length - 1 : 0);
    }
    isProgrammaticScroll = true;
    slides[clamped].scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => { isProgrammaticScroll = false; }, 550);
  }

  // ================= Continuous Scroll Sync =================
  function onScrollUpdate() {
    const vh = Math.max(1, deck.clientHeight);
    const rawProgress = deck.scrollTop / vh;
    const progress = Math.max(0, Math.min(totalSlides - 1, rawProgress));

    if (stage) stage.setScrollProgress(progress);

    const nearest = Math.round(progress);
    if (nearest !== currentIdx) {
      const goingForward = nearest > currentIdx;
      currentIdx = nearest;
      if (!isProgrammaticScroll && SLIDE_STEPS[currentIdx]) {
        applySubStep(currentIdx, goingForward ? 0 : SLIDE_STEPS[currentIdx].length - 1);
      }
      updateActiveUI(currentIdx);
    }

    const pct = ((progress + 1) / totalSlides) * 100;
    progressFill.style.width = `${Math.min(100, Math.max(5, pct))}%`;
  }

  function updateActiveUI(idx) {
    slides.forEach((s, i) => s.classList.toggle('is-active', i === idx));
    dotBtns.forEach((d, i) => d.classList.toggle('active', i === idx));
    ovItems.forEach((o, i) => o.classList.toggle('current', i === idx));
    updateCounter();
    syncStageVideos();

    if (idx === 3 && !marketAnimated) {
      marketAnimated = true;
      animateMarketChart();
    }
  }

  // ================= Wheel Interception for Auto Sub-Steps =================
  deck.addEventListener('wheel', (e) => {
    if (lightbox.classList.contains('open') || ovModal.classList.contains('open')) return;
    const steps = SLIDE_STEPS[currentIdx];
    if (!steps) return;

    const dy = e.deltaY;
    if (Math.abs(dy) < 12) return;

    const now = performance.now();
    // Intercept scroll when there are remaining sub-steps on the current slide
    if (dy > 0 && subStepState[currentIdx] < steps.length - 1) {
      e.preventDefault();
      if (now - lastWheelStepTime > 520) {
        lastWheelStepTime = now;
        applySubStep(currentIdx, subStepState[currentIdx] + 1);
      }
    } else if (dy < 0 && subStepState[currentIdx] > 0) {
      e.preventDefault();
      if (now - lastWheelStepTime > 520) {
        lastWheelStepTime = now;
        applySubStep(currentIdx, subStepState[currentIdx] - 1);
      }
    } else if (now - lastWheelStepTime < 520) {
      // Prevent momentum tail from immediately skipping the slide right after hitting the last sub-step
      e.preventDefault();
    }
  }, { passive: false });

  // ================= Slide 4 Market Chart & Count-Up =================
  function animateMarketChart() {
    document.querySelectorAll('#s4-bars .bar-rect').forEach((b, i) => {
      const h = b.dataset.height || '50%';
      setTimeout(() => { b.style.height = h; }, i * 85);
    });
    document.querySelectorAll('.countup').forEach((el) => {
      const target = parseFloat(el.dataset.target);
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const suffix = el.dataset.suffix || '';
      const prefix = el.dataset.prefix || '';
      const dur = 1050;
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = target * eased;
        const formatted = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString();
        el.innerHTML = `${prefix}${formatted}<span class="unit">${suffix}</span>`;
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  // ================= Direct Click Controls (Still Works Anytime!) =================
  document.querySelectorAll('[data-s5-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = SLIDE_STEPS[4].indexOf(btn.dataset.s5Mode);
      if (idx >= 0) applySubStep(4, idx);
    });
  });

  document.querySelectorAll('[data-s6-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = SLIDE_STEPS[5].indexOf(btn.dataset.s6Focus);
      if (idx >= 0) applySubStep(5, idx);
    });
  });
  document.querySelectorAll('.layer-row').forEach((row) => {
    row.addEventListener('click', () => {
      const idx = SLIDE_STEPS[5].indexOf(row.dataset.layer);
      if (idx >= 0) applySubStep(5, subStepState[5] === idx ? 0 : idx);
    });
  });

  document.querySelectorAll('[data-s7-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = SLIDE_STEPS[6].indexOf(btn.dataset.s7Mode);
      if (idx >= 0) applySubStep(6, idx);
    });
  });

  // Slide 2 Photo Lightbox
  document.querySelectorAll('.photo-card').forEach((card) => {
    card.addEventListener('click', () => {
      const img = card.querySelector('img');
      const cap = card.querySelector('.photo-cap span:first-child') || card.querySelector('.photo-cap');
      if (!img) return;
      lbImg.src = img.src;
      lbCap.textContent = cap ? cap.textContent : '';
      lightbox.classList.add('open');
    });
  });
  lightbox.addEventListener('click', () => lightbox.classList.remove('open'));

  // Overview & Fullscreen
  function openOverview() { ovModal.classList.add('open'); }
  function closeOverview() { ovModal.classList.remove('open'); }
  ovBtn.addEventListener('click', () => ovModal.classList.contains('open') ? closeOverview() : openOverview());
  ovClose.addEventListener('click', closeOverview);
  ovModal.addEventListener('click', (e) => { if (e.target === ovModal) closeOverview(); });

  fsBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen && document.exitFullscreen();
    }
  });

  prevBtn.addEventListener('click', stepBackward);
  nextBtn.addEventListener('click', stepForward);

  // Keyboard & Wireless Presenter Clicker Support
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      lightbox.classList.remove('open');
      closeOverview();
      return;
    }
    if (lightbox.classList.contains('open') || ovModal.classList.contains('open')) {
      if (e.key.toLowerCase() === 'o') closeOverview();
      return;
    }

    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      stepForward();
    } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      stepBackward();
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToSlide(0, 'start');
    } else if (e.key === 'End') {
      e.preventDefault();
      goToSlide(totalSlides - 1, 'start');
    } else if (e.key.toLowerCase() === 'o') {
      openOverview();
    } else if (e.key.toLowerCase() === 'f') {
      fsBtn.click();
    } else if (currentIdx === 5) {
      if (e.key === '0') applySubStep(5, 0);
      if (e.key === '1') applySubStep(5, 1);
      if (e.key === '2') applySubStep(5, 2);
      if (e.key === '3') applySubStep(5, 3);
    }
  });

  // Scroll listener
  let scrollTicking = false;
  deck.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(() => {
        onScrollUpdate();
        scrollTicking = false;
      });
    }
  }, { passive: true });

  // Initialize first sub-steps cleanly
  applySubStep(4, 0);
  applySubStep(5, 0);
  applySubStep(6, 0);
  updateActiveUI(0);
  onScrollUpdate();
})();
