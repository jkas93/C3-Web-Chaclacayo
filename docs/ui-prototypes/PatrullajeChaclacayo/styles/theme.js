(function () {
  var params = new URLSearchParams(location.search);

  function buildRouteUrl(raw, extraParams) {
    var url = new URL(raw, location.href);
    if (params.get('grid') === '1' && !url.searchParams.has('grid')) {
      url.searchParams.set('grid', '1');
    }
    if (params.get('map') === 'night' && !url.searchParams.has('map')) {
      url.searchParams.set('map', 'night');
    }
    if ((params.get('coaccion') === '1' || params.get('estado') === 'COACCION') && !url.searchParams.has('coaccion')) {
      if (url.pathname.endsWith('alerta.html') || url.pathname.endsWith('detalle.html')) {
        url.searchParams.set('coaccion', '1');
      }
    }
    if (extraParams) {
      Object.keys(extraParams).forEach(function (k) {
        if (extraParams[k] == null) url.searchParams.delete(k);
        else url.searchParams.set(k, extraParams[k]);
      });
    }
    return url.pathname + url.search + url.hash;
  }

  window.goProto = function (raw, extraParams) {
    location.href = buildRouteUrl(raw, extraParams);
  };

  window.buildProtoUrl = buildRouteUrl;

  var toastTimer = null;
  window.showToast = function (message, actionLabel, onAction) {
    var stage = document.querySelector('.phone-stage');
    if (!stage) return;
    var el = document.getElementById('c3Toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'c3Toast';
      el.className = 'c3-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      stage.appendChild(el);
    }
    el.innerHTML = '';
    var text = document.createElement('span');
    text.textContent = message;
    el.appendChild(text);

    if (actionLabel && typeof onAction === 'function') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'c3-toast-action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', function () {
        el.classList.remove('show');
        onAction();
      });
      el.appendChild(btn);
    }

    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, actionLabel ? 4200 : 2400);
  };

  var lastDialogTrigger = null;
  var activeDialog = null;

  function setBackgroundInert(isInert) {
    document.querySelectorAll('.phone-stage > :not(.dialog-backdrop):not(.c3-toast)').forEach(function (node) {
      if (isInert) {
        node.setAttribute('inert', '');
        node.setAttribute('aria-hidden', 'true');
      } else {
        node.removeAttribute('inert');
        if (node.dataset.keepAriaHidden === 'true') {
          node.setAttribute('aria-hidden', 'true');
        } else {
          node.removeAttribute('aria-hidden');
        }
      }
    });
  }

  window.openDialog = function (dialogId, triggerEl) {
    var backdrop = document.getElementById(dialogId);
    if (!backdrop) return;
    lastDialogTrigger = triggerEl || document.activeElement;
    document.querySelectorAll('.dialog-backdrop.open').forEach(function (d) {
      d.classList.remove('open');
      d.setAttribute('aria-hidden', 'true');
    });
    activeDialog = backdrop;
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    setBackgroundInert(true);
    var focusTarget = backdrop.querySelector('input, button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (focusTarget) {
      setTimeout(function () { focusTarget.focus(); }, 20);
    }
  };

  window.closeDialogs = function () {
    document.querySelectorAll('.dialog-backdrop').forEach(function (d) {
      d.classList.remove('open');
      d.setAttribute('aria-hidden', 'true');
    });
    activeDialog = null;
    setBackgroundInert(false);
    if (lastDialogTrigger && typeof lastDialogTrigger.focus === 'function') {
      lastDialogTrigger.focus();
      lastDialogTrigger = null;
    }
  };

  document.addEventListener('keydown', function (e) {
    if (!activeDialog) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      window.closeDialogs();
      return;
    }
    if (e.key === 'Tab') {
      var focusables = Array.prototype.slice.call(
        activeDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
      );
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    if (window.self !== window.top) document.body.classList.add('embedded');
    if (params.get('grid') === '1') document.body.classList.add('show-grid');

    document.querySelectorAll('.android-statusbar').forEach(function (bar) {
      bar.dataset.keepAriaHidden = 'true';
      bar.setAttribute('aria-hidden', 'true');
    });

    document.querySelectorAll('.dialog-backdrop').forEach(function (backdrop) {
      if (!backdrop.classList.contains('open')) {
        backdrop.setAttribute('aria-hidden', 'true');
      }
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) window.closeDialogs();
      });
    });

    window.syncProtoLinks = function (stateOverrides) {
      var isMission = stateOverrides && stateOverrides.estado === 'EN_SERVICIO';
      var isOff = stateOverrides && stateOverrides.estado === 'FUERA_DE_SERVICIO';
      document.querySelectorAll('a[href]').forEach(function (a) {
        var base = a.dataset.baseHref || a.getAttribute('href');
        if (!base || base.startsWith('#') || base.startsWith('http')) return;
        a.dataset.baseHref = base;
        var url = new URL(base, location.href);

        if (url.pathname.endsWith('turno.html')) {
          if (isMission || params.get('estado') === 'EN_SERVICIO' || params.get('activa') === '1') {
            url.searchParams.set('activa', '1');
          } else {
            url.searchParams.delete('activa');
          }
        } else if (url.pathname.endsWith('home.html')) {
          if (stateOverrides && stateOverrides.estado) {
            url.searchParams.set('estado', stateOverrides.estado);
          } else if (params.get('activa') === '1' && !url.searchParams.has('estado')) {
            url.searchParams.set('estado', 'EN_SERVICIO');
          } else if (isOff) {
            url.searchParams.set('estado', 'FUERA_DE_SERVICIO');
          }
        }

        if (stateOverrides && typeof stateOverrides.nightMap === 'boolean') {
          if (stateOverrides.nightMap) url.searchParams.set('map', 'night');
          else url.searchParams.delete('map');
        } else if (params.get('map') === 'night') {
          url.searchParams.set('map', 'night');
        }

        if (params.get('grid') === '1') url.searchParams.set('grid', '1');
        if ((params.get('coaccion') === '1' || params.get('estado') === 'COACCION') &&
            (url.pathname.endsWith('alerta.html') || url.pathname.endsWith('detalle.html'))) {
          url.searchParams.set('coaccion', '1');
        }

        a.setAttribute('href', url.pathname + url.search + url.hash);
      });
    };

    window.syncProtoLinks();
  });
})();
