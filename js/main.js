/* ==========================================================================
   Onde o rio guarda a memória — Script estático (JavaScript puro)
   Interações: progresso de leitura, navegação de capítulos (desktop/tablet/mobile),
   players de áudio HTML5, hotspots interativos (+ calibração ?calibrar=1),
   lightbox de imagens/documentos, detecção de fotos retrato e transcrição do DOC-02.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- Idioma (PT-BR / IT) ---------- */
  var isIt = (document.documentElement.lang || "").toLowerCase().indexOf("it") === 0;
  var i18n = isIt
    ? {
        pctRead: "% letto",
        audioDefaultTitle: "audio",
        pauseAudio: "Metti in pausa l’audio: ",
        playAudio: "Riproduci l’audio: ",
        unmuteAudio: "Attiva l’audio",
        muteAudio: "Disattiva l’audio",
        pointPrefix: "Punto ",
        pointOf: " di ",
        copyCoords: "Copia coordinate",
        copiedCoords: "Copiato!",
        hideTranscription: "Nascondi trascrizione",
        showTranscription: "Leggi trascrizione",
        creditPrefix: "Crediti: ",
        lightboxLabel: "Visualizzazione ingrandita: ",
        contactSubject: "Reportage Albé Ambrogio — Contatto",
        contactCopied: "E-mail copiata negli appunti!",
        contactLabel: "Contatto: ",
        contactCopyAgain: "Copia e-mail",
      }
    : {
        pctRead: "% lido",
        audioDefaultTitle: "áudio",
        pauseAudio: "Pausar áudio: ",
        playAudio: "Reproduzir áudio: ",
        unmuteAudio: "Ativar som",
        muteAudio: "Silenciar áudio",
        pointPrefix: "Ponto ",
        pointOf: " de ",
        copyCoords: "Copiar coordenadas",
        copiedCoords: "Copiado!",
        hideTranscription: "Ocultar transcrição",
        showTranscription: "Ver transcrição",
        creditPrefix: "Crédito: ",
        lightboxLabel: "Visualização ampliada: ",
        contactSubject: "Reportagem Albé Ambrogio — Contato",
        contactCopied: "E-mail copiado!",
        contactLabel: "Contato: ",
        contactCopyAgain: "Copiar e-mail",
      };

  /* ---------- Utilitários ---------- */
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    var mins = Math.floor(seconds / 60);
    var secs = Math.floor(seconds % 60);
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function lockBodyScroll(locked) {
    document.body.style.overflow = locked ? "hidden" : "";
  }

  /* ---------- 1. Progresso de leitura e capítulo ativo ---------- */
  function initNavigationAndProgress() {
    var topBar = document.querySelector("[data-reading-progress-bar]");
    var topFill = document.querySelector("[data-reading-progress-fill]");
    var railFill = document.querySelector("[data-rail-progress-fill]");
    var railPct = document.querySelector("[data-rail-pct]");
    var tabletPct = document.querySelector("[data-tablet-pct]");
    var mobileFill = document.querySelector("[data-mobile-progress-fill]");
    var mobileCounter = document.querySelector("[data-mobile-counter]");
    var mobileTitle = document.querySelector("[data-mobile-title]");
    var tabletKicker = document.querySelector("[data-tablet-kicker]");
    var tabletCurrent = document.querySelector("[data-tablet-current]");

    var navLinks = Array.prototype.slice.call(document.querySelectorAll("[data-nav-target]"));
    var sectionsMeta = [];
    var seen = {};

    navLinks.forEach(function (link) {
      var id = link.getAttribute("data-nav-target");
      if (id && !seen[id]) {
        seen[id] = true;
        var el = document.getElementById(id);
        if (el) {
          sectionsMeta.push({
            id: id,
            el: el,
            shortTitle: link.getAttribute("data-short-title") || "",
            counterLabel: link.getAttribute("data-counter-label") || "",
          });
        }
      }
    });

    var currentPct = 0;
    var activeId = sectionsMeta[0] ? sectionsMeta[0].id : "introducao";

    function renderActiveSection(id) {
      activeId = id;
      var meta =
        sectionsMeta.find(function (s) {
          return s.id === id;
        }) || sectionsMeta[0];

      navLinks.forEach(function (link) {
        var target = link.getAttribute("data-nav-target");
        var activeClass = link.getAttribute("data-active-class");
        var isActive = target === id;
        if (activeClass) {
          link.classList.toggle(activeClass, isActive);
        }
        if (isActive) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });

      if (meta) {
        if (tabletKicker) tabletKicker.textContent = meta.counterLabel;
        if (tabletCurrent) tabletCurrent.textContent = meta.shortTitle;
        if (mobileTitle) mobileTitle.textContent = meta.shortTitle;
        if (mobileCounter) mobileCounter.textContent = meta.counterLabel + " • " + currentPct + "%";
      }
    }

    function detectActiveSectionId() {
      if (sectionsMeta.length === 0) return activeId;
      var threshold = Math.max(96, Math.round(window.innerHeight * 0.25));
      var current = sectionsMeta[0].id;
      for (var i = 0; i < sectionsMeta.length; i++) {
        var rect = sectionsMeta[i].el.getBoundingClientRect();
        if (rect.top <= threshold) {
          current = sectionsMeta[i].id;
        } else {
          break;
        }
      }
      var scrollBottom = (window.scrollY || window.pageYOffset || 0) + window.innerHeight;
      if (scrollBottom >= document.documentElement.scrollHeight - 4) {
        current = sectionsMeta[sectionsMeta.length - 1].id;
      }
      return current;
    }

    function updateProgress() {
      var scrollTop = window.scrollY || window.pageYOffset || 0;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var raw = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      var clamped = Math.max(0, Math.min(100, raw));
      currentPct = Math.round(clamped);

      if (topFill) topFill.style.width = clamped + "%";
      if (topBar) topBar.setAttribute("aria-valuenow", String(currentPct));
      if (railFill) railFill.style.width = currentPct + "%";
      if (railPct) {
        railPct.textContent = currentPct + "%";
        railPct.setAttribute("aria-label", currentPct + i18n.pctRead);
      }
      if (tabletPct) tabletPct.textContent = currentPct + "%";
      if (mobileFill) mobileFill.style.width = currentPct + "%";

      var nextActiveId = detectActiveSectionId();
      if (nextActiveId !== activeId) {
        renderActiveSection(nextActiveId);
      } else {
        var meta = sectionsMeta.find(function (s) {
          return s.id === activeId;
        });
        if (meta && mobileCounter) {
          mobileCounter.textContent = meta.counterLabel + " • " + currentPct + "%";
        }
      }
    }

    var rafId = 0;
    function scheduleProgress() {
      if (!rafId) {
        rafId = window.requestAnimationFrame(function () {
          rafId = 0;
          updateProgress();
        });
      }
    }

    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress, { passive: true });
    renderActiveSection(detectActiveSectionId());
    updateProgress();

    /* Drawer Tablet */
    var tabletToggle = document.querySelector("[data-tablet-toggle]");
    var tabletDrawer = document.getElementById("tablet-chapters-panel");
    var tabletIconOpen = tabletToggle ? tabletToggle.querySelector("[data-icon-open]") : null;
    var tabletIconClose = tabletToggle ? tabletToggle.querySelector("[data-icon-close]") : null;

    function setTabletDrawer(open) {
      if (!tabletToggle || !tabletDrawer) return;
      tabletDrawer.hidden = !open;
      tabletToggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (tabletIconOpen) tabletIconOpen.hidden = open;
      if (tabletIconClose) tabletIconClose.hidden = !open;
    }

    if (tabletToggle && tabletDrawer) {
      tabletToggle.addEventListener("click", function () {
        setTabletDrawer(tabletDrawer.hidden);
      });
      tabletDrawer.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          setTabletDrawer(false);
        });
      });
      document.querySelectorAll(".tablet-nav__pill").forEach(function (a) {
        a.addEventListener("click", function () {
          setTabletDrawer(false);
        });
      });
    }

    /* Bottom Sheet Mobile */
    var mobileOpenBtn = document.querySelector("[data-mobile-sheet-open]");
    var mobileSheet = document.getElementById("mobile-chapter-sheet");
    var mobileBackdrop = document.querySelector("[data-mobile-sheet-backdrop]");
    var mobileCloseBtn = document.querySelector("[data-mobile-sheet-close]");

    function setMobileSheet(open, restoreFocus) {
      if (!mobileSheet || !mobileBackdrop || !mobileOpenBtn) return;
      mobileSheet.hidden = !open;
      mobileBackdrop.hidden = !open;
      mobileOpenBtn.setAttribute("aria-expanded", open ? "true" : "false");
      lockBodyScroll(open);
      if (open && mobileCloseBtn) {
        mobileCloseBtn.focus();
      } else if (!open && restoreFocus) {
        mobileOpenBtn.focus();
      }
    }

    if (mobileOpenBtn && mobileSheet && mobileBackdrop) {
      mobileOpenBtn.addEventListener("click", function () {
        setMobileSheet(true, false);
      });
      if (mobileCloseBtn) {
        mobileCloseBtn.addEventListener("click", function () {
          setMobileSheet(false, true);
        });
      }
      mobileBackdrop.addEventListener("click", function () {
        setMobileSheet(false, true);
      });
      mobileSheet.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          setMobileSheet(false, false);
        });
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (mobileSheet && !mobileSheet.hidden) {
        setMobileSheet(false, true);
      }
      if (tabletDrawer && !tabletDrawer.hidden) {
        setTabletDrawer(false);
      }
    });

    return updateProgress;
  }

  /* ---------- 1B. Sincronização da posição de leitura na troca de idioma ---------- */
  function initLanguageSync(refreshProgress) {
    var STORAGE_KEY = "albe_lang_sync";
    var SECTION_SELECTOR = "#abertura, #introducao, #chapter-01, #chapter-02, #chapter-03, #chapter-04, #chapter-05, #chapter-06, #chapter-07, #encerramento";
    var BLOCK_SELECTOR = ".reading-column, .media-breakout, .author-profile, .contact-contribute, .expedition-section, .copyright-footer";

    function getTopOffset() {
      var tabletNav = document.querySelector(".tablet-nav");
      if (tabletNav && window.getComputedStyle(tabletNav).display !== "none") {
        return (tabletNav.offsetHeight || 0) + 16;
      }
      return 24;
    }

    function getSectionBlocks(sectionEl) {
      if (!sectionEl) return [];
      return Array.prototype.slice.call(sectionEl.querySelectorAll(BLOCK_SELECTOR));
    }

    function instantScrollTo(y) {
      var target = Math.max(0, Math.round(y));
      var htmlEl = document.documentElement;
      var prevBehavior = htmlEl.style.scrollBehavior;
      htmlEl.style.scrollBehavior = "auto";
      try {
        window.scrollTo({ top: target, behavior: "instant" });
      } catch (err) {
        window.scrollTo(0, target);
      }
      htmlEl.style.scrollBehavior = prevBehavior;
    }

    function captureReadingPosition() {
      var topOffset = getTopOffset();
      var sections = Array.prototype.slice.call(document.querySelectorAll(SECTION_SELECTOR));
      if (sections.length === 0) return null;

      var currentSection = sections[0];
      for (var i = 0; i < sections.length; i++) {
        var secRect = sections[i].getBoundingClientRect();
        if (secRect.top <= topOffset + 40) {
          currentSection = sections[i];
        } else {
          break;
        }
      }

      var sectionId = currentSection.id;
      var blocks = getSectionBlocks(currentSection);
      var blockIndex = 0;
      var ratio = 0;

      if (blocks.length > 0) {
        for (var j = 0; j < blocks.length; j++) {
          var bRect = blocks[j].getBoundingClientRect();
          if (bRect.top <= topOffset) {
            blockIndex = j;
          } else {
            break;
          }
        }
        var activeRect = blocks[blockIndex].getBoundingClientRect();
        if (activeRect.height > 0) {
          var rawRatio = (topOffset - activeRect.top) / activeRect.height;
          ratio = Math.max(0, Math.min(1, Math.round(rawRatio * 100) / 100));
        }
      } else {
        var sRect = currentSection.getBoundingClientRect();
        if (sRect.height > 0) {
          var rawSecRatio = (topOffset - sRect.top) / sRect.height;
          ratio = Math.max(0, Math.min(1, Math.round(rawSecRatio * 100) / 100));
        }
      }

      return {
        sectionId: sectionId,
        blockIndex: blockIndex,
        ratio: ratio,
        ts: Date.now(),
      };
    }

    /* Ao clicar nos seletores de idioma */
    var langLinks = document.querySelectorAll("[data-lang-switch]");
    langLinks.forEach(function (link) {
      link.addEventListener("click", function (e) {
        if (link.getAttribute("aria-current") === "page") {
          e.preventDefault();
          return;
        }

        e.preventDefault();
        var rawHref = link.getAttribute("href") || "";
        var baseUrl = rawHref.split("#")[0].split("?")[0];
        if (!baseUrl) return;

        var scrollY = window.scrollY || window.pageYOffset || 0;
        if (scrollY < 80) {
          try {
            window.sessionStorage.removeItem(STORAGE_KEY);
          } catch (err) {}
          window.location.href = baseUrl;
          return;
        }

        var pos = captureReadingPosition();
        if (!pos) {
          window.location.href = baseUrl;
          return;
        }

        try {
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
        } catch (err) {}

        var syncParam = encodeURIComponent(pos.sectionId) + "." + pos.blockIndex + "." + Math.round(pos.ratio * 100);
        window.location.href = baseUrl + "?sync=" + syncParam;
      });
    });

    /* Ao carregar a página: restaura posição se houver sync válido */
    var syncState = null;
    var urlParams = new URLSearchParams(window.location.search);
    var syncQuery = urlParams.get("sync");

    if (syncQuery) {
      var parts = syncQuery.split(".");
      if (parts.length === 3) {
        var qSectionId = parts[0];
        var qBlockIdx = parseInt(parts[1], 10);
        var qRatioPct = parseInt(parts[2], 10);
        if (qSectionId && Number.isFinite(qBlockIdx) && qBlockIdx >= 0 && Number.isFinite(qRatioPct)) {
          syncState = {
            sectionId: qSectionId,
            blockIndex: qBlockIdx,
            ratio: Math.max(0, Math.min(1, qRatioPct / 100)),
          };
        }
      }
    }

    var storedRaw = null;
    try {
      storedRaw = window.sessionStorage.getItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch (err) {}

    if (!syncState && storedRaw) {
      try {
        var parsed = JSON.parse(storedRaw);
        if (parsed && parsed.sectionId && Date.now() - Number(parsed.ts || 0) < 15000) {
          var sBlockIdx = parseInt(parsed.blockIndex, 10);
          var sRatio = Number(parsed.ratio);
          syncState = {
            sectionId: String(parsed.sectionId),
            blockIndex: Number.isFinite(sBlockIdx) && sBlockIdx >= 0 ? sBlockIdx : 0,
            ratio: Number.isFinite(sRatio) ? Math.max(0, Math.min(1, sRatio)) : 0,
          };
        }
      } catch (err) {}
    }

    if (syncQuery && (window.location.protocol === "http:" || window.location.protocol === "https:")) {
      try {
        urlParams.delete("sync");
        var remaining = urlParams.toString();
        var cleanUrl = window.location.pathname + (remaining ? "?" + remaining : "") + window.location.hash;
        window.history.replaceState(null, "", cleanUrl);
      } catch (err) {}
    }

    if (!syncState) return;

    var targetSection = document.getElementById(syncState.sectionId);
    if (!targetSection) return;

    var userInteracted = false;
    function markUserInteracted() {
      userInteracted = true;
    }
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (evtName) {
      window.addEventListener(evtName, markUserInteracted, { once: true, passive: true });
    });

    function getTargetElement() {
      var blocks = getSectionBlocks(targetSection);
      if (blocks.length === 0) return targetSection;
      var clampedIdx = Math.max(0, Math.min(syncState.blockIndex, blocks.length - 1));
      return blocks[clampedIdx];
    }

    function applySyncScroll() {
      if (userInteracted) return;
      var targetEl = getTargetElement();
      var topOffset = getTopOffset();
      var rect = targetEl.getBoundingClientRect();
      var currentScrollY = window.scrollY || window.pageYOffset || 0;
      var targetY = rect.top + currentScrollY - topOffset + rect.height * syncState.ratio;
      instantScrollTo(targetY);
      if (typeof refreshProgress === "function") {
        refreshProgress();
      }
    }

    applySyncScroll();
    window.requestAnimationFrame(applySyncScroll);
    window.setTimeout(applySyncScroll, 150);
    window.setTimeout(applySyncScroll, 450);
    window.addEventListener("load", applySyncScroll, { once: true });

    var targetElForImgs = getTargetElement();
    var allImgs = document.querySelectorAll("img");
    allImgs.forEach(function (img) {
      if (!img.complete && (img.compareDocumentPosition(targetElForImgs) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        img.addEventListener("load", applySyncScroll, { once: true });
        img.addEventListener("error", applySyncScroll, { once: true });
      }
    });
  }

  /* ---------- 2. Players de Áudio HTML5 ---------- */
  function initAudioPlayers() {
    var allAudios = [];
    var cards = document.querySelectorAll("[data-audio-card]");

    cards.forEach(function (card) {
      var audio = card.querySelector("[data-audio-el]");
      var controls = card.querySelector("[data-audio-controls]");
      var fallback = card.querySelector("[data-audio-fallback]");
      var playBtn = card.querySelector("[data-audio-play]");
      var playIcon = card.querySelector("[data-icon-play]");
      var pauseIcon = card.querySelector("[data-icon-pause]");
      var range = card.querySelector("[data-audio-range]");
      var curLabel = card.querySelector("[data-audio-cur]");
      var durLabel = card.querySelector("[data-audio-dur]");
      var muteBtn = card.querySelector("[data-audio-mute]");
      var volIcon = card.querySelector("[data-icon-vol]");
      var volOffIcon = card.querySelector("[data-icon-vol-off]");
      var volRange = card.querySelector("[data-audio-vol]");

      if (!audio || !controls || !playBtn) return;
      allAudios.push({ audio: audio, updatePlayUI: updatePlayUI });

      var title = card.getAttribute("data-audio-title") || i18n.audioDefaultTitle;

      function updatePlayUI(playing) {
        if (playIcon) playIcon.hidden = playing;
        if (pauseIcon) pauseIcon.hidden = !playing;
        playBtn.setAttribute("aria-label", (playing ? i18n.pauseAudio : i18n.playAudio) + title);
      }

      function updateMuteUI() {
        var muted = audio.muted || audio.volume === 0;
        if (volIcon) volIcon.hidden = muted;
        if (volOffIcon) volOffIcon.hidden = !muted;
        if (muteBtn) {
          muteBtn.setAttribute("aria-label", muted ? i18n.unmuteAudio : i18n.muteAudio);
        }
        if (volRange) {
          volRange.value = muted ? "0" : String(audio.volume);
        }
      }

      audio.addEventListener("loadedmetadata", function () {
        var dur = audio.duration || 0;
        if (range) range.max = String(dur);
        if (durLabel && dur > 0) durLabel.textContent = formatTime(dur);
      });

      audio.addEventListener("timeupdate", function () {
        var cur = audio.currentTime || 0;
        if (range) range.value = String(cur);
        if (curLabel) curLabel.textContent = formatTime(cur);
      });

      audio.addEventListener("ended", function () {
        updatePlayUI(false);
      });

      audio.addEventListener("pause", function () {
        updatePlayUI(false);
      });

      audio.addEventListener("play", function () {
        allAudios.forEach(function (entry) {
          if (entry.audio !== audio && !entry.audio.paused) {
            entry.audio.pause();
            entry.updatePlayUI(false);
          }
        });
        updatePlayUI(true);
      });

      audio.addEventListener("error", function () {
        updatePlayUI(false);
        controls.hidden = true;
        if (fallback) fallback.hidden = false;
      });

      playBtn.addEventListener("click", function () {
        if (audio.paused) {
          var p = audio.play();
          if (p && typeof p.catch === "function") {
            p.catch(function () {
              updatePlayUI(false);
            });
          }
        } else {
          audio.pause();
        }
      });

      if (range) {
        range.addEventListener("input", function () {
          audio.currentTime = Number(range.value);
          if (curLabel) curLabel.textContent = formatTime(audio.currentTime);
        });
      }

      if (muteBtn) {
        muteBtn.addEventListener("click", function () {
          audio.muted = !audio.muted;
          updateMuteUI();
        });
      }

      if (volRange) {
        volRange.addEventListener("input", function () {
          var next = Number(volRange.value);
          audio.volume = next;
          audio.muted = next === 0;
          updateMuteUI();
        });
      }
    });
  }

  /* ---------- 3. Detecção automática de retrato + fallback onError ---------- */
  function initHistoricalImages() {
    var figures = document.querySelectorAll("[data-historical-figure]");

    figures.forEach(function (figure) {
      var img = figure.querySelector("[data-historical-img]");
      var btn = figure.querySelector(".historical-figure__img-btn");
      var fallback = figure.querySelector("[data-img-fallback]");
      var explicitOrientation = figure.getAttribute("data-orientation");

      if (!img) return;

      function applyOrientation() {
        if (explicitOrientation) return;
        if (img.naturalWidth > 0 && img.naturalHeight > 0 && img.naturalHeight > img.naturalWidth) {
          figure.classList.add("historical-figure--portrait");
          if (btn) btn.style.removeProperty("aspect-ratio");
          img.style.removeProperty("object-fit");
          img.className = "historical-figure__img";
        }
      }

      function showFallback() {
        if (btn) btn.hidden = true;
        if (fallback) fallback.hidden = false;
      }

      if (img.complete) {
        if (img.naturalWidth === 0) {
          showFallback();
        } else {
          applyOrientation();
        }
      } else {
        img.addEventListener("load", applyOrientation);
        img.addEventListener("error", showFallback);
      }
    });

    /* Fallback avatar da autora */
    var authorImg = document.querySelector("[data-author-img]");
    var authorFallback = document.querySelector("[data-author-fallback]");
    if (authorImg && authorFallback) {
      function showAuthorFallback() {
        authorImg.hidden = true;
        authorFallback.hidden = false;
      }
      if (authorImg.complete && authorImg.naturalWidth === 0) {
        showAuthorFallback();
      } else {
        authorImg.addEventListener("error", showAuthorFallback);
      }
    }
  }

  /* ---------- 4. Hotspots interativos das fotos aéreas (+ ?calibrar=1) ---------- */
  function initAnnotatedImages() {
    var calibrationMode = new URLSearchParams(window.location.search).get("calibrar") === "1";

    var figures = document.querySelectorAll("[data-annotated-figure]");

    figures.forEach(function (figure) {
      var stage = figure.querySelector("[data-annotated-stage]");
      var img = figure.querySelector("[data-annotated-img]");
      var fallback = figure.querySelector("[data-annotated-fallback]");
      var zoomBtn = figure.querySelector("[data-annotated-zoom]");
      var hotspotBtns = Array.prototype.slice.call(figure.querySelectorAll("[data-hotspot-btn]"));
      var pillBtns = Array.prototype.slice.call(figure.querySelectorAll("[data-shortcut-pill]"));
      var panel = figure.querySelector("[data-annotated-panel]");
      var panelBadge = figure.querySelector("[data-panel-badge]");
      var panelTitle = figure.querySelector("[data-panel-title]");
      var panelBody = figure.querySelector("[data-panel-body]");
      var panelPrev = figure.querySelector("[data-panel-prev]");
      var panelNext = figure.querySelector("[data-panel-next]");
      var panelClose = figure.querySelector("[data-panel-close]");

      var spots = hotspotBtns.map(function (btn) {
        return {
          label: btn.getAttribute("data-label") || "",
          description: btn.getAttribute("data-desc") || "",
        };
      });

      var activeIndex = null;

      function setActive(index) {
        if (index !== null && (index < 0 || index >= spots.length)) return;
        activeIndex = index;

        hotspotBtns.forEach(function (btn, idx) {
          var isAct = idx === activeIndex;
          btn.classList.toggle("annotated-hotspot--active", isAct);
          btn.setAttribute("aria-pressed", isAct ? "true" : "false");
        });

        pillBtns.forEach(function (btn, idx) {
          var isAct = idx === activeIndex;
          btn.classList.toggle("annotated-shortcut-pill--active", isAct);
          btn.setAttribute("aria-pressed", isAct ? "true" : "false");
        });

        if (!panel) return;
        if (activeIndex === null) {
          panel.hidden = true;
        } else {
          var spot = spots[activeIndex];
          if (panelBadge) {
            panelBadge.textContent = i18n.pointPrefix + (activeIndex + 1) + i18n.pointOf + spots.length;
          }
          if (panelTitle) panelTitle.textContent = spot.label;
          if (panelBody) panelBody.textContent = spot.description;
          panel.hidden = false;
        }
      }

      hotspotBtns.forEach(function (btn, idx) {
        btn.addEventListener("click", function () {
          setActive(activeIndex === idx ? null : idx);
        });
      });

      pillBtns.forEach(function (btn, idx) {
        btn.addEventListener("click", function () {
          setActive(activeIndex === idx ? null : idx);
        });
      });

      if (panelPrev) {
        panelPrev.addEventListener("click", function () {
          if (spots.length === 0) return;
          setActive(activeIndex === null ? 0 : (activeIndex - 1 + spots.length) % spots.length);
        });
      }

      if (panelNext) {
        panelNext.addEventListener("click", function () {
          if (spots.length === 0) return;
          setActive(activeIndex === null ? 0 : (activeIndex + 1) % spots.length);
        });
      }

      if (panelClose) {
        panelClose.addEventListener("click", function () {
          setActive(null);
        });
      }

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && activeIndex !== null) {
          var lb = document.getElementById("editorial-lightbox");
          if (!lb || lb.hidden) {
            setActive(null);
          }
        }
      });

      /* Fallback onError da imagem anotada */
      if (img && stage && fallback) {
        function handleImgFail() {
          stage.hidden = true;
          fallback.hidden = false;
          if (zoomBtn) zoomBtn.hidden = true;
        }
        if (img.complete && img.naturalWidth === 0) {
          handleImgFail();
        } else {
          img.addEventListener("error", handleImgFail);
        }
      }

      /* Modo de calibração (?calibrar=1) */
      if (calibrationMode && stage) {
        stage.classList.add("annotated-image__stage--calibrating");
        var calBar = figure.querySelector("[data-calibration-bar]");
        var calText = figure.querySelector("[data-calibration-text]");
        var calCopy = figure.querySelector("[data-calibration-copy]");
        var calPin = figure.querySelector("[data-calibration-pin]");
        var lastCoords = null;

        if (calBar) calBar.hidden = false;

        stage.addEventListener("click", function (e) {
          if (e.target && e.target.closest("button")) return;
          var rect = stage.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          var x = Math.max(0, Math.min(100, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1))));
          var y = Math.max(0, Math.min(100, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1))));
          lastCoords = { x: x, y: y };
          if (calPin) {
            calPin.style.left = x + "%";
            calPin.style.top = y + "%";
            calPin.hidden = false;
          }
          if (calText) {
            calText.innerHTML = "<code>x: " + x + ", y: " + y + "</code>";
          }
          if (calCopy) {
            calCopy.hidden = false;
            calCopy.textContent = i18n.copyCoords;
          }
        });

        if (calCopy) {
          calCopy.addEventListener("click", function () {
            if (!lastCoords || !navigator.clipboard) return;
            navigator.clipboard
              .writeText('"x": ' + lastCoords.x + ', "y": ' + lastCoords.y)
              .then(function () {
                calCopy.textContent = i18n.copiedCoords;
                window.setTimeout(function () {
                  calCopy.textContent = i18n.copyCoords;
                }, 2000);
              })
              .catch(function () {});
          });
        }
      }
    });
  }

  /* ---------- 5. Fac-símile (transcrição do DOC-02 + fallback de imagem) ---------- */
  function initFacsimiles() {
    var cards = document.querySelectorAll("[data-facsimile-card]");

    cards.forEach(function (card) {
      var toggleBtn = card.querySelector("[data-transcription-toggle]");
      var body = card.querySelector("[data-transcription-body]");
      var labelSpan = card.querySelector("[data-transcription-label]");
      var img = card.querySelector("[data-facsimile-img]");
      var imgFrame = card.querySelector("[data-facsimile-frame]");
      var fallback = card.querySelector("[data-facsimile-fallback]");

      if (toggleBtn && body) {
        toggleBtn.addEventListener("click", function () {
          var willOpen = body.hidden;
          body.hidden = !willOpen;
          toggleBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
          toggleBtn.classList.toggle("editorial-btn--active", willOpen);
          if (labelSpan) {
            labelSpan.textContent = willOpen ? i18n.hideTranscription : i18n.showTranscription;
          }
        });
      }

      if (img && imgFrame && fallback) {
        function handleFail() {
          imgFrame.hidden = true;
          fallback.hidden = false;
        }
        if (img.complete && img.naturalWidth === 0) {
          handleFail();
        } else {
          img.addEventListener("error", handleFail);
        }
      }
    });
  }

  /* ---------- 6. Lightbox modal acessível ---------- */
  function initLightbox() {
    var overlay = document.getElementById("editorial-lightbox");
    if (!overlay) return;

    var closeBtn = overlay.querySelector("[data-lightbox-close]");
    var counterEl = overlay.querySelector("[data-lightbox-counter]");
    var imgEl = overlay.querySelector("[data-lightbox-img]");
    var titleEl = overlay.querySelector("[data-lightbox-title]");
    var captionEl = overlay.querySelector("[data-lightbox-caption]");
    var creditEl = overlay.querySelector("[data-lightbox-credit]");
    var lastTrigger = null;

    function openLightbox(trigger) {
      var src = trigger.getAttribute("data-zoom-src");
      if (!src) return;

      lastTrigger = trigger;
      var title = trigger.getAttribute("data-zoom-title") || "";
      var alt = trigger.getAttribute("data-zoom-alt") || title;
      var date = trigger.getAttribute("data-zoom-date") || "";
      var caption = trigger.getAttribute("data-zoom-caption") || "";
      var credit = trigger.getAttribute("data-zoom-credit") || "";
      var counter = trigger.getAttribute("data-zoom-counter") || title + (date ? " • " + date : "");

      if (imgEl) {
        imgEl.src = src;
        imgEl.alt = alt;
      }
      if (counterEl) counterEl.textContent = counter;
      if (titleEl) titleEl.textContent = title;
      if (captionEl) captionEl.textContent = caption;
      if (creditEl) {
        creditEl.textContent = credit ? i18n.creditPrefix + credit : "";
        creditEl.hidden = !credit;
      }

      overlay.setAttribute("aria-label", i18n.lightboxLabel + title);
      overlay.hidden = false;
      lockBodyScroll(true);
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (overlay.hidden) return;
      overlay.hidden = true;
      lockBodyScroll(false);
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
      lastTrigger = null;
    }

    document.querySelectorAll("[data-zoom-src]").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        openLightbox(trigger);
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", closeLightbox);
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeLightbox();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !overlay.hidden) {
        closeLightbox();
      }
    });
  }

  /* ---------- 7. Contato e colaboração (proteção anti-spam) ---------- */
  function initContactContribute() {
    var box = document.querySelector("[data-contact-box]");
    if (!box) return;

    var mailtoBtn = box.querySelector("[data-contact-mailto]");
    var revealBtn = box.querySelector("[data-contact-reveal]");
    var revealLabel = box.querySelector("[data-contact-reveal-label]");
    var output = box.querySelector("[data-contact-output]");

    function buildContactAddress() {
      var u = ["laecio", "francisco"].join("");
      var d = ["gmail", "com"].join(".");
      return u + String.fromCharCode(64) + d;
    }

    function renderRevealedAddress(addr, copied) {
      if (!output) return;
      output.textContent = "";
      output.appendChild(document.createTextNode(i18n.contactLabel));
      var codeEl = document.createElement("code");
      codeEl.textContent = addr;
      output.appendChild(codeEl);
      if (copied) {
        var statusEl = document.createElement("span");
        statusEl.className = "contact-contribute__copied";
        statusEl.textContent = i18n.contactCopied;
        output.appendChild(statusEl);
      }
      output.hidden = false;
    }

    if (mailtoBtn) {
      mailtoBtn.addEventListener("click", function () {
        var addr = buildContactAddress();
        window.location.href = "mailto:" + addr + "?subject=" + encodeURIComponent(i18n.contactSubject);
      });
    }

    if (revealBtn) {
      revealBtn.addEventListener("click", function () {
        var addr = buildContactAddress();
        revealBtn.setAttribute("aria-expanded", "true");
        if (revealLabel) {
          revealLabel.textContent = i18n.contactCopyAgain;
        }
        renderRevealedAddress(addr, false);

        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard
            .writeText(addr)
            .then(function () {
              renderRevealedAddress(addr, true);
            })
            .catch(function () {});
        }
      });
    }
  }

  /* ---------- Inicialização ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var refreshProgress = initNavigationAndProgress();
    initLanguageSync(refreshProgress);
    initAudioPlayers();
    initHistoricalImages();
    initAnnotatedImages();
    initFacsimiles();
    initLightbox();
    initContactContribute();
  });
})();
