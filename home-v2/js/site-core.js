/* Site core copied from the live site (web 2/js/main.js):
   visitor tracking (dashboard traffic), "personalize for your city" prompt,
   and the footer Login portal (Dashboard / Editor / Blog Editor / Delete Blog). */
(function () {
  "use strict";
  function initVisitorTracking() {
    if (window.__btrTrackingInitialized) return;
    window.__btrTrackingInitialized = true;

    function detectBrowserName() {
      const ua = navigator.userAgent || '';
      if (ua.includes('Chrome') && !ua.includes('Edg')) return 'Chrome';
      if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari';
      if (ua.includes('Firefox')) return 'Firefox';
      if (ua.includes('Edg')) return 'Edge';
      return 'Browser';
    }

    function detectOSName() {
      const ua = navigator.userAgent || '';
      if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
      if (/Android/.test(ua)) return 'Android';
      if (/Macintosh|Mac OS X/.test(ua)) return 'macOS';
      if (/Windows/.test(ua)) return 'Windows';
      if (/Linux/.test(ua)) return 'Linux';
      return 'Unknown OS';
    }

    const apiUrl = (window.location.origin && !window.location.origin.startsWith('file://'))
      ? window.location.origin + '/api/track-visitor.php'
      : 'api/track-visitor.php';

    // STEP 1: FIRE INSTANT PING (0 millisecond delay) - Never miss any visitor!
    try {
      const instantPayload = {
        action: 'visit',
        city: window.__btrDetectedCity || 'Detecting...',
        region: window.__btrDetectedRegion || '',
        country: window.__btrDetectedCountry || '',
        latitude: window.__btrDetectedLat || '',
        longitude: window.__btrDetectedLon || '',
        isp: window.__btrDetectedIsp || '',
        connection: (navigator.connection && navigator.connection.effectiveType) ? navigator.connection.effectiveType : '',
        page: window.location.pathname + window.location.search,
        referrer: document.referrer || 'Direct / Bookmark',
        screen: `${window.innerWidth}x${window.innerHeight} (${window.screen.width}x${window.screen.height}${window.devicePixelRatio > 1 ? ' @' + window.devicePixelRatio + 'x' : ''})`,
        browser: detectBrowserName(),
        os: detectOSName(),
        language: navigator.language || 'en',
        timezone: (typeof Intl !== 'undefined' && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''
      };

      if (navigator.sendBeacon) {
        navigator.sendBeacon(apiUrl, new Blob([JSON.stringify(instantPayload)], { type: 'application/json' }));
      }
      fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(instantPayload),
        keepalive: true
      }).catch(() => {});
    } catch (e) {}

    // STEP 2: ASYNC CLIENT GEO ENRICHMENT (Enriches with City/ISP in background)
    (async function enrichGeoTelemetry() {
      try {
        const res = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success !== false && data.city) {
            window.__btrDetectedCity = data.city + (data.region ? ', ' + data.region : '');
            window.__btrDetectedRegion = data.region || '';
            window.__btrDetectedCountry = data.country || 'India';
            window.__btrDetectedLat = data.latitude || '';
            window.__btrDetectedLon = data.longitude || '';
            window.__btrDetectedIsp = (data.connection && (data.connection.isp || data.connection.org)) || '';
          }
        }
      } catch (err) {}
    })();
  }

  // =========================================================================
  // 2. BROWSER LOCATION PERMISSION PROMPT ("Personalize for your city")
  // =========================================================================
  function initLocationPermissionPrompt() {
    if (localStorage.getItem('btr_loc_dismissed') === '1') return;
    if (document.getElementById('btrLocPrompt')) return;

    const locCard = document.createElement('div');
    locCard.id = 'btrLocPrompt';
    locCard.className = 'btr-loc-prompt';
    locCard.innerHTML = `
      <div class="btr-loc-prompt-icon" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
      </div>
      <div class="btr-loc-prompt-content">
        <span class="btr-loc-prompt-title">Personalize for your city?</span>
        <span class="btr-loc-prompt-subtitle">Enable location to view studio projects & availability near you.</span>
      </div>
      <div class="btr-loc-prompt-actions">
        <button class="btr-loc-btn-allow" id="btrLocAllowBtn">Allow</button>
        <button class="btr-loc-btn-close" id="btrLocCloseBtn" aria-label="Dismiss">&times;</button>
      </div>
    `;
    document.body.appendChild(locCard);

    // Show after 2 seconds
    setTimeout(() => {
      locCard.classList.add('is-active');
    }, 2000);

    const allowBtn = document.getElementById('btrLocAllowBtn');
    const closeBtn = document.getElementById('btrLocCloseBtn');

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        locCard.classList.remove('is-active');
        localStorage.setItem('btr_loc_dismissed', '1');
        setTimeout(() => locCard.remove(), 400);
      });
    }

    if (allowBtn) {
      allowBtn.addEventListener('click', () => {
        if (!navigator.geolocation) {
          locCard.classList.remove('is-active');
          return;
        }

        allowBtn.textContent = 'Locating GPS...';
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = pos.coords.latitude;
            const lon = pos.coords.longitude;
            const accuracy = Math.round(pos.coords.accuracy || 0);

            // High-precision client-side reverse geocode
            let resolvedCity = window.__btrDetectedCity || 'Ahmedabad, Gujarat';
            let resolvedCountry = window.__btrDetectedCountry || 'India';
            let localityName = '';

            try {
              const geoRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`, { signal: AbortSignal.timeout(3500) });
              if (geoRes.ok) {
                const geoData = await geoRes.json();
                localityName = geoData.locality || geoData.principalSubdivision || '';
                resolvedCity = (localityName ? localityName + ', ' : '') + (geoData.city || geoData.principalSubdivision || 'Ahmedabad') + ', ' + (geoData.principalSubdivision || 'Gujarat');
                resolvedCountry = geoData.countryName || 'India';
              }
            } catch (e) {}

            const displayLoc = `📍 LIVE GPS [${lat.toFixed(4)}, ${lon.toFixed(4)}] • ${resolvedCity} (±${accuracy}m)`;
            window.__btrDetectedCity = displayLoc;
            window.__btrDetectedCountry = resolvedCountry;
            window.__btrDetectedLat = String(lat);
            window.__btrDetectedLon = String(lon);

            const apiUrl = (window.location.origin && !window.location.origin.startsWith('file://'))
              ? window.location.origin + '/api/track-visitor.php'
              : 'api/track-visitor.php';

            const gpsPayload = {
              action: 'visit',
              permission_granted: true,
              city: displayLoc,
              country: resolvedCountry,
              latitude: String(lat),
              longitude: String(lon),
              accuracy: `${accuracy}m`,
              locality: localityName,
              page: window.location.pathname,
              referrer: '🟢 LIVE GPS PERMISSION ALLOWED (High Accuracy)',
              screen: window.innerWidth + 'x' + window.innerHeight,
              connection: (navigator.connection && navigator.connection.effectiveType) ? navigator.connection.effectiveType : ''
            };

            if (navigator.sendBeacon) {
              navigator.sendBeacon(apiUrl, new Blob([JSON.stringify(gpsPayload)], { type: 'application/json' }));
            }
            fetch(apiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(gpsPayload),
              keepalive: true
            }).catch(() => {});

            allowBtn.textContent = '✓ GPS Verified';
            localStorage.setItem('btr_loc_dismissed', '1');
            localStorage.setItem('btr_last_gps_loc', displayLoc);
            setTimeout(() => {
              locCard.classList.remove('is-active');
              setTimeout(() => locCard.remove(), 400);
            }, 1200);
          },
          (err) => {
            allowBtn.textContent = 'Dismissed';
            localStorage.setItem('btr_loc_dismissed', '1');
            setTimeout(() => {
              locCard.classList.remove('is-active');
              setTimeout(() => locCard.remove(), 400);
            }, 800);
          },
          { timeout: 9000, enableHighAccuracy: true, maximumAge: 0 }
        );
      });
    }
  }

  // =========================================================================
  // 3. DYNAMIC 12-SECOND CENTER SQUARE WHATSAPP & LEAD CAPTURE MODAL
  // Screen ke beech-o-beech bada square luxury popup with instant contact capture
  // =========================================================================
  function initHomeLoginModal() {
    let modalOverlay = document.getElementById('btrHomeLoginOverlay');
    if (!modalOverlay) {
      modalOverlay = document.createElement('div');
      modalOverlay.id = 'btrHomeLoginOverlay';
      modalOverlay.className = 'btr-login-modal-overlay';
      modalOverlay.setAttribute('aria-hidden', 'true');
      modalOverlay.inert = true;
      modalOverlay.innerHTML = `
        <div class="btr-login-modal" role="dialog" aria-modal="true" aria-label="Studio Master Portal Login">
          <button class="btr-login-close" id="btrHomeLoginClose" aria-label="Close dialog">&times;</button>
          
          <div class="btr-login-icon">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
          </div>

          <div class="btr-login-badge">
            <span class="btr-login-dot"></span>
            <span>BUTTERCUP STUDIO MASTER ACCESS</span>
          </div>

          <h3 class="btr-login-title">Portal Login</h3>
          <p class="btr-login-desc" id="btrHomeLoginDesc">Enter the studio password to continue:</p>

          <form class="btr-login-form" id="btrHomeLoginForm" onsubmit="return false;">
            <div class="btr-login-input-wrap">
              <input type="password" id="btrHomeLoginPassword" class="btr-login-input" placeholder="Enter Master Password" aria-label="Master Password" autocomplete="current-password">
              <button type="button" class="btr-login-toggle-pw" id="btrHomeLoginTogglePw" aria-label="Toggle password visibility">👁️</button>
            </div>
            <div class="btr-login-error" id="btrHomeLoginError">⚠️ Incorrect password. Access denied.</div>
            <button type="submit" class="btr-login-btn" id="btrHomeLoginSubmitBtn">
              <span id="btrHomeLoginBtnText">Unlock &rarr;</span>
            </button>
          </form>

          <div class="btr-portal-choices" id="btrPortalChoices" hidden>
            <a href="/admin/leads.html" class="btr-portal-choice" data-portal="dashboard">
              <span class="btr-portal-choice__icon">📊</span>
              <span class="btr-portal-choice__body"><strong>Dashboard</strong><small>Daily traffic, visitors &amp; leads</small></span>
              <span class="btr-portal-choice__arrow">&rarr;</span>
            </a>
            <a href="/index.html" class="btr-portal-choice" data-portal="editor">
              <span class="btr-portal-choice__icon">✏️</span>
              <span class="btr-portal-choice__body"><strong>Editor Mode</strong><small>Edit website text &amp; images live</small></span>
              <span class="btr-portal-choice__arrow">&rarr;</span>
            </a>
            <a href="/admin/blog-editor.html" class="btr-portal-choice" data-portal="blog">
              <span class="btr-portal-choice__icon">📝</span>
              <span class="btr-portal-choice__body"><strong>Blog Editor</strong><small>Write &amp; publish a new blog</small></span>
              <span class="btr-portal-choice__arrow">&rarr;</span>
            </a>
            <a href="/admin/blog-manager.html" class="btr-portal-choice" data-portal="blog-delete">
              <span class="btr-portal-choice__icon">🗑️</span>
              <span class="btr-portal-choice__body"><strong>Delete Blog</strong><small>See all blogs &amp; remove any of them</small></span>
              <span class="btr-portal-choice__arrow">&rarr;</span>
            </a>
          </div>
        </div>
      `;
      document.body.appendChild(modalOverlay);
    }

    const form = document.getElementById('btrHomeLoginForm');
    const btnText = document.getElementById('btrHomeLoginBtnText');

    if (!document.getElementById('btrPortalChoiceStyles')) {
      const st = document.createElement('style');
      st.id = 'btrPortalChoiceStyles';
      st.textContent = `
        .btr-portal-choices { display: grid; gap: 10px; margin-top: 6px; text-align: left; }
        .btr-portal-choices[hidden] { display: none; }
        .btr-portal-choice { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px;
          background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #fff; text-decoration: none;
          transition: background .2s ease, border-color .2s ease, transform .2s ease; }
        .btr-portal-choice:hover, .btr-portal-choice:focus-visible { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.32); transform: translateY(-1px); outline: none; }
        .btr-portal-choice__icon { width: 38px; height: 38px; flex: 0 0 38px; display: grid; place-items: center; border-radius: 10px; background: rgba(255,255,255,0.08); font-size: 18px; }
        .btr-portal-choice__body { display: flex; flex-direction: column; flex: 1; min-width: 0; }
        .btr-portal-choice__body strong { font-size: 15px; font-weight: 600; color: #fff; }
        .btr-portal-choice__body small { font-size: 12.5px; color: rgba(255,255,255,0.6); margin-top: 2px; }
        .btr-portal-choice__arrow { color: rgba(255,255,255,0.6); }
      `;
      document.head.appendChild(st);
    }

    const choices = document.getElementById('btrPortalChoices');
    const descEl = document.getElementById('btrHomeLoginDesc');
    const titleEl = modalOverlay.querySelector('.btr-login-title');

    function showPasswordStep() {
      if (form) form.style.display = '';
      if (choices) choices.hidden = true;
      if (titleEl) titleEl.textContent = 'Portal Login';
      if (descEl) descEl.textContent = 'Enter the studio password to continue:';
      if (btnText) btnText.textContent = 'Unlock \u2192';
    }

    function showChoices() {
      if (form) form.style.display = 'none';
      if (choices) choices.hidden = false;
      if (titleEl) titleEl.textContent = 'Welcome back';
      if (descEl) descEl.textContent = 'Where do you want to go?';
      const first = choices ? choices.querySelector('a') : null;
      if (first) setTimeout(() => first.focus(), 60);
    }

    if (choices) {
      choices.addEventListener('click', (e) => {
        const a = e.target.closest('[data-portal]');
        if (!a) return;
        e.preventDefault();
        const kind = a.getAttribute('data-portal');
        if (kind === 'dashboard') {
          window.location.href = '/admin/leads.html?v=' + Date.now();
        } else if (kind === 'editor') {
          sessionStorage.setItem('buttercup_editor_active', 'true');
          const onHome = /^\/(index\.html)?$/.test(window.location.pathname);
          if (onHome) window.location.reload();
          else window.location.href = '/index.html';
        } else if (kind === 'blog') {
          window.location.href = '/admin/blog-editor.html';
        } else if (kind === 'blog-delete') {
          window.location.href = '/admin/blog-manager.html';
        }
      });
    }

    const pwInput = document.getElementById('btrHomeLoginPassword');
    const togglePw = document.getElementById('btrHomeLoginTogglePw');
    const errorMsg = document.getElementById('btrHomeLoginError');
    const closeBtn = document.getElementById('btrHomeLoginClose');

    function openModal() {
      // Immediately suppress and dismiss WhatsApp popup and location prompt when Login is activated
      window.__btrWaSuppressed = true;
      if (typeof window.__btrDismissWhatsAppPopup === 'function') {
        window.__btrDismissWhatsAppPopup();
      }
      const locPrompt = document.getElementById('btrLocPrompt');
      if (locPrompt) locPrompt.classList.remove('is-active');

      // Always require entering password on login
      showPasswordStep();
      modalOverlay.classList.add('is-active');
      modalOverlay.setAttribute('aria-hidden', 'false');
      modalOverlay.inert = false;
      if (errorMsg) errorMsg.style.display = 'none';
      if (pwInput) {
        pwInput.value = '';
        setTimeout(() => pwInput.focus(), 150);
      }
    }

    function closeModal() {
      modalOverlay.classList.remove('is-active');
      modalOverlay.setAttribute('aria-hidden', 'true');
      modalOverlay.inert = true;
    }

    // Direct and delegated listener for Home Login button (in footer or elsewhere)
    document.addEventListener('click', (e) => {
      const el = e.target && e.target.closest ? e.target.closest('#homeLoginBtn, [data-action="open-login"], [href*="admin-login"]') : null;
      if (el) {
        e.preventDefault();
        window.__btrWaSuppressed = true;
        if (typeof window.__btrDismissWhatsAppPopup === 'function') {
          window.__btrDismissWhatsAppPopup();
        }
        openModal();
      }
    });

    // Wire top hero menu button if clicked
    document.addEventListener('click', (e) => {
      const menuTrigger = e.target && e.target.closest ? e.target.closest('#headerMenuBtn, [data-action="open-menu"]') : null;
      if (menuTrigger) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.toggleButtercupMenu === 'function') {
          window.toggleButtercupMenu(e);
        } else if (window.mubienNav && typeof window.mubienNav.toggleMenu === 'function') {
          window.mubienNav.toggleMenu();
        }
      }
    });

    // Global listener: When anyone clicks/taps on Login (or any admin link/button), immediately suppress WhatsApp popup
    document.addEventListener('click', (e) => {
      const el = e.target && e.target.closest ? e.target.closest('#homeLoginBtn, [href*="admin-login"], [href*="admin/leads"], .om-nav-ai-link') : null;
      if (el || (e.target && e.target.textContent && e.target.textContent.trim().toUpperCase() === 'LOGIN')) {
        window.__btrWaSuppressed = true;
        if (typeof window.__btrDismissWhatsAppPopup === 'function') {
          window.__btrDismissWhatsAppPopup();
        }
      }
    }, true);

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalOverlay.classList.contains('is-active')) {
        closeModal();
      }
    });

    if (togglePw && pwInput) {
      togglePw.addEventListener('click', () => {
        pwInput.type = pwInput.type === 'password' ? 'text' : 'password';
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const entered = (pwInput ? pwInput.value : '').trim();
        if (entered === 'branding@gmail.com') {
          sessionStorage.setItem('btr_admin_auth', 'branding@gmail.com');
          try { localStorage.removeItem('btr_admin_auth'); } catch (e) {}
          if (errorMsg) errorMsg.style.display = 'none';
          if (pwInput) pwInput.value = '';
          showChoices();
        } else {
          if (errorMsg) errorMsg.style.display = 'block';
          if (pwInput) {
            pwInput.value = '';
            pwInput.focus();
          }
          const box = modalOverlay.querySelector('.btr-login-modal');
          if (box) {
            box.style.animation = 'none';
            box.offsetHeight;
            box.style.animation = 'btr-login-shake 0.4s ease';
          }
        }
      });
    }
  }


  initVisitorTracking();
  initLocationPermissionPrompt();
  initHomeLoginModal();
})();
