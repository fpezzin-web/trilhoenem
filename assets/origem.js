// Origem da venda. Uma linha no fim do <head> da página de venda:
//   <script defer src="assets/origem.js" data-robo="https://ENDERECO-DO-ROBO"></script>
//
// 1. Anota de onde a pessoa veio (os utm_ do link) e guarda só esse texto por 30 dias.
// 2. Escreve a origem (sck) e o número da visita (xcod) em todo link de pagamento da Hotmart.
// 3. Avisa o robô da chegada e da ida ao pagamento.
// Com o robô fora do ar, 1 e 2 continuam funcionando. Com data-meta="1" também lê os cookies
// do Pixel (_fbc e _fbp); sem isso, não lê cookie nenhum.
(function () {
  'use strict';
  var eu = document.currentScript;
  var robo = ((eu && eu.getAttribute('data-robo')) || '').replace(/\/+$/, '');
  var comMeta = !!eu && eu.getAttribute('data-meta') === '1';
  var TRINTA_DIAS = 30 * 24 * 3600 * 1000;

  function ler(onde, chave) { try { return window[onde].getItem(chave); } catch (e) { return null; } }
  function gravar(onde, chave, v) { try { window[onde].setItem(chave, v); } catch (e) { /* navegação privada */ } }

  function guardada() {
    try {
      var g = JSON.parse(ler('localStorage', 'kopen_origem'));
      return g && Date.now() - g.ms < TRINTA_DIAS ? g.codigo : null;
    } catch (e) { return null; }
  }

  // Vale a última visita que trouxe utm_. Sem nenhum, vale o site de onde a pessoa clicou.
  function descobrir() {
    var q = new URLSearchParams(location.search);
    var p = ['utm_source', 'utm_campaign', 'utm_medium', 'utm_content'].map(function (k) {
      return (q.get(k) || '').trim().replace(/\|/g, '-');
    });
    var antiga = guardada();
    var codigo = p.some(Boolean) ? p.join('|') : null;
    if (!codigo && (!antiga || antiga.indexOf('site-') === 0) && document.referrer) {
      try {
        var de = new URL(document.referrer).hostname.replace(/^www\./, '');
        if (de && de !== location.hostname.replace(/^www\./, '') && !/(^|\.)hotmart\.com$/.test(de)) codigo = 'site-' + de + '|||';
      } catch (e) { /* endereço estranho: fica sem */ }
    }
    if (codigo) gravar('localStorage', 'kopen_origem', JSON.stringify({ codigo: codigo, ms: Date.now() }));
    return codigo || antiga;
  }

  function numeroDaVisita() {
    var v = ler('sessionStorage', 'kopen_visita');
    if (/^[a-f0-9]{32}$/.test(v || '')) return { id: v, nova: false };
    v = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
    gravar('sessionStorage', 'kopen_visita', v);
    return { id: v, nova: true };
  }

  var origem = descobrir();
  var visita = numeroDaVisita();

  function cookie(nome) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + nome + '=([^;]+)'));
    return m ? decodeURIComponent(m[1]) : undefined;
  }

  function avisar(tipo) {
    if (!robo || !navigator.sendBeacon) return;
    var r = { tipo: tipo, visita: visita.id, codigo: origem || undefined, pagina: location.pathname };
    if (comMeta) { r.fbc = cookie('_fbc'); r.fbp = cookie('_fbp'); }
    navigator.sendBeacon(robo + '/visita', JSON.stringify(r));
  }

  function doPagamento(a) { return !!a && a.hostname === 'pay.hotmart.com'; }

  function etiquetar(a) {
    var u = new URL(a.href);
    if (origem && !u.searchParams.has('sck')) u.searchParams.set('sck', origem);
    u.searchParams.set('xcod', visita.id);
    if (a.href !== u.toString()) a.href = u.toString();
  }

  function etiquetarTodos() {
    Array.prototype.filter.call(document.querySelectorAll('a[href]'), doPagamento).forEach(etiquetar);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', etiquetarTodos);
  else etiquetarTodos();

  function aoClicar(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!doPagamento(a)) return;
    etiquetar(a);
    avisar('pagamento');
  }
  document.addEventListener('click', aoClicar, true);
  document.addEventListener('auxclick', function (e) { if (e.button === 1) aoClicar(e); }, true);

  if (visita.nova) avisar('chegada');
})();
