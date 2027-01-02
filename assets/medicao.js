// Medição dos anúncios do Trilho, só com o aceite da pessoa. Usada por index.html e ita/index.html.
//
// Sem resposta ou com "Recusar", nada da Meta é carregado: nem arquivo, nem cookie. Com "Aceitar",
// o Pixel avisa a visita e a ida ao pagamento. Compras do Trilho nunca vão à Meta.
// A escolha vale por 180 dias neste navegador e muda no botão "Preferências de medição" do rodapé
// (qualquer elemento com data-preferencias-medicao).
// O texto daqui, o do rodapé e o item 2.7 da Política de Privacidade dizem a mesma coisa: mudou
// um, mude os outros.
(function () {
  'use strict';
  var PIXEL = '1527320249271119';
  var CHAVE = 'trilho_medicao';
  var VALE = 180 * 24 * 3600 * 1000;
  var POLITICA = 'https://app.trilhoenem.com.br/termos#politica-de-privacidade';
  // A prévia no computador e qualquer cópia da página mostram o aviso, mas nunca chamam a Meta.
  var oficial = /(^|\.)trilhoenem\.com\.br$/.test(location.hostname);
  var carregado = false;
  var aviso = null;
  var memoria = null; // navegação privada sem armazenamento: a escolha vale só nesta página

  function escolha() {
    try {
      var g = JSON.parse(localStorage.getItem(CHAVE));
      if (g && (g.escolha === 'sim' || g.escolha === 'nao') && Date.now() - g.ms < VALE) return g.escolha;
    } catch (e) { /* sem armazenamento */ }
    return memoria;
  }

  function guardar(valor) {
    memoria = valor;
    try { localStorage.setItem(CHAVE, JSON.stringify({ escolha: valor, ms: Date.now() })); } catch (e) { /* idem */ }
  }

  function carregar() {
    if (!oficial) return;
    if (carregado) { window.fbq('consent', 'grant'); return; }
    carregado = true;
    var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    window._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    var s = document.createElement('script');
    s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
    // Sem isto o Pixel manda sozinho os cliques em botões e dados da página.
    window.fbq('set', 'autoConfig', false, PIXEL);
    window.fbq('init', PIXEL);
    window.fbq('track', 'PageView');
  }

  function desligar() {
    if (carregado) window.fbq('consent', 'revoke');
    ['_fbp', '_fbc'].forEach(function (nome) {
      ['', '; domain=' + location.hostname, '; domain=.' + location.hostname.replace(/^www\./, '')].forEach(function (d) {
        document.cookie = nome + '=; path=/; max-age=0' + d;
      });
    });
  }

  // A página chama na ida ao pagamento. Sem aceite, não faz nada.
  window.medirPagamento = function (dados) {
    if (oficial && carregado && escolha() === 'sim') window.fbq('track', 'InitiateCheckout', dados);
  };

  function responder(valor) {
    guardar(valor);
    fechar();
    if (valor === 'sim') carregar(); else desligar();
  }

  function fechar() {
    if (aviso) { aviso.remove(); aviso = null; }
    document.documentElement.classList.remove('com-aviso-medicao');
  }

  function abrir(foco) {
    if (!aviso) {
      aviso = document.createElement('section');
      aviso.className = 'aviso-medicao';
      aviso.setAttribute('aria-label', 'Medição dos anúncios');
      aviso.tabIndex = -1;
      aviso.innerHTML =
        '<p><strong>Podemos medir os nossos anúncios?</strong> Com o seu aceite, o Pixel da Meta guarda um cookie ' +
        'e avisa à Meta que você abriu esta página ou foi ao pagamento. Se você tem menos de 18 anos, escolha Recusar. ' +
        'A página funciona igual nos dois casos. <a href="' + POLITICA + '">Política de Privacidade</a></p>' +
        '<div><button type="button" data-valor="nao">Recusar</button><button type="button" data-valor="sim">Aceitar</button></div>';
      aviso.addEventListener('click', function (e) {
        var v = e.target.getAttribute('data-valor');
        if (v) responder(v);
      });
      document.body.appendChild(aviso);
      document.documentElement.classList.add('com-aviso-medicao');
    }
    if (foco) aviso.focus();
  }

  var estilo = document.createElement('style');
  estilo.textContent =
    '.aviso-medicao{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:20;max-width:560px;margin:0 auto;' +
    'background:#fff;color:#171225;border:1px solid #E0DAF0;border-radius:18px;padding:16px 18px;box-shadow:0 12px 40px rgba(23,18,37,.22);' +
    'font:14px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.aviso-medicao p{margin:0 0 12px}.aviso-medicao a{color:#3D2A99}' +
    '.aviso-medicao div{display:flex;gap:10px}' +
    // Os dois botões têm o mesmo peso, de propósito: recusar é tão fácil quanto aceitar.
    '.aviso-medicao button{flex:1;min-height:46px;border-radius:12px;border:1.5px solid #5B3FD8;background:#fff;color:#3D2A99;font:700 15px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.aviso-medicao button:hover{background:#EDE8FF}' +
    '.aviso-medicao button:focus-visible,[data-preferencias-medicao]:focus-visible{outline:3px solid #171225;outline-offset:3px}' +
    '.com-aviso-medicao .barra{display:none}' +
    '[data-preferencias-medicao]{background:none;border:0;padding:12px 0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer}';
  document.head.appendChild(estilo);

  function iniciar() {
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-preferencias-medicao]')) abrir(true);
    });
    if (!escolha()) abrir(false);
  }
  // Quem visitou a página antes do aviso ainda pode ter o cookie antigo do Pixel: sem aceite, ele sai.
  if (escolha() === 'sim') carregar(); else desligar();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
