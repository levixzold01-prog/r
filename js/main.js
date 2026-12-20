(function () {
  'use strict';
  var C = window.DAMATA_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; };

  /* ---------- Links de agendamento / contato ---------- */
  var insta = C.instagram || 'https://www.instagram.com/barbeariadamata/';
  var numeros = [].concat(C.whatsapp || []).map(function (n) { return String(n).replace(/\D/g, ''); }).filter(Boolean);
  var waLink = function (n) { return 'https://wa.me/' + n + '?text=' + encodeURIComponent(C.mensagemWhatsapp || ''); };
  var fmt = function (n) { var d = n.replace(/^55/, ''); return '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4); };
  var agendarUrl = numeros.length ? waLink(numeros[0]) : insta; // sem número: leva ao Instagram
  $$('[data-agendar]').forEach(function (a) { a.href = agendarUrl; });
  $$('[data-instagram]').forEach(function (a) { a.href = insta; });

  // Números no rodapé
  var waLi = $('[data-contato-whats]');
  if (waLi && numeros.length) {
    waLi.querySelector('span').innerHTML = numeros.map(function (n) {
      return '<a href="' + waLink(n) + '" target="_blank" rel="noopener">' + fmt(n) + '</a>';
    }).join('<br>');
    waLi.hidden = false;
  }

  // Com mais de um número: janela para o cliente escolher
  if (numeros.length > 1) {
    var modal = $('#wa-modal'), opts = $('#wa-options');
    opts.innerHTML = numeros.map(function (n) {
      return '<a class="btn btn--gold" href="' + waLink(n) + '" target="_blank" rel="noopener">' +
        '<svg class="ico"><use href="#i-whats"/></svg> ' + fmt(n) + '</a>';
    }).join('');
    var openWa = function () { modal.hidden = false; requestAnimationFrame(function () { modal.classList.add('is-open'); }); };
    var closeWa = function () { modal.classList.remove('is-open'); setTimeout(function () { modal.hidden = true; }, 250); };
    $$('[data-agendar]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); openWa(); });
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('.wa-modal__close') || e.target.closest('#wa-options a')) closeWa();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeWa(); });
  }

  var tel = (C.telefone || '').trim();
  if (tel) {
    var li = $('[data-contato-tel]'), a = $('[data-tel]');
    a.textContent = tel;
    a.href = 'tel:+' + (tel.replace(/\D/g, '').length <= 11 ? '55' : '') + tel.replace(/\D/g, '');
    li.hidden = false;
  }

  /* ---------- Preços ---------- */
  var precos = C.precos || {};
  $$('[data-preco]').forEach(function (el) {
    var v = (precos[el.getAttribute('data-preco')] || '').trim();
    if (v) el.textContent = v; else el.remove();
  });

  /* ---------- Horários + aberto agora ---------- */
  var horarios = C.horarios || [];
  var list = $('#hours');
  var algumPreenchido = horarios.some(function (h) { return h.fechado || (h.periodos && h.periodos.length); });
  // getDay(): 0 = domingo. A lista começa na segunda.
  var hojeIdx = (new Date().getDay() + 6) % 7;
  horarios.forEach(function (h, i) {
    var txt = h.fechado ? 'Fechado'
      : (h.periodos && h.periodos.length) ? h.periodos.map(function (p) { return p[0] + ' – ' + p[1]; }).join(' · ')
      : 'A confirmar';
    var item = document.createElement('li');
    if (i === hojeIdx) item.className = 'is-today';
    item.innerHTML = '<span>' + esc(h.dia) + (i === hojeIdx ? ' <em>hoje</em>' : '') + '</span><span>' + esc(txt) + '</span>';
    list.appendChild(item);
  });
  if (!algumPreenchido) $('#hours-note').hidden = false;

  var hoje = horarios[hojeIdx];
  if (hoje && (hoje.fechado || (hoje.periodos && hoje.periodos.length))) {
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    var toMin = function (s) { var p = s.split(':'); return +p[0] * 60 + +(p[1] || 0); };
    var aberto = !hoje.fechado && hoje.periodos.some(function (p) { return mins >= toMin(p[0]) && mins < toMin(p[1]); });
    var st = $('#status');
    st.className = 'status ' + (aberto ? 'status--open' : 'status--closed');
    st.innerHTML = '<span></span>' + (aberto ? 'Aberto agora' : 'Fechado agora');
    st.hidden = false;
  }

  /* ---------- Depoimentos ---------- */
  var deps = (C.depoimentos || []).filter(function (d) { return d && d.texto; });
  if (deps.length) {
    var box = $('#depoimentos');
    box.innerHTML = deps.map(function (d) {
      var n = Math.max(1, Math.min(5, d.estrelas || 5)), s = '';
      for (var i = 0; i < n; i++) s += '<svg><use href="#i-star"/></svg>';
      return '<figure class="testimonial reveal"><span class="stars stars--sm">' + s + '</span>' +
        '<blockquote>“' + esc(d.texto) + '”</blockquote><figcaption>' + esc(d.nome) + '</figcaption></figure>';
    }).join('');
    box.hidden = false;
  }

  /* ---------- Cabeçalho e menu ---------- */
  var header = $('#header'), burger = $('#burger'), nav = $('#nav');
  var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 30); };
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  var setMenu = function (open) {
    nav.classList.toggle('is-open', open);
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    document.body.classList.toggle('menu-open', open);
  };
  burger.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  /* ---------- Animações ao rolar ---------- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el, i) {
      // efeito cascata em grupos (cartões, galeria)
      var sib = el.parentElement ? $$('.reveal', el.parentElement).indexOf(el) : 0;
      el.style.setProperty('--d', Math.min(sib, 6) * 0.08 + 's');
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Lightbox ---------- */
  var lb = $('#lightbox'), lbImg = $('img', lb);
  var closeLb = function () { lb.classList.remove('is-open'); setTimeout(function () { lb.hidden = true; }, 250); };
  $$('.gallery__item').forEach(function (b) {
    b.addEventListener('click', function () {
      var img = $('img', b);
      lbImg.src = b.getAttribute('data-full'); lbImg.alt = img ? img.alt : '';
      lb.hidden = false; requestAnimationFrame(function () { lb.classList.add('is-open'); });
    });
  });
  lb.addEventListener('click', function (e) { if (e.target !== lbImg) closeLb(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!lb.hidden) closeLb(); setMenu(false); }
  });

  $('#year').textContent = new Date().getFullYear();
})();
