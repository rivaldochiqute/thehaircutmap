/* 1 dic 2026 · CARTEL DE SALIDA · The Haircut Map: kit a USR$ 47 (en vez de R$ 67) por 30 minutos.
   Plan: docs/factory/plan/2026-11-30-recupero-ventas-thm.md (T4). Modelado sobre el pre-downsell de Impultienda
   (informes/recuperacion-ventas-exit-intent-30nov.md): botón «atrás» → modal con el precio rebajado → el precio queda
   reservado 30 min y el checkout lo cobra así.
   · Landing (data-lugar="landing"): solo «atrás», como el pre-downsell. «Sí» → va directo al checkout con el kit a R$ 47.
   · Checkout (data-lugar="checkout"): «atrás» (celular) + mouse que sale por arriba (compu); «Sí» → el total baja ahí mismo.
   El precio NUNCA lo decide el navegador: /api/salida firma un token (una vez por persona, 30 min) y /api/checkout lo valida.
   A/B 50/50 por persona: el grupo lo decide el servidor; el grupo «a» nunca ve el cartel. */
(function () {
  'use strict';
  var yo = document.currentScript;
  var LUGAR = (yo && yo.getAttribute('data-lugar')) || 'checkout';
  var q = new URLSearchParams(location.search);
  var ab = q.get('ab') || undefined;                 /* ?ab=prueba solo tiene efecto en el entorno de prueba */
  var K = 'thm_sal_visto';
  var disponible = false, mostrado = false, fin = 0, reloj = null, banda = null;

  var css = '.rec-ov{position:fixed;inset:0;background:rgba(20,24,33,.58);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999}' +
    '.rec-ov[hidden]{display:none}' +
    '.rec-box{background:#fff;border-radius:14px;max-width:420px;width:100%;padding:26px 22px 20px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.25);color:#2d3748;font-family:inherit}' +
    '.rec-tag{display:inline-block;background:#fff4e5;color:#8a5a2b;border:1px solid #f1d9b8;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.04em;padding:4px 10px;text-transform:uppercase}' +
    '.rec-box h2{font-size:23px;line-height:1.25;margin:14px 0 8px}' +
    '.rec-box p{font-size:15px;line-height:1.5;color:#4a5568;margin:0 0 6px}' +
    '.rec-precio{font-size:34px;font-weight:800;margin:12px 0 4px;color:#2d3748}.rec-precio s{font-size:20px;font-weight:400;color:#9c9188;margin-right:10px}' +
    '.rec-si{width:100%;min-height:54px;border:0;border-radius:8px;background:#2bab00;color:#fff;font-size:16px;font-weight:750;margin-top:14px;cursor:pointer}' +
    '.rec-si:disabled{opacity:.6;cursor:wait}' +
    '.rec-no{background:none;border:0;color:#778397;font-size:13px;margin-top:12px;text-decoration:underline;cursor:pointer}' +
    '.rec-nota{font-size:12px;color:#778397;margin-top:10px}' +
    /* 3 dic (Agus): barra FIJA arriba, como la de Impultienda, con cuenta regresiva + «Use my discount» → formulario de pago */
    '.rec-banda{position:fixed;top:0;left:0;right:0;z-index:9998;background:#1e6b1e;color:#fff;font-size:14px;line-height:1.3;' +
    'padding:calc(8px + env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left));' +
    'display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.18)}' +
    '.rec-banda[hidden]{display:none}.rec-banda b{font-weight:750}.rec-banda .rec-t{font-variant-numeric:tabular-nums;font-weight:750}' +
    '.rec-banda button{background:#fff;color:#1e6b1e;border:0;border-radius:999px;font-size:13px;font-weight:750;padding:6px 12px;cursor:pointer;white-space:nowrap}' +
    '.rec-banda.rec-fin{background:#5a6270}';

  var html = '<div class="rec-box">' +
    '<span class="rec-tag">Oferta única</span>' +
    '<h2 id="rec-titulo">Espere: leve o The Haircut Map por R$ 47</h2>' +
    '<p>Antes de sair: leve o kit completo (36 cortes e os 2 bônus) por R$ 47 em vez de R$ 67.</p>' +
    '<div class="rec-precio"><s>R$ 67</s>R$ 47</div>' +
    '<p>Guardamos este preço para você pelos próximos <b>30 minutos</b>.</p>' +
    '<button type="button" class="rec-si" id="rec-si">Sim, quero por R$ 47</button>' +
    '<button type="button" class="rec-no" id="rec-no">Não, obrigado, vou pagar o preço cheio</button>' +
    '<div class="rec-nota">Os mesmos arquivos, o mesmo acesso imediato. Oferta única.</div></div>';

  /* 🌍 10 dic: precio por país (precios.js). En eu21 el kit lista a $21, no a R$ 67: se corrige el «en vez de». El precio
     del cartel (R$ 47) y el cobro no cambian (los decide el servidor). Con escala «base» no se toca nada. */
  if (window.thmPrecios) window.thmPrecios(function (p, h) {
    var b = h.fmt(p.base); html = html.split('R$ 67').join(b);
    if ($('rec-ov')) h.cambiar('#rec-ov', 'R$ 67', b);
  });

  function $(id) { return document.getElementById(id); }
  function visto() { try { return localStorage.getItem(K) === '1'; } catch (e) { return false; } }
  function marcar() { try { localStorage.setItem(K, '1'); } catch (e) {} }
  function api(accion) {
    return fetch('/api/salida', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: accion, ab: ab, lugar: LUGAR }) })
      .then(function (r) { return r.json(); }).catch(function () { return {}; });
  }
  function mmss(s) { s = Math.max(0, s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function track(ev) { try { if (window.fbq) window.fbq('trackCustom', ev, { lugar: LUGAR }); } catch (e) {} }
  function irAlCheckout() {
    var a = document.querySelector('a[href*="/checkout"]');
    location.href = a ? a.href : '/checkout' + location.search;
  }

  function ponerBanda() {
    if (LUGAR !== 'checkout') return;
    if (!banda) {
      banda = document.createElement('div'); banda.className = 'rec-banda'; banda.setAttribute('role', 'status');
      banda.innerHTML = '<span>🎉 <b>Seu preço de R$ 47 foi aplicado</b> · expira em <span class="rec-t" aria-live="off"></span></span>' +
        '<button type="button" class="rec-usar">Usar meu desconto</button>';
      document.body.appendChild(banda);
      banda.querySelector('.rec-usar').addEventListener('click', function () {
        var f = $('customer-email') && !$('customer-email').value ? $('customer-email') : ($('payment-mount') || $('order-form'));
        if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (f.focus && f.tagName === 'INPUT') setTimeout(function () { f.focus({ preventScroll: true }); }, 400); }
        track('ExitBarUse');
      });
    }
    banda.hidden = false; banda.classList.remove('rec-fin'); clearInterval(reloj);
    /* que la barra no tape el principio de la página ni el formulario de Whop */
    var ajustar = function () { document.body.style.paddingTop = banda.hidden ? '' : banda.offsetHeight + 'px';
      document.documentElement.style.scrollPaddingTop = banda.hidden ? '' : (banda.offsetHeight + 8) + 'px'; };
    var t = banda.querySelector('.rec-t');
    var tick = function () {
      var s = Math.ceil((fin * 1000 - Date.now()) / 1000);
      if (s <= 0) { clearInterval(reloj); vencida(); if (window.__thmRec) window.__thmRec.quitar(); return; }
      if (t) t.textContent = mmss(s);
    };
    tick(); ajustar(); reloj = setInterval(tick, 1000);
    window.addEventListener('resize', ajustar, { passive: true });
  }
  function vencida() {
    if (!banda) return;
    banda.hidden = false; banda.classList.add('rec-fin');
    banda.innerHTML = '<span>Seu preço de R$ 47 expirou. Vale o preço normal.</span>';
    document.body.style.paddingTop = banda.offsetHeight + 'px';
  }
  window.__recVencido = function () { clearInterval(reloj); vencida(); };

  function abrir() {
    if (mostrado || !disponible || window.__rdesc) return;
    if (LUGAR === 'checkout' && (!window.__thmRec || window.__thmRec.enCurso())) return;
    mostrado = true; marcar();
    $('rec-ov').hidden = false; $('rec-si').focus(); track('ExitOfferShown'); api('visto');   /* 3 dic: medición A/B (solo cuenta, no cambia nada) */
  }
  function cerrar() { $('rec-ov').hidden = true; }

  function montar() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var ov = document.createElement('div'); ov.className = 'rec-ov'; ov.id = 'rec-ov'; ov.hidden = true;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'rec-titulo');
    ov.innerHTML = html; document.body.appendChild(ov);
    $('rec-no').addEventListener('click', function () { cerrar(); track('ExitOfferDeclined'); });
    ov.addEventListener('click', function (e) { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) cerrar(); });
    $('rec-si').addEventListener('click', function () {
      var b = $('rec-si'); b.disabled = true;
      api('tomar').then(function (r) {
        b.disabled = false;
        if (r && r.ok && r.tok) {
          track('ExitOfferAccepted'); fin = r.exp;
          if (LUGAR === 'checkout' && window.__thmRec) { window.__thmRec.aplicar(r.tok); cerrar(); ponerBanda(); }
          else irAlCheckout();          /* landing: el checkout lee el token vigente con «estado» y cobra R$ 47 */
        } else cerrar();
      });
    });
  }

  function armar() {
    if (LUGAR === 'checkout') {
      /* compu: el mouse sale por arriba de la ventana (rumbo a las pestañas / atrás) */
      document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 0) abrir(); });
    }
    /* «atrás» (como el pre-downsell): una entrada extra en el historial, agregada tras el primer toque/scroll
       (Chrome salta las que se agregan sin gesto). El primer «atrás» abre el cartel; el siguiente sale normal. */
    var puesto = false, base = '';
    var poner = function () { if (puesto) return; puesto = true; base = location.href; try { history.pushState({ rec: 1 }, '', location.href); } catch (e) {} };
    /* 🐛 7 dic: Chrome (celular y compu) SALTA al ir «atrás» las entradas que se agregaron sin «activación del usuario».
       scroll/touchstart/pointerdown NO cuentan como activación → si la persona scrolleaba primero (lo normal), la entrada
       quedaba marcada para saltear y el cartel nunca salía (Agus lo vio en Chrome incógnito). Solo eventos que SÍ activan:
       touchend / pointerup / click / keydown. Y no se marca «puesto» con scroll. */
    /* 🐛 7 dic (2): en iPhone el primer toque casi siempre es un SCROLL, y su touchend/pointerup tampoco es activación →
       la entrada quedaba salteable igual. Solo click (= toque real, que sí activa) y keydown, sin «once»: poner() se
       protege solo con «puesto». */
    ['click', 'keydown'].forEach(function (ev) { window.addEventListener(ev, poner, { passive: true, capture: true }); });
    /* un link #ancla también dispara popstate (aviso de Impultienda): solo cuenta si volvimos a la MISMA url, o sea «atrás» */
    window.addEventListener('popstate', function () { if (puesto && location.href === base && !mostrado && disponible) abrir(); });
  }

  function iniciar() {
    montar();
    api('estado').then(function (r) {
      if (!r || !r.ok) return;
      if (r.tok && r.exp) {          /* ya lo aceptó (acá o en la landing) y sigue vigente: el checkout cobra R$ 47 */
        fin = r.exp;
        if (LUGAR === 'checkout') { var ap = function () { if (window.__thmRec) { window.__thmRec.aplicar(r.tok); ponerBanda(); } else setTimeout(ap, 100); }; ap(); }
        return;
      }
      disponible = !!r.disponible && (!visto() || ab === 'prueba');
      if (disponible) armar();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
