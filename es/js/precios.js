/* 🌍 10 dic 2026 · precio por país en USD (plan docs/factory/plan/2026-12-10-thm-precio-por-pais.md).
   Pide /api/precios UNA vez por página. Si la escala es «base» (EE.UU., GB, IE, CH, CA y el resto) NO toca nada:
   el HTML de US queda tal cual, sin parpadeo. Solo con otra escala (eu21 = Europa continental) reemplaza los montos.
   El precio que se COBRA lo decide siempre el servidor; esto solo pinta lo que se va a cobrar.
   Uso: thmPrecios(function (p, h) { h.cambiar('.precio b', '$37', h.fmt(p.otos.col)); }); */
(function () {
  'use strict';
  if (!window.__thmPreciosP) {
    window.__thmPreciosP = fetch('/api/precios', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function fmt(c) { return '$' + (c % 100 ? (c / 100).toFixed(2) : String(c / 100)); }
  /* Reemplaza el monto exacto `de` (p. ej. «$37», no «$370») en los nodos de texto de los elementos elegidos. */
  function cambiar(sel, de, a) {
    var re = new RegExp(de.replace(/[$.]/g, '\\$&') + '(?![0-9])', 'g');
    document.querySelectorAll(sel).forEach(function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) if (n.nodeValue.indexOf(de) > -1) n.nodeValue = n.nodeValue.replace(re, a);
    });
  }
  window.thmPrecios = function (fn) {
    window.__thmPreciosP.then(function (p) {
      if (!p || !p.escala || p.escala === 'base') return;
      try { fn(p, { fmt: fmt, cambiar: cambiar }); } catch (e) { console.error('precios', e); }
    });
  };
})();
