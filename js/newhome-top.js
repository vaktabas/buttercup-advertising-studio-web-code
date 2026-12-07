/**
 * Buttercup Advertising Studio — New Homepage Top Layer Controller
 * - Exact Sadu Media Preloader (WE ARE / BUTTERCUP -> Hero Zoom)
 * - Hero Green-Light Video Autoplay, Live Clock, Click-to-Copy Email, Mobile Nav
 * - GSAP ScrollTrigger: Why Choose Us 360vh Sticky Green -> Black Sweep
 * - Seamless Scroll Sync with Original Brand Identity Creators (.om-section-wrap) & #web2Rest
 */
(function () {
  "use strict";

  function updateViewportVars() {
    document.documentElement.style.setProperty("--vh-initial", window.innerHeight / 100 + "px");
  }

  function saduUnitPx() {
    var w = window.innerWidth;
    var base = w >= 1200 ? 1440 : w >= 1024 ? 1024 : w >= 768 ? 768 : 393;
    return 10 * (w / base);
  }

  function splitTitle(el) {
    var rawText = (el.dataset.originalText || el.textContent).trim();
    el.dataset.originalText = rawText;
    el.innerHTML = "";

    var lineEl = document.createElement("span");
    lineEl.className = "line";
    var chars = [];
    var words = rawText.split(/\s+/);

    words.forEach(function (wordStr, wIdx) {
      var wordEl = document.createElement("span");
      wordEl.className = "word";

      for (var i = 0; i < wordStr.length; i++) {
        var charEl = document.createElement("span");
        charEl.className = "char";
        charEl.textContent = wordStr[i];
        wordEl.appendChild(charEl);
        chars.push(charEl);
      }

      lineEl.appendChild(wordEl);

      if (wIdx < words.length - 1) {
        var spaceEl = document.createElement("span");
        spaceEl.className = "space";
        spaceEl.innerHTML = "&nbsp;";
        lineEl.appendChild(spaceEl);
      }
    });

    el.appendChild(lineEl);
    return { lines: [lineEl], chars: chars };
  }

  /* =========================================================================
     1. SADU MEDIA BUTTERCUP PRELOADER
     ========================================================================= */
  function bootSaduLoader() {
    var el = document.getElementById("saduLoader");
    var fadeEl = document.getElementById("saduFade");
    if (!el || !window.gsap) {
      if (el) el.style.display = "none";
      if (fadeEl) fadeEl.style.display = "none";
      document.documentElement.style.overflow = "";
      return;
    }

    if (window.CustomEase) {
      gsap.registerPlugin(CustomEase);
      CustomEase.create("beaucoup.alpha", ".25, .46, .45, .9");
    }
    if (window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
    }

    updateViewportVars();
    window.scrollTo(0, 0);
    document.documentElement.style.overflow = "hidden";

    var tintEl = document.getElementById("saduLoaderTint");
    var mediasWrapperEl = el.querySelector(".sadu-loader__medias");
    var mediaEls = el.querySelectorAll(".sadu-loader__media");
    var phDesktopEl = el.querySelector(".sadu-loader__placeholder-desktop");
    var phMobileEl = el.querySelector(".sadu-loader__placeholder-mobile");
    var titleEls = el.querySelectorAll(".sadu-loader__title");
    var isMobile = window.innerWidth < 1200;

    gsap.set(el, { display: "flex", autoAlpha: 1 });
    if (fadeEl) gsap.set(fadeEl, { autoAlpha: 1 });
    if (tintEl) gsap.set(tintEl, { autoAlpha: 1 });

    var fontsReady = (document.fonts && document.fonts.ready)
      ? Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 60); })])
      : Promise.resolve();

    fontsReady.then(function () {
      var bounds = el.getBoundingClientRect();
      var wrapperBounds = mediasWrapperEl.getBoundingClientRect();
      var placeholderBounds = (isMobile ? phMobileEl : phDesktopEl).getBoundingClientRect();

      var medias = Array.from(mediaEls, function (mEl) {
        var heroPreview = mEl.querySelector(".sadu-loader__hero-preview");
        var img = heroPreview ? null : mEl.querySelector("img");
        return { el: mEl, heroPreview: heroPreview, image: img };
      });

      var titles = Array.from(titleEls, function (tEl) {
        var splitted = splitTitle(tEl);
        return { bounds: tEl.getBoundingClientRect(), el: tEl, splitted: splitted };
      });

      medias.forEach(function (item, idx) {
        if (idx === medias.length - 1) {
          var scaleVal = Math.max(
            placeholderBounds.height / wrapperBounds.height,
            placeholderBounds.width / wrapperBounds.width
          ) + 0.25;
          gsap.set(item.el, { autoAlpha: 0 });
          if (item.heroPreview) gsap.set(item.heroPreview, { scale: scaleVal });
        } else {
          gsap.set(item.el, {
            autoAlpha: 0,
            height: placeholderBounds.height,
            width: placeholderBounds.width
          });
        }
      });

      var dx = (placeholderBounds.left + placeholderBounds.width / 2) - (wrapperBounds.left + wrapperBounds.width / 2);
      var dy = (placeholderBounds.top + placeholderBounds.height / 2) - (wrapperBounds.top + wrapperBounds.height / 2);
      var radPx = Math.round(saduUnitPx());

      var initialClip = isMobile
        ? "inset(" + (wrapperBounds.height / 2) + "px " + ((wrapperBounds.width - placeholderBounds.width) / 2) + "px round " + radPx + "px)"
        : "inset(" + ((wrapperBounds.height - placeholderBounds.height) / 2) + "px " + (wrapperBounds.width / 2) + "px round " + radPx + "px)";

      gsap.set(mediasWrapperEl, { autoAlpha: 0, clipPath: initialClip, x: dx, y: dy });

      var allChars = titles.reduce(function (acc, t) { return acc.concat(t.splitted.chars); }, []);
      gsap.set(allChars, { autoAlpha: 0, rotateX: 90 });

      var pairWidth = titles[0].bounds.width + titles[1].bounds.width;
      var halfGap = saduUnitPx() * 2.5;

      if (isMobile) {
        gsap.set([titles[0].el, titles[1].el], {
          y: bounds.height / 2 - titles[0].bounds.top - titles[1].bounds.height
        });
        gsap.set(titles[2].el, {
          y: bounds.height / 2 - titles[2].bounds.top
        });
      } else {
        gsap.set(titles[0].el, {
          x: bounds.width / 2 - titles[0].bounds.right + titles[0].bounds.width - pairWidth / 2 - halfGap
        });
        gsap.set(titles[1].el, {
          x: bounds.width / 2 - titles[1].bounds.left - titles[1].bounds.width + pairWidth / 2 + halfGap
        });
      }

      var openClip = "inset(" +
        ((wrapperBounds.height - placeholderBounds.height) / 2) + "px " +
        ((wrapperBounds.width - placeholderBounds.width) / 2) + "px round " + radPx + "px)";

      var alphaEase = window.CustomEase ? "beaucoup.alpha" : "power2.out";

      var tl = gsap.timeline({ delay: 0 });

      if (fadeEl) {
        tl.to(fadeEl, { autoAlpha: 0, duration: 0.14, ease: alphaEase });
      }

      var rotTl = gsap.timeline();
      titles.forEach(function (t, i) {
        rotTl
          .to(t.splitted.chars, { autoAlpha: 1, duration: 0.2, ease: alphaEase, stagger: 0.012 }, i * 0.07)
          .to(t.splitted.chars, { duration: 0.36, ease: "expo.out", rotateX: 0, stagger: 0.012 }, "<");
      });
      tl.add(rotTl, "<");

      var mediaTl = gsap.timeline();
      var mEls = medias.map(function (m) { return m.el; });
      var count = mEls.length;
      var cycles = 1;
      var step = 0.07;
      for (var c = 0; c < cycles; c++) {
        mediaTl.set(mEls, { autoAlpha: 0 }, c * count * step);
        medias.forEach(function (item, idx) {
          var at = (c * count + idx) * step;
          mediaTl.set(item.el, { autoAlpha: 1 }, at);
          if (c === cycles - 1 && idx === count - 1 && tintEl) {
            mediaTl.to(tintEl, { autoAlpha: 0, duration: 0.16, ease: alphaEase }, at);
          }
        });
      }
      tl.add(mediaTl, "-=45%");

      tl.to(mediasWrapperEl, { duration: 0.42, ease: "expo.inOut", clipPath: openClip }, "<")
        .to(mediasWrapperEl, { autoAlpha: 1, duration: 0.18, ease: alphaEase }, "<+=0.14")
        .to(titles.map(function (t) { return t.el; }), { duration: 0.42, ease: "expo.inOut", x: 0, y: 0 }, "<-=0.14");

      tl.to(mediasWrapperEl, {
        clipPath: "inset(8px 8px round 20px)",
        duration: 0.44,
        ease: "expo.inOut",
        x: 0,
        y: 0
      }, "+=0.08");

      medias.forEach(function (item) {
        if (item.heroPreview) {
          tl.to(item.heroPreview, { duration: 0.44, ease: "expo.inOut", scale: 1 }, "<");
        }
      });

      tl.to(el, { autoAlpha: 0, duration: 0.18, ease: alphaEase });

      tl.call(function () {
        gsap.set(el, { display: "none" });
        if (fadeEl) gsap.set(fadeEl, { display: "none" });
        document.documentElement.style.overflow = "";
        if (window.ScrollTrigger) ScrollTrigger.refresh();
        window.dispatchEvent(new CustomEvent("loaderComplete"));
      });
    });
  }

  /* =========================================================================
     2. HERO VIDEO, CLOCK, EMAIL COPY, NAVBAR ADAPTATION & WHY CHOOSE US SWEEP
     ========================================================================= */
  function initNewHomeInteractions() {
    // Hero green-light video (load after interaction/idle so mobile 4G never blocks LCP/network-idle)
    var heroVideo = document.getElementById("oxHeroLightVideo");
    var heroVideoBooted = false;
    function startHeroVideo() {
      if (!heroVideo || heroVideoBooted) return;
      heroVideoBooted = true;
      if (!heroVideo.getAttribute("src") && heroVideo.dataset.src) {
        heroVideo.src = heroVideo.dataset.src;
      }
      heroVideo.muted = true;
      heroVideo.defaultMuted = true;
      heroVideo.playbackRate = 0.85;
      var p = heroVideo.play();
      if (p && p.catch) p.catch(function () {});
    }
    ["scroll", "pointerdown", "touchstart", "mousemove"].forEach(function (evt) {
      window.addEventListener(evt, startHeroVideo, { once: true, passive: true });
    });
    if (window.innerWidth >= 900) {
      window.addEventListener("loaderComplete", function () {
        setTimeout(startHeroVideo, 1200);
      });
    }

    // Lazy-load mega-dropdown preview videos only when hovered
    document.querySelectorAll("#oxNavWrap .nav-dropdown-wrapper").forEach(function (wrap) {
      wrap.addEventListener("mouseenter", function () {
        wrap.querySelectorAll("video[data-src]").forEach(function (v) {
          if (!v.getAttribute("src") && v.dataset.src) {
            v.src = v.dataset.src;
          }
          v.muted = true;
          v.play().catch(function () {});
        });
      }, { once: true });
    });

    // Live GMT-7 clock
    var clockEl = document.getElementById("oxClock");
    function updateClock() {
      if (!clockEl) return;
      try {
        clockEl.textContent = new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Phoenix",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false
        }).format(new Date());
      } catch (e) {
        var now = new Date();
        clockEl.textContent = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
      }
    }
    updateClock();
    setInterval(updateClock, 15000);

    // Click-to-copy info@buttercup.in
    var copyBtn = document.getElementById("oxCopyEmail");
    var copyWrap = document.getElementById("oxCopyWrap");
    var copyTip = document.getElementById("oxCopyTip");
    if (copyBtn && copyWrap && copyTip) {
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("info@buttercup.in").catch(function () {});
        }
        copyTip.textContent = "Copied!";
        copyWrap.classList.add("is-copied");
        setTimeout(function () {
          copyWrap.classList.remove("is-copied");
          setTimeout(function () { copyTip.textContent = "Copy to Clipboard"; }, 220);
        }, 1600);
      });
    }

    // Mobile drawer toggle + accordion state + scroll lock
    var burger = document.getElementById("oxBurger");
    var drawer = document.getElementById("oxMobileDrawer");
    function setDrawerOpen(open) {
      if (!drawer || !burger) return;
      drawer.classList.toggle("is-open", open);
      burger.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      document.documentElement.classList.toggle("ox-drawer-open", open);
    }
    if (burger && drawer) {
      burger.addEventListener("click", function () {
        setDrawerOpen(!drawer.classList.contains("is-open"));
      });
      drawer.querySelectorAll("a, button[data-action='open-ai']").forEach(function (el) {
        el.addEventListener("click", function () {
          setDrawerOpen(false);
        });
      });
      var mobAccordions = drawer.querySelectorAll("details.ox-mob-acc");
      mobAccordions.forEach(function (acc) {
        acc.addEventListener("toggle", function () {
          if (!acc.open) return;
          mobAccordions.forEach(function (other) {
            if (other !== acc && other.open) other.removeAttribute("open");
          });
        });
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && drawer.classList.contains("is-open")) {
          setDrawerOpen(false);
        }
      });
    }

    // Navbar scroll state (at-top + dark footer contrast)
    var navWrap = document.getElementById("oxNavWrap");
    var footerEl = document.querySelector("footer.rwl-footer") || document.getElementById("contact");
    var isSubnavDark = document.body.classList.contains("ox-subnav-dark");
    function onScrollNav() {
      if (!navWrap) return;
      navWrap.classList.toggle("at-top", window.scrollY < 32);
      if (footerEl && !isSubnavDark) {
        var fr = footerEl.getBoundingClientRect();
        navWrap.classList.toggle("is-over-dark", fr.top <= 72 && fr.bottom > 24);
      }
    }
    window.addEventListener("scroll", onScrollNav, { passive: true });
    window.addEventListener("resize", onScrollNav, { passive: true });
    onScrollNav();

    // Smooth top scroll on Home / Logo click (only when already on homepage)
    document.querySelectorAll("[data-ox-scroll-top]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        var p = window.location.pathname || "/";
        if (p === "/" || p === "/index.html" || p === "") {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });

    // Dedicated More Popup category tabs + isolated smooth wheel scrolling (bypasses Lenis)
    var moreWrap = document.querySelector("#oxNavWrap .nav-more-wrapper");
    var moreTrigger = document.getElementById("oxMoreTrigger");
    var morePopup = document.getElementById("oxMorePopup");
    if (morePopup) {
      morePopup.setAttribute("data-lenis-prevent", "true");
      morePopup.addEventListener("wheel", function (e) {
        if (morePopup.scrollHeight > morePopup.clientHeight) {
          e.stopPropagation();
        }
      }, { passive: true });
      var tabs = morePopup.querySelectorAll(".more-popup-tab");
      var panels = morePopup.querySelectorAll(".more-popup-panel");
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          var target = tab.dataset.moreTab;
          tabs.forEach(function (t) {
            var active = t === tab;
            t.classList.toggle("is-active", active);
            t.setAttribute("aria-selected", active ? "true" : "false");
          });
          panels.forEach(function (p) { p.classList.toggle("is-active", p.dataset.morePanel === target); });
          morePopup.scrollTop = 0;
        });
      });
    }
    document.querySelectorAll("[data-action='open-ai']").forEach(function (aiBtn) {
      aiBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (moreWrap && moreTrigger) {
          moreWrap.classList.remove("is-open");
          moreTrigger.setAttribute("aria-expanded", "false");
        }
        if (drawer) drawer.classList.remove("is-open");
        if (typeof window.openButtercupAi === "function") {
          window.openButtercupAi();
        }
      });
    });

    // Homepage FAQ single-open accordion enhancement
    var faqItems = document.querySelectorAll("#btrHomeFaqList .btr-home-faq-item");
    if (faqItems.length) {
      faqItems.forEach(function (item) {
        item.addEventListener("toggle", function () {
          if (!item.open) return;
          faqItems.forEach(function (other) {
            if (other !== item && other.open) other.removeAttribute("open");
          });
        });
      });
    }
    if (moreWrap && moreTrigger) {
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && moreWrap.classList.contains("is-open")) {
          moreWrap.classList.remove("is-open");
          moreTrigger.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Standalone mega-dropdown controller for pages without js/main.js
    if (document.body.classList.contains("ox-standalone-dropdowns") && navWrap) {
      var wrappers = navWrap.querySelectorAll(".nav-dropdown-wrapper");
      wrappers.forEach(function (wrapper) {
        var trigger = wrapper.querySelector(".nav-dropdown-trigger");
        var popup = wrapper.querySelector(".industry-dropdown-popup");
        var subpopup = wrapper.querySelector(".industry-subpopup");
        var catCards = wrapper.querySelectorAll(".industry-cat-card[data-category]");
        var closeTimer = null;

        wrapper.addEventListener("mouseenter", function () {
          if (window.innerWidth <= 991) return;
          if (closeTimer) clearTimeout(closeTimer);
          wrappers.forEach(function (o) { if (o !== wrapper) o.classList.remove("is-open"); });
          wrapper.classList.add("is-open");
        });
        wrapper.addEventListener("mouseleave", function () {
          if (window.innerWidth <= 991) return;
          closeTimer = setTimeout(function () {
            wrapper.classList.remove("is-open");
            if (subpopup) subpopup.classList.remove("is-visible");
            if (popup) popup.classList.remove("show-product-subpopup", "show-service-subpopup");
          }, 180);
        });
        if (trigger) {
          trigger.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            var wasOpen = wrapper.classList.contains("is-open");
            wrappers.forEach(function (o) { o.classList.remove("is-open"); });
            wrapper.classList.toggle("is-open", !wasOpen);
            trigger.setAttribute("aria-expanded", !wasOpen ? "true" : "false");
          });
        }
        catCards.forEach(function (card) {
          card.addEventListener("mouseenter", function () {
            catCards.forEach(function (c) { c.classList.remove("is-active"); });
            card.classList.add("is-active");
            if (subpopup) {
              subpopup.classList.add("is-visible");
              subpopup.querySelectorAll(".subpopup-panel").forEach(function (p) { p.style.display = "none"; });
              var targetPanel = subpopup.querySelector("[data-panel='" + card.dataset.category + "']");
              if (targetPanel) targetPanel.style.display = "block";
            }
          });
        });
      });
      document.addEventListener("click", function (e) {
        if (!e.target.closest("#oxNavWrap .nav-dropdown-wrapper")) {
          wrappers.forEach(function (w) { w.classList.remove("is-open"); });
        }
      });
    }

    // GSAP ScrollTrigger: Why Choose Us sticky 360vh green (#0b7a57) -> black (#141414)
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);

      var impactSection = document.getElementById("impact");
      var impactEl = document.getElementById("oxImpactStatement");
      if (impactSection && impactEl) {
        var rawImpact = impactEl.textContent.trim().replace(/\s+/g, " ");
        impactEl.innerHTML = "";
        var impactChars = [];
        rawImpact.split(" ").forEach(function (word, wIdx, arr) {
          var wordSpan = document.createElement("span");
          wordSpan.className = "ox-impact-word";
          for (var i = 0; i < word.length; i++) {
            var ch = document.createElement("span");
            ch.className = "ox-impact-char";
            ch.textContent = word[i];
            wordSpan.appendChild(ch);
            impactChars.push(ch);
          }
          impactEl.appendChild(wordSpan);
          if (wIdx < arr.length - 1) {
            impactEl.appendChild(document.createTextNode(" "));
          }
        });

        var impactTl = gsap.timeline({
          scrollTrigger: {
            trigger: impactSection,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.65
          }
        });

        impactTl
          .fromTo(impactChars,
            { color: "#0b7a57" },
            { color: "#141414", duration: 0.08, stagger: 0.014, ease: "none" }
          )
          .to({}, { duration: 0.25 });
      }

      document.querySelectorAll(".ox-top-shell .ox-reveal").forEach(function (el) {
        gsap.fromTo(el,
          { autoAlpha: 0, y: 24 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true }
          }
        );
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNewHomeInteractions();
    bootSaduLoader();
  });

  window.addEventListener("resize", updateViewportVars, { passive: true });
})();
