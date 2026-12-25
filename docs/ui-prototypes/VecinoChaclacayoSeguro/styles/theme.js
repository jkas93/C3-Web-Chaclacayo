/* VecinoChaclacayoSeguro UI/UX Prototype Theme & Interaction Helper
 * Propagates theme (pizarra | onix | borgona), font (plex | instrument | dmsans),
 * grid, and map parameters across all screens and provides accessible overlays/toasts.
 */
(function () {
  var VALID_THEMES = { pizarra: true, onix: true, borgona: true };
  var VALID_FONTS = { plex: true, instrument: true, dmsans: true };

  var params = new URLSearchParams(window.location.search);
  var rawTheme = (params.get('theme') || 'onix').toLowerCase();
  var rawFont = (params.get('font') || 'plex').toLowerCase();

  var activeTheme = VALID_THEMES[rawTheme] ? rawTheme : 'onix';
  var activeFont = VALID_FONTS[rawFont] ? rawFont : 'plex';

  document.documentElement.setAttribute('data-theme', activeTheme);
  document.documentElement.setAttribute('data-font', activeFont);

  var isEmbedded = false;
  try {
    isEmbedded = window.self !== window.top;
  } catch (e) {
    isEmbedded = true;
  }

  function applyBodyFlags() {
    if (!document.body) return;
    if (isEmbedded) document.body.classList.add('embedded');
    if (params.get('grid') === '1') document.body.classList.add('show-grid');
    document.querySelectorAll('.android-statusbar').forEach(function (el) {
      el.setAttribute('aria-hidden', 'true');
    });
    propagateLinks();
  }

  function buildUrl(rawHref, extraParams) {
    var parts = String(rawHref || '').split('#');
    var pathAndQuery = parts[0];
    var hash = parts[1] ? '#' + parts[1] : '';
    var qIndex = pathAndQuery.indexOf('?');
    var basePath = qIndex >= 0 ? pathAndQuery.slice(0, qIndex) : pathAndQuery;
    var nextParams = new URLSearchParams(qIndex >= 0 ? pathAndQuery.slice(qIndex + 1) : '');

    if (!nextParams.has('theme')) nextParams.set('theme', activeTheme);
    if (!nextParams.has('font')) nextParams.set('font', activeFont);
    if (params.get('grid') === '1' && !nextParams.has('grid')) nextParams.set('grid', '1');
    if (params.get('map') && !nextParams.has('map')) nextParams.set('map', params.get('map'));

    if (extraParams && typeof extraParams === 'object') {
      Object.keys(extraParams).forEach(function (key) {
        var val = extraParams[key];
        if (val === null || val === undefined || val === '') {
          nextParams.delete(key);
        } else {
          nextParams.set(key, String(val));
        }
      });
    }

    var qs = nextParams.toString();
    return basePath + (qs ? '?' + qs : '') + hash;
  }

  function propagateLinks() {
    document.querySelectorAll('a[href]').forEach(function (anchor) {
      var href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || /^(mailto:|tel:|https?:|javascript:)/i.test(href)) {
        return;
      }
      anchor.setAttribute('href', buildUrl(href));
    });
  }

  window.goProto = function (rawHref, extraParams) {
    window.location.href = buildUrl(rawHref, extraParams);
  };

  window.getProtoParam = function (name, fallback) {
    var val = params.get(name);
    return val === null ? fallback : val;
  };

  window.getActiveTheme = function () {
    return activeTheme;
  };

  window.getActiveFont = function () {
    return activeFont;
  };

  var toastTimer = null;
  window.showToast = function (message) {
    if (!document.body || !message) return;
    var existing = document.getElementById('c3Toast');
    if (!existing) {
      existing = document.createElement('div');
      existing.id = 'c3Toast';
      existing.className = 'c3-toast';
      existing.setAttribute('role', 'status');
      existing.setAttribute('aria-live', 'polite');
      document.body.appendChild(existing);
    }
    existing.textContent = message;
    existing.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      existing.classList.remove('show');
    }, 2600);
  };

  var lastTrigger = null;
  var mainLandmark = null;

  function setMainInert(state) {
    if (!mainLandmark) mainLandmark = document.querySelector('main.screen-main');
    if (!mainLandmark) return;
    if ('inert' in mainLandmark) {
      mainLandmark.inert = state;
    } else if (state) {
      mainLandmark.setAttribute('aria-hidden', 'true');
    } else {
      mainLandmark.removeAttribute('aria-hidden');
    }
  }

  window.openOverlay = function (overlayId, triggerEl) {
    var overlay = document.getElementById(overlayId);
    if (!overlay) return;
    lastTrigger = triggerEl || document.activeElement;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    setMainInert(true);

    var focusTarget = overlay.querySelector('[data-autofocus], input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (focusTarget) {
      setTimeout(function () {
        try { focusTarget.focus(); } catch (e) {}
      }, 30);
    }
  };

  window.closeOverlays = function () {
    var closedAny = false;
    document.querySelectorAll('.dialog-backdrop.open, .sheet-backdrop.open').forEach(function (overlay) {
      overlay.classList.remove('open');
      overlay.setAttribute('aria-hidden', 'true');
      closedAny = true;
    });
    if (closedAny) {
      setMainInert(false);
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        try { lastTrigger.focus(); } catch (e) {}
      }
      lastTrigger = null;
    }
  };

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      window.closeOverlays();
    }
  });

  document.addEventListener('click', function (ev) {
    var target = ev.target;
    if (target && (target.classList.contains('dialog-backdrop') || target.classList.contains('sheet-backdrop'))) {
      if (target.dataset.staticBackdrop !== 'true') {
        window.closeOverlays();
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyBodyFlags);
  } else {
    applyBodyFlags();
  }
})();
