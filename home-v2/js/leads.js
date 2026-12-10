/* Lead-gen additions: quote form submit, FAQ (one open at a time), mobile CTA bar */
(function () {
  "use strict";

  // ---- Quote form (same Web3Forms inbox as the Contact Us page) ----
  var form = document.getElementById("quoteForm");
  if (form) {
    var ok = document.getElementById("quoteSuccess");
    var err = document.getElementById("quoteError");
    var btn = form.querySelector("button[type=submit]");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.querySelector("[name=_honey]").value) return; // bot
      var label = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = "sending…";
      err.classList.remove("is-visible");

      var data = {};
      new FormData(form).forEach(function (v, k) {
        if (k === "Services[]") { data["Services Needed"] = data["Services Needed"] ? data["Services Needed"] + ", " + v : v; return; }
        data[k] = v;
      });
      data["Page"] = location.href;
      data["_replyto"] = data["Email"] || "";
      data["subject"] = data["_subject"] || "New Project Inquiry - Buttercup Advertising Studio";
      data["from_name"] = "Buttercup Advertising Studio Website";

      // Second copy to info@buttercup.in (same as the live contact form)
      try {
        fetch(form.action, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(Object.assign({}, data, { access_key: "a34185cd-5cda-4094-8c3d-93484874796e" }))
        }).catch(function () {});
      } catch (x) {}

      // Mirror the lead to the admin leads dashboard
      try {
        fetch(location.origin + "/api/track-visitor.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "lead",
            name: ((data["First Name"] || "") + " " + (data["Last Name"] || "")).trim(),
            phone: data["Phone Number"] || "",
            email: data["Email"] || "",
            notes: (data["Services Needed"] ? "Services: " + data["Services Needed"] + "\n" : "") +
              (data["Company"] ? "Company: " + data["Company"] + "\n" : "") +
              (data["Project Details"] || "Home Page Quote Form"),
            city: window.__btrDetectedCity || "Website Contact Form",
            page: location.pathname
          }),
          keepalive: true
        }).catch(function () {});
      } catch (x) {}

      fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data)
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.success) throw new Error("fail");
          form.style.display = "none";
          ok.classList.add("is-visible");
        })
        .catch(function () {
          err.classList.add("is-visible");
          btn.disabled = false;
          btn.innerHTML = label;
        });
    });
  }

  // ---- FAQ: keep only one answer open ----
  var faqs = document.querySelectorAll(".faq_item");
  faqs.forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (!d.open) return;
      faqs.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });

  // ---- Mobile CTA bar: hide while the quote form or footer is on screen ----
  var bar = document.getElementById("mobileCta");
  var targets = [document.getElementById("quote"), document.getElementById("contact")].filter(Boolean);
  if (bar && targets.length && "IntersectionObserver" in window) {
    var visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target);
      });
      bar.classList.toggle("is-hidden", visible.size > 0);
    }, { threshold: 0.15 });
    targets.forEach(function (t) { io.observe(t); });
  }
})();

/* Nav mega popups: same markup + behaviour as the live site (ported from web 2/js/main.js) */
(function () {
  "use strict";
  function setupDropdownWrapper(wrapper) {
    window.setupDropdownWrapper = setupDropdownWrapper;
    if (wrapper.__dropdownInitialized) return;
    wrapper.__dropdownInitialized = true;

    let timer = null;
    let subTimer = null;
    const video = wrapper.querySelector(".industry-video");
    const mainPopup = wrapper.querySelector(".industry-dropdown-popup");
    const subpopup = wrapper.querySelector(".industry-subpopup");
    const catCards = wrapper.querySelectorAll(".industry-cat-card");
    const panels = wrapper.querySelectorAll(".subpopup-panel");

    function showSubpanel(catType) {
      if (!subpopup) return;
      clearTimeout(subTimer);

      panels.forEach(p => {
        const matches = p.id === `subpopup-${catType}` || p.getAttribute("data-panel") === catType;
        p.style.display = matches ? "block" : "none";
      });

      if (mainPopup) {
        mainPopup.classList.remove("show-product-subpopup", "show-service-subpopup");
        if (catType === "product") mainPopup.classList.add("show-product-subpopup");
        if (catType === "service") mainPopup.classList.add("show-service-subpopup");
      }

      subpopup.classList.add("is-visible");
      subpopup.setAttribute("data-active-cat", catType);
    }

    function hideSubpopup() {
      if (!subpopup) return;
      subTimer = setTimeout(() => {
        subpopup.classList.remove("is-visible");
        subpopup.removeAttribute("data-active-cat");
        if (mainPopup) mainPopup.classList.remove("show-product-subpopup", "show-service-subpopup");
        catCards.forEach(c => c.classList.remove("is-active"));
      }, 240);
    }

    catCards.forEach(card => {
      const catType = card.getAttribute("data-category") ||
        (card.innerText.includes("Product") ? "product" :
          card.innerText.includes("Strategy") ? "brand-strategy" :
            card.innerText.includes("Visual") ? "visual-identity" :
              card.innerText.includes("Marketing") ? "marketing-comm" :
                card.innerText.includes("Website") ? "web-development" : "service");

      const handleEnter = () => {
        clearTimeout(subTimer);
        catCards.forEach(c => c.classList.remove("is-active"));
        card.classList.add("is-active");
        showSubpanel(catType);
      };

      card.addEventListener("mouseenter", handleEnter);
      card.addEventListener("mouseover", handleEnter);

      card.addEventListener("mouseleave", (e) => {
        const toElem = e.relatedTarget;
        if (subpopup && subpopup.contains(toElem)) return;
        hideSubpopup();
      });

      // Explicit click handler ensures navigation always occurs immediately
      card.addEventListener("click", (e) => {
        const href = card.getAttribute("href");
        if (href && href !== "#") {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = href;
        }
      });
    });

    if (subpopup) {
      // Also ensure subpopup links and CTA reliably navigate
      subpopup.querySelectorAll(".subpopup-link, .subpopup-cta").forEach(link => {
        link.addEventListener("click", (e) => {
          const href = link.getAttribute("href");
          if (href && href !== "#") {
            e.preventDefault();
            e.stopPropagation();
            window.location.href = href;
          }
        });
      });

      const keepVisible = () => {
        clearTimeout(subTimer);
        subpopup.classList.add("is-visible");
        const activeCat = subpopup.getAttribute("data-active-cat");
        if (activeCat) {
          catCards.forEach(c => {
            const cat = c.getAttribute("data-category");
            c.classList.toggle("is-active", cat === activeCat);
          });
        }
      };

      subpopup.addEventListener("mouseenter", keepVisible);
      subpopup.addEventListener("mouseover", keepVisible);
      subpopup.addEventListener("mouseleave", (e) => {
        const toElem = e.relatedTarget;
        let isMovingToCard = false;
        catCards.forEach(c => {
          if (c.contains(toElem)) isMovingToCard = true;
        });
        if (!isMovingToCard) {
          hideSubpopup();
        }
      });
    }

    wrapper.addEventListener("mouseenter", () => {
      clearTimeout(timer);
      wrapper.classList.add("is-open");
      if (video && video.paused) {
        video.play().catch(() => { });
      }
    });

    wrapper.addEventListener("mouseleave", () => {
      timer = setTimeout(() => {
        wrapper.classList.remove("is-open");
        if (subpopup) {
          subpopup.classList.remove("is-visible");
          subpopup.removeAttribute("data-active-cat");
        }
        if (mainPopup) mainPopup.classList.remove("show-product-subpopup", "show-service-subpopup");
        catCards.forEach(c => c.classList.remove("is-active"));
      }, 200);
    });

    const trigger = wrapper.querySelector(".nav-dropdown-trigger");
    if (trigger) {
      trigger.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wasOpen = wrapper.classList.contains("is-open");
        document.querySelectorAll(".nav-dropdown-wrapper").forEach(other => {
          if (other !== wrapper) {
            other.classList.remove("is-open", "is-mobile-open");
          }
        });
        wrapper.classList.toggle("is-open", !wasOpen);
        if (window.innerWidth <= 991) {
          wrapper.classList.toggle("is-mobile-open", !wasOpen);
        }
        if (video && video.paused) {
          video.play().catch(() => { });
        }
      });
    }
  }

  document.querySelectorAll(".nav-dropdown-wrapper").forEach(setupDropdownWrapper);
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".nav-dropdown-wrapper")) {
      document.querySelectorAll(".nav-dropdown-wrapper.is-open").forEach(function (w) { w.classList.remove("is-open", "is-mobile-open"); });
    }
  });
  // Lazy video in the popups
  document.querySelectorAll(".industry-video[data-src]").forEach(function (v) {
    var w = v.closest(".nav-dropdown-wrapper");
    if (!w) return;
    w.addEventListener("mouseenter", function () {
      if (!v.src) { v.src = v.getAttribute("data-src"); v.play().catch(function () {}); }
    }, { once: true });
  });
})();

/* More popup tabs (Specialty Services / Portfolios / All View) — same as live site */
(function () {
  var morePopup = document.getElementById("oxMorePopup");
  if (!morePopup) return;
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
})();

/* Impact numbers: count up when visible */
(function () {
  var nums = document.querySelectorAll(".impact_num[data-count]");
  if (!nums.length || !("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (ents) {
    ents.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      var el = en.target, to = +el.dataset.count, suf = el.dataset.suffix || "", t0 = null;
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / 1400);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suf;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }, { threshold: 0.4 });
  nums.forEach(function (n) { io.observe(n); });
})();

/* Blogs: show the latest 4 from the live blog list (falls back to the static cards) */
(function () {
  var grid = document.getElementById("homeBlogsGrid");
  if (!grid || !window.fetch) return;
  var BASE = "";
  function esc(t) { var d = document.createElement("div"); d.textContent = t == null ? "" : t; return d.innerHTML; }
  fetch(BASE + "pages/blogs/index.html", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.text() : Promise.reject(); })
    .then(function (html) {
      var m = html.match(/window\.__BLOGS_DATA__\s*=\s*(\[[\s\S]*?\]);\s*\n/);
      if (!m) return;
      var list = JSON.parse(m[1]).slice(0, 4);
      if (!list.length) return;
      grid.innerHTML = list.map(function (b) {
        return '<a href="' + BASE + 'blogs/' + encodeURIComponent(b.slug) + '.html" class="blog_card">' +
          '<div class="blog_media"><img src="' + BASE + esc(b.image) + '" alt="' + esc(b.title) + '" loading="lazy" /></div>' +
          '<div class="blog_meta"><span class="eyebrow">' + esc(b.category) + '</span><span>' + esc(b.read_time || "") + '</span></div>' +
          '<h3 class="blog_title">' + esc(b.title) + '</h3>' +
          '<p class="blog_desc">' + esc(b.desc) + '</p>' +
          '<span class="blog_more">read more <span class="arr">→</span></span></a>';
      }).join("");
    })
    .catch(function () {});
})();
