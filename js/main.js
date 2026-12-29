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

      var meta = sectionsMeta.find(function (s) {
        return s.id === activeId;
      });
      if (meta && mobileCounter) {
        mobileCounter.textContent = meta.counterLabel + " • " + currentPct + "%";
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
    updateProgress();

    if ("IntersectionObserver" in window && sectionsMeta.length > 0) {
      var visibleMap = {};
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            visibleMap[entry.target.id] = entry;
          });
          var intersecting = Object.keys(visibleMap)
            .map(function (k) {
              return visibleMap[k];
            })
            .filter(function (e) {
              return e.isIntersecting;
            })
            .sort(function (a, b) {
              return a.boundingClientRect.top - b.boundingClientRect.top;
            });

          if (intersecting.length > 0) {
            renderActiveSection(intersecting[0].target.id);
          }
        },
        { rootMargin: "-18% 0px -58% 0px", threshold: [0, 0.1, 0.25] },
      );

      sectionsMeta.forEach(function (s) {
        observer.observe(s.el);
      });
    }

    renderActiveSection(activeId);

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

  /* ---------- Inicialização ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initNavigationAndProgress();
    initAudioPlayers();
    initHistoricalImages();
    initAnnotatedImages();
    initFacsimiles();
    initLightbox();
  });
})();
document.querySelectorAll("[data-lang-switch]").forEach((link) => {
  link.addEventListener("click", () => {
    const active = document.querySelector(".chapter-rail__link--active");
    const targetId = active?.getAttribute("data-nav-target");
    if (targetId && !link.getAttribute("aria-current")) {
      const base = link.getAttribute("href").split("#")[0];
      link.setAttribute("href", `${base}#${targetId}`);
    }
  });
});
