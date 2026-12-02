/**
 * Buttercup Advertising Studio — GSAP ScrollTrigger + Locomotive Scroll v5 Engine
 * Active across all 7 pages in the More menu:
 * - Smooth inertial scrolling via Locomotive Scroll v5 (non-breaking with sticky/fixed nav)
 * - Data-scroll & data-scroll-speed subtle editorial parallax
 * - GSAP ScrollTrigger reveals, counters, roadmap stagger & dynamic height refresh
 */
(function () {
  "use strict";

  var prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initLocomotiveAndGsap() {
    var hasGsap = typeof window.gsap !== "undefined";
    var hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
    var hasLocomotive = typeof window.LocomotiveScroll !== "undefined";

    if (hasGsap && hasScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
    }

    // Prevent overflow/scroll trapping inside fixed dropdowns & AI drawer
    document
      .querySelectorAll("#oxMorePopup, #oxMobileDrawer, .industry-dropdown-popup, #btrAiModal")
      .forEach(function (el) {
        el.setAttribute("data-lenis-prevent", "");
      });

    // Attach Locomotive Scroll v5 attributes dynamically across all 7 subpages
    if (!prefersReduced && window.innerWidth >= 768) {
      var parallaxTargets = [
        { sel: ".bcp-studio-frame", speed: "0.08" },
        { sel: ".bcp-founder-photo", speed: "0.09" },
        { sel: ".bcp-print-spread figure:first-child", speed: "0.07" },
        { sel: ".bcp-print-spread figure:last-child", speed: "-0.05" },
        { sel: ".bcp-culture-collage figure:nth-child(2)", speed: "0.08" },
        { sel: ".bcp-bento-mosaic", speed: "0.06" },
      ];
      parallaxTargets.forEach(function (cfg) {
        document.querySelectorAll(cfg.sel).forEach(function (el) {
          if (!el.hasAttribute("data-scroll")) el.setAttribute("data-scroll", "");
          if (!el.hasAttribute("data-scroll-speed")) el.setAttribute("data-scroll-speed", cfg.speed);
        });
      });

      document
        .querySelectorAll(
          "#bcpMain .bcp-h2, #bcpMain .bcp-guide-row, #bcpMain .bcp-work-tile, #bcpMain .bcp-tier-card"
        )
        .forEach(function (el) {
          if (!el.hasAttribute("data-scroll")) el.setAttribute("data-scroll", "");
        });
    }

    // Boot Locomotive Scroll v5
    var loco = null;
    if (hasLocomotive && !prefersReduced) {
      try {
        loco = new window.LocomotiveScroll({
          autoStart: true,
          lenisOptions: {
            lerp: 0.085,
            duration: 1.15,
            smoothWheel: true,
            wheelMultiplier: 0.95,
            touchMultiplier: 1.5,
          },
          scrollCallback: function () {
            if (hasScrollTrigger) {
              window.ScrollTrigger.update();
            }
          },
        });
        window.bcpLocomotive = loco;
        document.documentElement.classList.add("has-locomotive-scroll");

        // Keep ScrollTrigger strictly synchronized with Locomotive's animation frame
        if (hasGsap && hasScrollTrigger) {
          window.gsap.ticker.lagSmoothing(0);
        }
      } catch (err) {
        loco = null;
      }
    }

    // Smooth anchor navigation via Locomotive Scroll
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
      anchor.addEventListener("click", function (e) {
        var hash = anchor.getAttribute("href");
        if (!hash || hash === "#" || hash.length < 2) return;
        var targetEl = document.querySelector(hash);
        if (!targetEl) return;
        e.preventDefault();
        if (loco && typeof loco.scrollTo === "function") {
          loco.scrollTo(targetEl, { offset: -92, duration: 1.1 });
        } else {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // GSAP & ScrollTrigger Choreography
    if (hasGsap && !prefersReduced) {
      var gsap = window.gsap;

      // Subtle entrance lift for hero items (never traps opacity at 0 on fast views)
      var heroItems = document.querySelectorAll(
        "#bcpMain section:first-child .bcp-kicker, #bcpMain section:first-child .bcp-h1, #bcpMain section:first-child .bcp-lead, #bcpMain section:first-child .bcp-btn-row"
      );
      if (heroItems.length) {
        gsap.from(heroItems, {
          y: 18,
          opacity: 0,
          duration: 0.72,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      }

      if (hasScrollTrigger) {
        // Animate numeric metrics count-up smoothly
        document.querySelectorAll(".bcp-metric-cell strong").forEach(function (el) {
          var original = (el.textContent || "").trim();
          var m = original.match(/^(\d+)(.*)$/);
          if (!m || parseInt(m[1], 10) > 999) return;
          var targetVal = parseInt(m[1], 10);
          var suffix = m[2] || "";
          var obj = { val: 0 };
          gsap.to(obj, {
            val: targetVal,
            duration: 1.25,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
            onUpdate: function () {
              el.textContent = Math.round(obj.val) + suffix;
            },
            onComplete: function () {
              el.textContent = original;
            },
          });
        });

        // Staggered group reveals across editorial bands
        var staggerGroups = [
          ".bcp-metrics-grid .bcp-metric-cell",
          ".bcp-roadmap .bcp-road-step",
          ".bcp-check-items .bcp-check-item",
          ".bcp-work-masonry .bcp-work-tile",
          ".bcp-edge-bento .bcp-edge-card",
          ".bcp-tiers-grid .bcp-tier-card",
          ".bcp-service-matrix .bcp-srv-card",
          ".bcp-pillar-list .bcp-pillar-item",
          ".bcp-geo-3col .bcp-geo-col",
          ".bcp-sitemap-cols .bcp-sitemap-group",
          ".bcp-related-strip .bcp-related-card",
        ];

        // Gentle immediate entrance for hero shelf strip so it is never trapped invisible above the fold
        var shelfTiles = document.querySelectorAll(".bcp-shelf-strip .bcp-shelf-tile");
        if (shelfTiles.length) {
          gsap.from(shelfTiles, {
            y: 20,
            opacity: 0,
            duration: 0.65,
            stagger: 0.08,
            delay: 0.15,
            ease: "power3.out",
            clearProps: "transform,opacity",
          });
        }

        staggerGroups.forEach(function (selector) {
          var nodes = document.querySelectorAll(selector);
          if (!nodes.length) return;
          var parent = nodes[0].parentElement;
          gsap.from(nodes, {
            y: 26,
            autoAlpha: 0,
            duration: 0.72,
            stagger: 0.08,
            ease: "power3.out",
            clearProps: "transform,opacity,visibility",
            scrollTrigger: {
              trigger: parent,
              start: "top 86%",
              once: true,
            },
          });
        });

        // Individual reveal for guide rows, FAQs & brief split
        document
          .querySelectorAll("#bcpMain .bcp-guide-row, #bcpMain .bcp-sw-row, #bcpMain .bcp-brief-split")
          .forEach(function (el) {
            gsap.from(el, {
              y: 24,
              autoAlpha: 0,
              duration: 0.68,
              ease: "power3.out",
              clearProps: "transform,opacity,visibility",
              scrollTrigger: {
                trigger: el,
                start: "top 88%",
                once: true,
              },
            });
          });

        // Subtle GSAP scrubbed depth inside visual frames
        document
          .querySelectorAll(".bcp-founder-photo img, .bcp-tab-panel__media img")
          .forEach(function (img) {
            gsap.fromTo(
              img,
              { scale: 1.06, yPercent: -3 },
              {
                scale: 1.06,
                yPercent: 3,
                ease: "none",
                scrollTrigger: {
                  trigger: img.parentElement,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: 0.6,
                },
              }
            );
          });

        // Keep ScrollTrigger updated when interactive filters / tabs / images settle
        window.addEventListener("load", function () {
          window.ScrollTrigger.refresh();
        });
        document
          .querySelectorAll(".bcp-tab-nav button, #bcpSrvFilter button")
          .forEach(function (btn) {
            btn.addEventListener("click", function () {
              setTimeout(function () {
                window.ScrollTrigger.refresh();
              }, 80);
            });
          });
        var mapFilter = document.getElementById("bcpMapFilter");
        if (mapFilter) {
          mapFilter.addEventListener("input", function () {
            setTimeout(function () {
              window.ScrollTrigger.refresh();
            }, 60);
          });
        }
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLocomotiveAndGsap);
  } else {
    initLocomotiveAndGsap();
  }
})();
