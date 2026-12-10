(function () {
  "use strict";

  /* 0. Shared helpers: reduced-motion preference + one rAF-throttled scroll/resize loop */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var scrollFns = [], scrollQueued = false;
  function runScrollFns() {
    scrollQueued = false;
    for (var i = 0; i < scrollFns.length; i++) scrollFns[i]();
  }
  function queueScrollFns() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(runScrollFns);
  }
  function onScrollFrame(fn) {
    scrollFns.push(fn);
    fn();
  }
  window.addEventListener("scroll", queueScrollFns, { passive: true });
  window.addEventListener("resize", queueScrollFns, { passive: true });

  /* 1. Opening Preloader Curtain — waits for page load (min 480ms so it doesn't flash, max 3s so it never hangs) */
  var preloader = document.getElementById("jhPreloader");
  if (preloader) {
    var preloaderStart = performance.now();
    var preloaderDone = false;
    function hidePreloader() {
      if (preloaderDone) return;
      preloaderDone = true;
      var wait = Math.max(0, 480 - (performance.now() - preloaderStart));
      setTimeout(function () { preloader.classList.add("is-done"); }, wait);
    }
    if (document.readyState === "complete") hidePreloader();
    else window.addEventListener("load", hidePreloader);
    setTimeout(hidePreloader, 3000);
  }

  /* 2. Soft Ambient Trailing Cursor — animation loop only runs while the cursor is catching up */
  var cursor = document.getElementById("jhCursor");
  if (cursor && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var cx = -100, cy = -100, tx = -100, ty = -100, cursorRunning = false;
    function followCursor() {
      cx += (tx - cx) * 0.24;
      cy += (ty - cy) * 0.24;
      if (Math.abs(tx - cx) < 0.1 && Math.abs(ty - cy) < 0.1) { cx = tx; cy = ty; cursorRunning = false; }
      cursor.style.left = cx.toFixed(1) + "px";
      cursor.style.top = cy.toFixed(1) + "px";
      if (cursorRunning) requestAnimationFrame(followCursor);
    }
    document.addEventListener("mousemove", function (e) {
      cursor.classList.add("is-active");
      tx = e.clientX;
      ty = e.clientY;
      if (!cursorRunning) { cursorRunning = true; requestAnimationFrame(followCursor); }
    }, { passive: true });
    document.addEventListener("mouseleave", function () {
      cursor.classList.remove("is-active");
    });
    // Delegated so elements created later (wordmark slots, cloned service cards) also trigger hover
    var cursorHoverSel = "a, button, .book_spine, .service_card, .morph-cta_track, .wm-slot";
    document.addEventListener("mouseover", function (e) {
      var t = e.target;
      cursor.classList.toggle("is-hover", !!(t && t.closest && t.closest(cursorHoverSel)));
    }, { passive: true });
  }

  /* 3. Navbar Tile Theme + Resources Drawer + Mobile Drawer + Back To Top */
  var nav = document.getElementById("jhNav");
  var resBtn = document.getElementById("jhResourcesBtn");
  var resDrawer = document.getElementById("jhResourcesDrawer");
  var burgerBtn = document.getElementById("jhBurgerBtn");
  var mobDrawer = document.getElementById("jhMobDrawer");
  var backTopBtn = document.getElementById("jhBackToTop");

  function setResourcesOpen(open) {
    if (!resDrawer || !resBtn) return;
    resDrawer.classList.toggle("is-open", open);
    resBtn.setAttribute("aria-expanded", open ? "true" : "false");
    resDrawer.setAttribute("aria-hidden", open ? "false" : "true");
    resDrawer.inert = !open;
  }

  if (resBtn && resDrawer) {
    resBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setResourcesOpen(!resDrawer.classList.contains("is-open"));
    });
    document.addEventListener("click", function (e) {
      if (resDrawer.classList.contains("is-open") && !resDrawer.contains(e.target) && e.target !== resBtn) {
        setResourcesOpen(false);
      }
    });
  }

  if (burgerBtn && mobDrawer) {
    burgerBtn.addEventListener("click", function () {
      var open = !mobDrawer.classList.contains("is-open");
      mobDrawer.classList.toggle("is-open", open);
      burgerBtn.setAttribute("aria-expanded", open ? "true" : "false");
      burgerBtn.textContent = open ? "close" : "menu";
    });
    mobDrawer.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        mobDrawer.classList.remove("is-open");
        burgerBtn.setAttribute("aria-expanded", "false");
        burgerBtn.textContent = "menu";
      });
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      setResourcesOpen(false);
      if (mobDrawer && mobDrawer.classList.contains("is-open") && burgerBtn) {
        mobDrawer.classList.remove("is-open");
        burgerBtn.setAttribute("aria-expanded", "false");
        burgerBtn.textContent = "menu";
      }
    }
  });

  if (backTopBtn) {
    backTopBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* Match JanesHaus: Hero & Nav tiles invert smoothly to #f3f3ef light theme once scroll > 35% hero height */
  var heroEl = document.querySelector(".section_hero");
  function updateNavOnScroll() {
    if (backTopBtn) backTopBtn.classList.toggle("is-visible", window.scrollY > 520);
    if (!nav || !heroEl) return;
    var heroThreshold = heroEl.offsetHeight * 0.35;
    var pastHeroTrigger = window.scrollY > heroThreshold;
    nav.classList.toggle("is-light", pastHeroTrigger);
    heroEl.classList.toggle("is-light-mode", pastHeroTrigger);
  }
  onScrollFrame(updateNavOnScroll);

  /* 4. Hero Wordmark Entrance, Liquid Morphing (u1, r, u2) + Wild Typographic Hover Swaps + Wonderland Letter Stretch */
  var wlEl = document.getElementById("wonderlandWord");
  if (wlEl) {
    var wlText = wlEl.textContent.trim();
    wlEl.textContent = "";
    var wlSpans = Array.from(wlText).map(function (ch) {
      var s = document.createElement("span");
      s.className = "wonderland_letter";
      s.textContent = ch;
      wlEl.appendChild(s);
      return s;
    });
    var wlLink = wlEl.closest(".hero_wonderland");
    if (wlLink) {
      wlLink.addEventListener("mouseenter", function () {
        wlSpans.forEach(function (s, idx) {
          var sy = 1.7 + ((idx % 4) * 0.45);
          var sk = (idx % 2 === 0 ? -7 : 7);
          setTimeout(function () {
            s.style.transform = "scaleY(" + sy.toFixed(2) + ") skewX(" + sk + "deg)";
            s.style.color = idx % 2 === 0 ? "#ffbcd9" : "";
          }, idx * 24);
        });
      });
      wlLink.addEventListener("mouseleave", function () {
        wlSpans.forEach(function (s) {
          s.style.transform = "";
          s.style.color = "";
        });
      });
    }
  }

  var wmRow = document.getElementById("heroWordmark");
  var brandPalette = ["#ffbcd9", "#e02e2a", "#aed2f0", "#54a48a", "#bfaa11", "#3d54ec"];

  function parseNums(str) {
    var nums = str.match(/-?\d*\.?\d+/g);
    return nums ? nums.map(Number) : [];
  }

  function animateMorphPath(pathEl, fromD, toD, duration) {
    if (!pathEl) return;
    if (pathEl._morphRaf) cancelAnimationFrame(pathEl._morphRaf);
    var parts = toD.split(/-?\d*\.?\d+/);
    var fromN = parseNums(fromD);
    var toN = parseNums(toD);
    if (fromN.length !== toN.length || !fromN.length) {
      pathEl.setAttribute("d", toD);
      return;
    }
    var startT = performance.now();
    function frame(now) {
      var u = Math.min(1, (now - startT) / duration);
      var c = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      var out = parts[0];
      for (var i = 0; i < toN.length; i++) {
        var val = fromN[i] + (toN[i] - fromN[i]) * c;
        out += val.toFixed(1) + (parts[i + 1] || "");
      }
      pathEl.setAttribute("d", out);
      if (u < 1) pathEl._morphRaf = requestAnimationFrame(frame);
    }
    pathEl._morphRaf = requestAnimationFrame(frame);
  }

  var wmData = window.JH_WORDMARK_DATA;
  if (wmRow && wmData && wmData.slots) {
    var svgNS = "http://www.w3.org/2000/svg";
    var stateIdx = { u1: 1, r: 2, u2: 2 };
    var slotEls = {};

    wmData.slots.forEach(function (cfg, idx) {
      var span = document.createElement("span");
      span.className = "wm-slot";
      span.style.width = cfg.em + "em";
      span.setAttribute("data-morph", cfg.id);

      var svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("viewBox", "0 -810 " + cfg.w + " 820");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");

      var pathEl = document.createElementNS(svgNS, "path");
      pathEl.setAttribute("fill-rule", "evenodd");
      var initD = cfg.base;
      if (wmData.morphs && wmData.morphs[cfg.id] && wmData.morphs[cfg.id][stateIdx[cfg.id]]) {
        initD = wmData.morphs[cfg.id][stateIdx[cfg.id]];
      }
      pathEl.setAttribute("d", initD);
      svg.appendChild(pathEl);
      span.appendChild(svg);
      wmRow.appendChild(span);
      slotEls[cfg.id] = { span: span, path: pathEl };

      setTimeout(function () {
        span.classList.add("is-ready");
      }, 180 + idx * 55);

      var hoverTimer = null;
      span.addEventListener("mouseenter", function () {
        if (hoverTimer) clearInterval(hoverTimer);
        // Pause the auto-morph on this slot so it doesn't fight the hover swaps
        span._hovered = true;
        if (pathEl._morphRaf) { cancelAnimationFrame(pathEl._morphRaf); pathEl._morphRaf = null; }
        var step = 0;
        var alts = wmData.hovers && wmData.hovers[cfg.id];
        function flashAlt() {
          step++;
          span.style.color = brandPalette[(idx + step) % brandPalette.length];
          if (alts && alts.length) {
            var v = step % alts.length;
            pathEl.setAttribute("d", alts[v]);
          }
        }
        flashAlt();
        hoverTimer = setInterval(flashAlt, 165);
      });

      span.addEventListener("mouseleave", function () {
        if (hoverTimer) { clearInterval(hoverTimer); hoverTimer = null; }
        span._hovered = false;
        if (pathEl._morphRaf) { cancelAnimationFrame(pathEl._morphRaf); pathEl._morphRaf = null; }
        span.style.color = "";
        if (wmData.morphs && wmData.morphs[cfg.id]) {
          pathEl.setAttribute("d", wmData.morphs[cfg.id][stateIdx[cfg.id]]);
        } else {
          pathEl.setAttribute("d", cfg.base);
        }
      });
    });

    // Continuous 620ms liquid Bezier morphing cycling naturally across slots 1 (u1), 5 (r), 7 (u2)
    var morphKeys = ["u1", "r", "u2"];
    var morphTurn = 0;
    function scheduleNextMorph() {
      setTimeout(function () {
        var k = morphKeys[morphTurn % morphKeys.length];
        morphTurn++;
        var ref = slotEls[k];
        var list = wmData.morphs && wmData.morphs[k];
        if (ref && list && list.length > 1 && !ref.span._hovered) {
          stateIdx[k] = (stateIdx[k] + 1) % list.length;
          animateMorphPath(ref.path, ref.path.getAttribute("d"), list[stateIdx[k]], 620);
        }
        scheduleNextMorph();
      }, 540 + Math.random() * 280);
    }
    if (!reduceMotion) scheduleNextMorph();
  }

  /* 5. Image Flash Showcase (Viewport-gated fast cuts matching imagecycle) */
  var flashSection = document.querySelector(".section_image-flash");
  var flashImgs = document.querySelectorAll(".image-flash_image");
  if (flashSection && flashImgs.length && !reduceMotion) {
    var fIdx = 0, flashVisible = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (ents) {
        flashVisible = ents[0].isIntersecting;
      }, { threshold: 0.05 }).observe(flashSection);
    }
    setInterval(function () {
      if (!flashVisible) return;
      flashImgs[fIdx].classList.remove("is-active");
      fIdx = (fIdx + 1) % flashImgs.length;
      flashImgs[fIdx].classList.add("is-active");
    }, 1500);
  }

  /* 6. Featured Work Smooth RGB Background Transition + Rotating Seal + Color-Cycling Typewriter */
  var workSection = document.getElementById("work");
  var sealWrap = document.getElementById("fallgirlSeal");
  var sealRing = document.getElementById("fallgirlSealSvg");
  var typingWordEl = document.getElementById("workTypingWord");
  var typingItems = [
    { word: "designs", light: "#560001", dark: "#ffbcd9" },
    { word: "brands", light: "#3d54ec", dark: "#fff275" },
    { word: "packaging", light: "#02251f", dark: "#f3f3ef" },
    { word: "websites", light: "#e02e2a", dark: "#aed2f0" },
    { word: "campaigns", light: "#54a48a", dark: "#ffbcd9" }
  ];

  var wordIdx = 0, charIdx = typingItems[0].word.length, deleting = false, isRedZone = false;
  function paintTypingWord() {
    if (!typingWordEl) return;
    var item = typingItems[wordIdx];
    typingWordEl.style.color = isRedZone ? item.dark : item.light;
  }
  if (typingWordEl) {
    paintTypingWord();
    setInterval(function () {
      var cur = typingItems[wordIdx].word;
      if (!deleting) {
        if (charIdx < cur.length) { charIdx++; typingWordEl.textContent = cur.slice(0, charIdx); }
        else { deleting = true; }
      } else {
        if (charIdx > 0) { charIdx--; typingWordEl.textContent = cur.slice(0, charIdx); }
        else { deleting = false; wordIdx = (wordIdx + 1) % typingItems.length; paintTypingWord(); }
      }
    }, 155);
  }

  function lerpRgb(c1, c2, t) {
    var r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    var g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    var b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return "rgb(" + r + "," + g + "," + b + ")";
  }
  var cBlush = [255, 188, 217];   // #ffbcd9
  var cRed = [224, 46, 42];       // #e02e2a
  var cPeriwinkle = [174, 210, 240]; // #aed2f0

  function updateWorkScroll() {
    if (!workSection) return;
    var r = workSection.getBoundingClientRect();
    var p = Math.max(0, Math.min(1, (window.innerHeight * 0.45 - r.top) / Math.max(1, r.height - window.innerHeight * 0.35)));

    if (p < 0.42) {
      workSection.style.backgroundColor = lerpRgb(cBlush, cRed, p / 0.42);
    } else if (p < 0.85) {
      workSection.style.backgroundColor = lerpRgb(cRed, cPeriwinkle, (p - 0.42) / 0.43);
    } else {
      workSection.style.backgroundColor = "rgb(174,210,240)";
    }

    var nowInverse = p > 0.24 && p < 0.66;
    if (nowInverse !== isRedZone) {
      isRedZone = nowInverse;
      workSection.classList.toggle("is-inverse", isRedZone);
      paintTypingWord();
    }

    if (sealRing && sealWrap) {
      var deg = (window.scrollY * 0.22) - 20;
      var swayX = Math.sin(p * Math.PI * 3.5) * 26;
      sealWrap.style.transform = "translate3d(" + swayX.toFixed(1) + "px, 0, 0)";
      sealRing.style.transform = "rotate(" + deg.toFixed(1) + "deg)";
    }
  }
  onScrollFrame(updateWorkScroll);

  /* 7. What We Do: Seamless Cloned Infinite + Draggable Marquee */
  var svcViewport = document.getElementById("servicesViewport");
  var svcTrack = document.getElementById("servicesTrack");
  if (svcViewport && svcTrack) {
    var firstGroup = svcTrack.querySelector(".services_group");
    if (firstGroup) {
      var clone = firstGroup.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      svcTrack.appendChild(clone);
      // With few cards, add extra copies so very wide screens never show a gap
      var copies = 0;
      while (svcTrack.scrollWidth < firstGroup.offsetWidth + svcViewport.offsetWidth + 50 && copies < 4) {
        svcTrack.appendChild(clone.cloneNode(true));
        copies++;
      }
    }

    var offset = 0, isDragging = false, startDragX = 0, startOffset = 0, dragMoved = 0, autoPause = false;
    function wrapOffset() {
      var half = firstGroup ? firstGroup.offsetWidth : 1;
      if (half <= 0) return;
      while (offset >= half) offset -= half;
      while (offset < 0) offset += half;
      svcTrack.style.transform = "translate3d(" + (-offset).toFixed(1) + "px, 0, 0)";
    }

    svcViewport.addEventListener("pointerdown", function (e) {
      isDragging = true;
      autoPause = true;
      dragMoved = 0;
      startDragX = e.clientX;
      startOffset = offset;
      svcViewport.classList.add("is-grabbing");
    });
    window.addEventListener("pointermove", function (e) {
      if (!isDragging) return;
      var dx = e.clientX - startDragX;
      dragMoved = Math.max(dragMoved, Math.abs(dx));
      offset = startOffset - dx;
      wrapOffset();
    });
    // pointercancel fires on touch when the browser takes over (e.g. vertical scroll) — must end the drag too
    function endSvcDrag(e) {
      if (!isDragging) return;
      isDragging = false;
      svcViewport.classList.remove("is-grabbing");
      // Touch has no mouseleave, so always resume; mouse resumes unless still hovering
      setTimeout(function () { autoPause = false; }, 600);
    }
    window.addEventListener("pointerup", endSvcDrag);
    window.addEventListener("pointercancel", endSvcDrag);
    svcTrack.addEventListener("click", function (e) {
      if (dragMoved > 8) e.preventDefault();
    }, true);
    // Marquee keeps moving on hover (only pauses while dragging)

    // Auto-scroll only while the section is on screen (and never with reduced motion); drag always works
    var svcVisible = true, svcRunning = false;
    function tickMarquee() {
      if (!svcVisible) { svcRunning = false; return; }
      if (!autoPause && !isDragging) {
        offset += 0.65;
        wrapOffset();
      }
      requestAnimationFrame(tickMarquee);
    }
    function startMarquee() {
      if (reduceMotion || svcRunning) return;
      svcRunning = true;
      requestAnimationFrame(tickMarquee);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (ents) {
        svcVisible = ents[0].isIntersecting;
        if (svcVisible) startMarquee();
      }).observe(svcViewport);
    }
    startMarquee();
  }

  /* 8. About: Expanding Inline Thumbnails & Subtle Image Parallax */
  var beliefsSection = document.getElementById("about");
  var beliefsImg = document.getElementById("beliefsParallaxImg");
  if (beliefsSection && "IntersectionObserver" in window) {
    new IntersectionObserver(function (ents) {
      if (ents[0].isIntersecting) beliefsSection.classList.add("is-inview");
    }, { threshold: 0.25 }).observe(beliefsSection);
  }
  if (beliefsImg && beliefsSection && !reduceMotion) {
    onScrollFrame(function () {
      var r = beliefsSection.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return; // off screen — skip work
      var p = Math.max(0, Math.min(1, (window.innerHeight - r.top) / (window.innerHeight + r.height)));
      var sc = 1.12 - p * 0.1;
      beliefsImg.style.transform = "scale(" + sc.toFixed(3) + ")";
    });
  }

  /* 9. Bookshelf Accordion (Hover + Click open cleanly) */
  var books = document.querySelectorAll(".book_component");
  function openBook(targetBook) {
    books.forEach(function (b) {
      var open = b === targetBook;
      b.classList.toggle("is-open", open);
      var sp = b.querySelector(".book_spine");
      if (sp) sp.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  books.forEach(function (book) {
    book.addEventListener("click", function () { openBook(book); });
    book.addEventListener("mouseenter", function () { openBook(book); });
  });

  /* 10. Statement Scroll Word-by-Word Reveal */
  var revealEl = document.getElementById("scrollRevealCopy");
  if (revealEl) {
    var words = revealEl.textContent.trim().split(/\s+/);
    revealEl.innerHTML = "";
    var spans = words.map(function (w) {
      var s = document.createElement("span");
      s.className = "reveal-word";
      s.textContent = w + " ";
      revealEl.appendChild(s);
      return s;
    });
    function updateWordReveal() {
      var r = revealEl.getBoundingClientRect();
      var prog = Math.max(0, Math.min(1, (window.innerHeight * 0.85 - r.top) / (window.innerHeight * 0.45 + r.height)));
      var lit = Math.round(prog * spans.length);
      for (var i = 0; i < spans.length; i++) spans[i].classList.toggle("is-lit", i < lit);
    }
    onScrollFrame(updateWordReveal);
  }

  /* 11. Morph CTA Village — True 8-Vertex Silhouette & RGB Color Interpolation */
  var morphTrack = document.getElementById("morphTrack");
  var morphButton = document.getElementById("morphButton");
  var morphPath = document.getElementById("morphActivePath");
  var morphNames = document.querySelectorAll(".morph-cta_name");

  // Every house has exact 8 (x, y) pairs in viewBox 128x84 so vertex morphing is seamless
  var morphHouses = [
    {
      rgb: [86, 0, 1], // #560001
      pts: [[24,84],[24,38],[36,38],[36,22],[64,8],[84,23],[104,38],[104,84]]
    },
    {
      rgb: [61, 84, 236], // #3d54ec
      pts: [[14,84],[14,34],[26,22],[52,14],[74,14],[96,14],[114,34],[114,84]]
    },
    {
      rgb: [84, 164, 138], // #54a48a
      pts: [[16,84],[16,32],[28,24],[40,16],[64,2],[88,16],[112,32],[112,84]]
    },
    {
      rgb: [224, 46, 42], // #e02e2a
      pts: [[10,84],[10,56],[22,47],[36,38],[64,38],[88,38],[118,56],[118,84]]
    },
    {
      rgb: [191, 170, 17], // #bfaa11
      pts: [[14,84],[14,42],[28,39],[44,36],[64,26],[92,36],[114,42],[114,84]]
    }
  ];

  function updateMorphAtRatio(ratio) {
    var clamped = Math.max(0.08, Math.min(0.92, ratio));
    var norm = (clamped - 0.08) / 0.84;
    var exact = norm * (morphHouses.length - 1);
    var i0 = Math.min(morphHouses.length - 2, Math.max(0, Math.floor(exact)));
    var t = exact - i0;
    var h0 = morphHouses[i0], h1 = morphHouses[i0 + 1];

    if (morphButton) morphButton.style.left = (clamped * 100).toFixed(2) + "%";
    if (morphPath) {
      var dStr = "M" + h0.pts.map(function (p, idx) {
        var nx = p[0] + (h1.pts[idx][0] - p[0]) * t;
        var ny = p[1] + (h1.pts[idx][1] - p[1]) * t;
        return nx.toFixed(1) + " " + ny.toFixed(1);
      }).join(" L") + " Z";
      morphPath.setAttribute("d", dStr);
      morphPath.setAttribute("fill", lerpRgb(h0.rgb, h1.rgb, t));
    }

    var activeIdx = Math.round(exact);
    morphNames.forEach(function (n, i) { n.classList.toggle("is-active", i === activeIdx); });
  }

  if (morphTrack) {
    morphTrack.addEventListener("mousemove", function (e) {
      var r = morphTrack.getBoundingClientRect();
      updateMorphAtRatio((e.clientX - r.left) / Math.max(1, r.width));
    });
    morphTrack.addEventListener("touchmove", function (e) {
      if (!e.touches || !e.touches[0]) return;
      var r = morphTrack.getBoundingClientRect();
      updateMorphAtRatio((e.touches[0].clientX - r.left) / Math.max(1, r.width));
    }, { passive: true });
    updateMorphAtRatio(0.5);
  }

  /* 12. Newsletter Submit Feedback + Confetti */
  var nlForm = document.getElementById("newsletterForm");
  var nlBtn = document.getElementById("newsletterSubmitBtn");
  if (nlForm && nlBtn) {
    nlForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var inp = document.getElementById("newsletterEmail");
      if (!inp || !inp.value.trim()) return;
      if (!inp.checkValidity()) { inp.reportValidity(); return; }
      // NOTE: no backend wired yet — hook up a real endpoint (Mailchimp / PHP mailer) here
      var originalLabel = nlBtn.dataset.label || nlBtn.textContent;
      nlBtn.dataset.label = originalLabel;
      nlBtn.textContent = "subscribed ✓ welcome to brand tl;dr";
      nlBtn.style.background = "#54a48a";
      nlBtn.style.color = "#17151a";
      inp.value = "";
      clearTimeout(nlBtn._resetTimer);
      nlBtn._resetTimer = setTimeout(function () {
        nlBtn.textContent = originalLabel;
        nlBtn.style.background = "";
        nlBtn.style.color = "";
      }, 4000);
    });
  }

  /* 13. Reviews Carousel (Zero extra quote punctuation, direct flank arrows) */
  var reviews = [
    {
      brand: "GRABZ CONFECTIONERY",
      img: "home-v2/assets/work/grabz-1.webp",
      quote: "Buttercup transformed our confectionery shelf presence completely. Their 3D packaging hierarchy helped retailers notice us in under three seconds and doubled festive distributor orders across Gujarat.",
      extra: " From mascot flavor coding to press-ready rotogravure cylinders, Sneha's studio nailed every milestone cleanly.",
      author: "Founder, Grabz Foods"
    },
    {
      brand: "PARISHRAM GIFTING",
      img: "home-v2/assets/work/parishram-1.jpg",
      quote: "Working with Buttercup felt like having a creative director right at the boardroom table. Our corporate festive hampers evolved from commodity boxes into flagship luxury keepsakes.",
      extra: " Their structural die-lines and metallic foil specs elevated average order values significantly.",
      author: "Director, Parishram Exim"
    },
    {
      brand: "VILASA AMBROSIA",
      img: "home-v2/assets/work/vilasa-1.jpg",
      quote: "True aesthetic restraint combined with commercial clarity. Buttercup crafted a botanical identity system that performs effortlessly across frosted glass bottles and luxury export kits.",
      extra: " Every touchpoint feels calm, cohesive, and unmistakably premium.",
      author: "Co-Founder, Vilasa Ambrosia"
    },
    {
      brand: "TASTYCRAFTS B2B",
      img: "home-v2/assets/work/tastycrafts-1.jpg",
      quote: "Buttercup turned a complex B2B bakery decorations line into a crave-worthy brand that pastry chefs and modern trade buyers instantly recognize.",
      extra: " Their bold color architecture simplified SKU discovery across distributors.",
      author: "Managing Partner, Tastycrafts"
    }
  ];

  var revIdx = 0, revExpanded = false;
  var revImg = document.getElementById("reviewImg");
  var revBrand = document.getElementById("reviewBrand");
  var revQuote = document.getElementById("reviewQuote");
  var revAuthor = document.getElementById("reviewAuthor");
  var revMore = document.getElementById("reviewReadMore");
  var revPrev = document.getElementById("reviewPrev");
  var revNext = document.getElementById("reviewNext");

  function renderReview() {
    var item = reviews[revIdx];
    if (revImg) { revImg.src = item.img; revImg.alt = item.brand + " showcase"; }
    if (revBrand) revBrand.textContent = "(" + item.brand + ")";
    if (revQuote) revQuote.textContent = item.quote + (revExpanded ? item.extra : "");
    if (revAuthor) revAuthor.textContent = item.author;
    if (revMore) revMore.textContent = revExpanded ? "show less" : "read more";
  }
  if (revMore) revMore.addEventListener("click", function () { revExpanded = !revExpanded; renderReview(); });
  if (revPrev) revPrev.addEventListener("click", function () { revExpanded = false; revIdx = (revIdx - 1 + reviews.length) % reviews.length; renderReview(); });
  if (revNext) revNext.addEventListener("click", function () { revExpanded = false; revIdx = (revIdx + 1) % reviews.length; renderReview(); });

  /* 14. Footer Interactive 2D Rigid-Body Stacking Physics Solver */
  var stage = document.getElementById("footerFallingStage");
  var heading = document.getElementById("footerFallingHeading");
  if (stage && heading && "IntersectionObserver" in window && !reduceMotion) {
    var started = false;
    var bodies = [];
    var stageVisible = false, physicsRunning = false;
    function startPhysicsLoop() {
      if (physicsRunning || !started) return;
      physicsRunning = true;
      requestAnimationFrame(step);
    }

    function bootPhysics() {
      if (started) return;
      started = true;
      stage.classList.add("is-live");

      var sRect = stage.getBoundingClientRect();
      var wordEls = Array.from(heading.querySelectorAll(".footer_falling-word"));
      bodies = wordEls.map(function (el, idx) {
        var r = el.getBoundingClientRect();
        return {
          el: el,
          w: r.width,
          h: r.height * 0.92,
          x: (r.left - sRect.left) + (Math.random() - 0.5) * 28,
          y: r.top - sRect.top,
          vx: (Math.random() - 0.5) * 3.6,
          vy: 0,
          rot: 0,
          vrot: (Math.random() - 0.5) * 1.4,
          targetRot: ((idx % 2 === 0 ? 1 : -1) * (4 + Math.random() * 12)),
          delay: (idx % 7) * 2 + Math.random() * 6,
          drag: false
        };
      });

      bodies.forEach(function (b) {
        b.el.style.position = "absolute";
        b.el.style.left = "0";
        b.el.style.top = "0";
        b.el.style.margin = "0";
        b.el.style.transform = "translate3d(" + b.x + "px," + b.y + "px,0)";

        b.el.addEventListener("pointerdown", function (e) {
          b.drag = true;
          b.vx = 0; b.vy = 0;
          stage.classList.add("is-dragging");
          b.el.setPointerCapture(e.pointerId);
          b._lx = e.clientX; b._ly = e.clientY;
        });
        b.el.addEventListener("pointermove", function (e) {
          if (!b.drag) return;
          var dx = e.clientX - b._lx;
          var dy = e.clientY - b._ly;
          b.x += dx; b.y += dy;
          b.vx = dx * 0.5; b.vy = dy * 0.5;
          b._lx = e.clientX; b._ly = e.clientY;
        });
        // End drag on up, cancel (touch scroll takeover) or lost capture — otherwise word freezes mid-air
        function endWordDrag() {
          if (!b.drag) return;
          b.drag = false;
          stage.classList.remove("is-dragging");
        }
        b.el.addEventListener("pointerup", endWordDrag);
        b.el.addEventListener("pointercancel", endWordDrag);
        b.el.addEventListener("lostpointercapture", endWordDrag);
      });

      startPhysicsLoop();
    }

    var tick = 0;
    function step() {
      // Pause the simulation while the footer is off screen; resumes via the observer below
      if (!stageVisible) { physicsRunning = false; return; }
      tick++;
      var maxW = stage.clientWidth;
      var floorY = stage.clientHeight - 4;

      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (tick < b.delay || b.drag) continue;
        b.vy += 0.55;
        b.x += b.vx;
        b.y += b.vy;
        b.rot += (b.targetRot - b.rot) * 0.05;
        b.vx *= 0.96;

        if (b.x < 8) { b.x = 8; b.vx = Math.abs(b.vx) * 0.45; }
        if (b.x + b.w > maxW - 8) { b.x = maxW - 8 - b.w; b.vx = -Math.abs(b.vx) * 0.45; }
        if (b.y + b.h > floorY) {
          b.y = floorY - b.h;
          b.vy = -b.vy * 0.18;
          b.vx *= 0.72;
          if (Math.abs(b.vy) < 0.6) b.vy = 0;
        }
      }

      // Pairwise 2D AABB collision + stacking resolution so words pile legibly instead of collapsing
      for (var pass = 0; pass < 4; pass++) {
        for (var i = 0; i < bodies.length; i++) {
          var a = bodies[i];
          if (tick < a.delay) continue;
          for (var j = i + 1; j < bodies.length; j++) {
            var c = bodies[j];
            if (tick < c.delay) continue;
            var ax = a.x + a.w * 0.5, ay = a.y + a.h * 0.5;
            var cx2 = c.x + c.w * 0.5, cy2 = c.y + c.h * 0.5;
            var ox = (a.w * 0.52 + c.w * 0.52) - Math.abs(ax - cx2);
            var oy = (a.h * 0.52 + c.h * 0.52) - Math.abs(ay - cy2);
            if (ox > 0 && oy > 0) {
              if (ox < oy * 0.95) {
                var pushX = (ax < cx2 ? -ox : ox) * 0.5;
                if (!a.drag) a.x += pushX;
                if (!c.drag) c.x -= pushX;
                a.vx *= 0.85; c.vx *= 0.85;
              } else {
                if (ay < cy2) {
                  if (!a.drag) a.y -= oy;
                  if (a.vy > 0) a.vy = 0;
                } else {
                  if (!c.drag) c.y -= oy;
                  if (c.vy > 0) c.vy = 0;
                }
              }
            }
          }
        }
      }

      for (var k = 0; k < bodies.length; k++) {
        var bd = bodies[k];
        if (bd.x < 8) bd.x = 8;
        if (bd.x + bd.w > maxW - 8) bd.x = maxW - 8 - bd.w;
        if (bd.y + bd.h > floorY) bd.y = floorY - bd.h;
        bd.el.style.transform = "translate3d(" + bd.x.toFixed(1) + "px," + bd.y.toFixed(1) + "px,0) rotate(" + bd.rot.toFixed(1) + "deg)";
      }

      requestAnimationFrame(step);
    }

    var obs = new IntersectionObserver(function (ents) {
      ents.forEach(function (ent) { if (ent.isIntersecting) bootPhysics(); });
    }, { threshold: 0.35 });
    obs.observe(stage);

    new IntersectionObserver(function (ents) {
      stageVisible = ents[0].isIntersecting;
      if (stageVisible) startPhysicsLoop();
    }).observe(stage);
  }
})();
