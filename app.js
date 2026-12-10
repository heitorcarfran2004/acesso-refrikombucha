/* Área de membros, modelo único (apps/membros-base/shell). A config do app fica em window.APP (config.js de cada app).
   Login pelo e-mail da compra: as compras vêm do LowSpy Tracker pela função "membros" do Supabase.
   Os links antigos (?l=completo, ?l=cerveja...) continuam liberando no aparelho, como antes. */
(function () {
  'use strict';
  var A = window.APP;
  var FN = 'https://pdsnjmdgvwfomuvbjtiw.supabase.co/functions/v1/membros';
  var PRE = 'm-' + A.id + '-';
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(PRE + k); } catch (e) {} },
  };
  var SS = { get: function (k) { try { return sessionStorage.getItem(PRE + k); } catch (e) { return null; } }, set: function (k) { try { sessionStorage.setItem(PRE + k, '1'); } catch (e) {} } };
  var STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var PUSH_OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var DESC = A.desconto || 0;
  var disp = LS.get('disp');
  if (!disp) { disp = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); LS.set('disp', disp); }

  var st = { email: LS.get('email', ''), nome: LS.get('nome', ''), acessos: LS.get('acessos', []), legado: LS.get('legado', []),
    pedidos: LS.get('pedidos', []), push: LS.get('push', false) };
  var pedidoInstalar = null;

  /* ---------- utilitários ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function svg(path, extra) { var s = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' + (extra || '') + '>' + path + '</svg>'; var d = el('span'); d.innerHTML = s; return d.firstChild; }
  var IC = {
    inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    meus: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    suporte: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12Z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14"/><path d="M12 17h.01"/>',
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    voltar: '<path d="m15 18-6-6 6-6"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    cadeadoCheio: '<path fill="currentColor" stroke="none" d="M12 2a5 5 0 0 0-5 5v3.2H6.2A2.2 2.2 0 0 0 4 12.4v7.4A2.2 2.2 0 0 0 6.2 22h11.6a2.2 2.2 0 0 0 2.2-2.2v-7.4a2.2 2.2 0 0 0-2.2-2.2H17V7a5 5 0 0 0-5-5Zm-3 8.2V7a3 3 0 0 1 6 0v3.2H9Z"/>',
    compartilhar: '<path d="M12 3v13"/><path d="m7 8 5-5 5 5"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/>',
    mais: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
    baixar: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  };
  var real = function (v) { return 'R$ ' + Number(v).toFixed(2).replace('.', ','); };
  var comDesc = function (v, it) { return it && it.precoDesc ? it.precoDesc : Math.round(v * (100 - DESC)) / 100; };
  var pad3 = function (n) { return String(n).padStart(3, '0'); };
  var semAcento = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  function toast(t) { var T = $('#toast'); T.replaceChildren(el('div', null, t)); clearTimeout(toast.t); toast.t = setTimeout(function () { T.replaceChildren(); }, 3200); }
  function post(c) {
    return fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ app: A.id, disp: disp, email: st.email || null, standalone: STANDALONE }, c)) })
      .then(function (r) { return r.json(); });
  }
  function ev(tipo, item, dados) { post({ acao: 'evento', tipo: tipo, item: item || null, dados: dados || null }).catch(function () {}); }
  function salvar() { ['email', 'nome', 'acessos', 'legado', 'pedidos', 'push'].forEach(function (k) { LS.set(k, st[k]); }); }

  /* ---------- acesso ---------- */
  // acessos guardados pelo app antigo deste domínio (ex.: "vc-acessos")
  if (A.legadoChave) { try { (JSON.parse(localStorage.getItem(A.legadoChave)) || []).forEach(function (v) { if (typeof v === 'string' && st.legado.indexOf(v) < 0) st.legado.push(v); }); } catch (e) {} }
  // links antigos: ?l=completo,cerveja (os combos abrem vários)
  (function () {
    var q = new URLSearchParams(location.search).get('l');
    if (!q) return;
    q.split(',').forEach(function (x) {
      x = x.trim().toLowerCase();
      if (!/^[a-z0-9_-]+$/.test(x)) return;
      [x].concat((A.combos || {})[x] || []).forEach(function (v) { if (st.legado.indexOf(v) < 0) st.legado.push(v); });
    });
    LS.set('legado', st.legado);
    history.replaceState(null, '', location.pathname + location.hash);
  })();
  function todosAcessos() {
    var lista = st.acessos.slice();
    st.legado.forEach(function (l) { lista.push({ host: A.host, l: l }); });
    var mais = [];
    lista.forEach(function (a) { if (a.host === A.host) ((A.combos || {})[a.l] || []).forEach(function (l) { mais.push({ host: A.host, l: l }); }); });
    return lista.concat(mais);
  }
  function tem(it) {
    if (it.pacote) return it.pacote.every(function (id) { var x = acha(id); return x && tem(x); });
    var todos = todosAcessos();
    return (it.libera || []).some(function (x) {
      var host = A.host, l = x;
      if (x.indexOf(':') > 0) { host = x.split(':')[0]; l = x.split(':')[1]; }
      return todos.some(function (a) { return a.host === host && (l === '*' || a.l === l); });
    });
  }
  var meus = function () { return A.itens.filter(function (i) { return !i.pacote && tem(i); }); };
  var aVenda = function () { return A.itens.filter(function (i) { return !tem(i) && i.checkout; }); };
  var acha = function (id) { return A.itens.find(function (i) { return i.id === id; }); };
  var logado = function () { return !!st.email || (st.legado.length > 0 && LS.get('sem-email', false)); };
  var descontoLiberado = function () { return DESC > 0 && st.push; };

  function sincronizar(email) {
    return post({ acao: 'entrar', email: email }).then(function (r) {
      if (r && r.ok) { st.email = email; st.nome = r.nome || st.nome; st.acessos = r.acessos || []; st.pedidos = r.pedidos || []; salvar(); }
      return r;
    });
  }

  /* ---------- progresso de leitura ---------- */
  var lido = function (id) { return LS.get('lido-' + id, 0); };
  function marcaLido(id, p) { LS.set('lido-' + id, p); LS.set('ultimo', { id: id, p: p, t: Date.now() }); }

  /* ---------- navegação ---------- */
  var ABAS = [['inicio', 'Início'], ['meus', 'Meus produtos'], ['suporte', 'Suporte'], ['perfil', 'Perfil']];
  function abas(on) {
    var w = el('div', 'abas'), n = el('nav');
    ABAS.forEach(function (a) {
      var b = el('button', a[0] === on ? 'on' : ''); b.type = 'button';
      b.append(svg(IC[a[0]]), el('span', null, a[1]));
      b.onclick = function () { location.hash = a[0] === 'inicio' ? '' : a[0]; };
      n.append(b);
    });
    w.append(n); return w;
  }
  function topo(opts) {
    var t = el('header', 'topo');
    if (opts && opts.voltar) {
      var v = el('button', 'voltar'); v.type = 'button'; v.setAttribute('aria-label', 'Voltar'); v.append(svg(IC.voltar));
      v.onclick = function () { if (history.length > 1 && document.referrer.indexOf(location.host) >= 0) history.back(); else location.hash = opts.para || ''; };
      t.append(v);
    } else {
      var lg = el('img', 'logo'); lg.src = A.logo; lg.alt = ''; t.append(lg);
    }
    var m = el('div', 'marca'); m.append(el('b', null, (opts && opts.titulo) || A.curto), el('span', null, (opts && opts.sub) || A.sub)); t.append(m);
    if (!(opts && opts.semAvatar)) {
      var av = el('button', 'avatar', (st.nome || st.email || '?').charAt(0).toUpperCase()); av.type = 'button'; av.setAttribute('aria-label', 'Perfil');
      av.onclick = function () { location.hash = 'perfil'; }; t.append(av);
    }
    return t;
  }
  function tela(conteudo, aba, opts) {
    var R = $('#app'); R.className = ''; R.replaceChildren(topo(opts), conteudo); if (aba !== false) R.append(abas(aba));
    window.scrollTo(0, 0);
  }

  /* ---------- cartões de produto ---------- */
  // capas verticais 2:3 (geradas uma por uma); "contain" para nunca cortar título de capa fora do padrão
  function capa(it, cls) {
    if (it.capa) { var i = el('img', cls || 'capa'); i.src = it.capa; i.alt = ''; i.loading = 'lazy'; return i; }
    return el('div', (cls || 'capa') + ' emoji', it.emoji || '📘');
  }
  var ROTULO = { principal: 'Principal', bonus: 'Bônus', extra: 'Extra', loja: 'Novo' };
  function rotulo(it, ok) { return it.grupo === 'loja' && ok ? 'Seu' : (ROTULO[it.grupo] || 'Material'); }
  function progresso(it, alvo) {
    if (it.embreve) { alvo.append(el('span', 'd breve', '⏳ Em breve')); return; }
    if (it.tipo === 'livro' && it.paginas) {
      var p = lido(it.id), pct = Math.round((p / it.paginas) * 100);
      alvo.append(el('span', 'd', p ? pct + '% lido' : it.paginas + ' páginas'));
      if (p) { var br = el('div', 'barra'), i = el('i'); i.style.width = pct + '%'; br.append(i); alvo.append(br); }
    } else alvo.append(el('span', 'd', it.resumo || it.desc || 'Toque para abrir'));
  }
  function precoEl(it) {
    var pr = el('div', 'preco');
    if (descontoLiberado() && it.checkoutDesc) pr.append(el('s', null, real(it.preco)), el('b', null, real(comDesc(it.preco, it))));
    else { if (it.de) pr.append(el('s', null, real(it.de))); pr.append(el('b', null, real(it.preco))); }
    if (DESC && it.checkoutDesc) pr.append(el('span', 'selo-off', descontoLiberado() ? DESC + '% OFF' : '-' + DESC + '% no app'));
    return pr;
  }
  function cadeado() { var c = el('span', 'cadeado'); c.append(svg(IC.cadeadoCheio)); return c; }
  // cartão vertical do carrossel
  function cartaoV(it) {
    var ok = tem(it), b = el('button', 'card vcard' + (ok ? '' : ' travado')); b.type = 'button';
    var cp = el('div', 'vcapa'); cp.append(capa(it, 'img')); if (!ok) cp.append(cadeado()); b.append(cp);
    var inf = el('div', 'info'); inf.append(el('small', 'etq', rotulo(it, ok)), el('b', null, it.titulo));
    if (ok) progresso(it, inf); else inf.append(precoEl(it));
    b.append(inf); b.onclick = function () { location.hash = 'item-' + it.id; };
    return b;
  }
  // linha empilhada (Meus produtos e "Libere mais")
  function linhaProd(it) {
    var ok = tem(it), b = el('button', 'card lprod' + (ok ? '' : ' travado')); b.type = 'button';
    var th = el('div', 'th'); th.append(capa(it, 'img')); if (!ok) th.append(cadeado()); b.append(th);
    var tx = el('div', 'tx'); tx.append(el('small', 'etq', rotulo(it, ok)), el('b', null, it.titulo));
    if (ok) progresso(it, tx);
    else { if (it.desc) tx.append(el('span', 'd', it.desc)); tx.append(precoEl(it)); }
    b.append(tx);
    var ac = el('span', 'acao' + (ok ? ' abrir' : ''), ok ? 'Abrir' : 'Ver'); b.append(ac);
    b.onclick = function () { location.hash = 'item-' + it.id; };
    return b;
  }
  function secTit(t, sub) { var d = el('div', 'sec-tit'); d.append(el('h2', null, t)); if (sub) d.append(el('span', null, sub)); return d; }

  /* ---------- telas ---------- */
  function telaInicio() {
    var P = el('main', 'pagina'), mine = meus(), venda = aVenda();
    var ola = el('section', 'card ola');
    ola.append(el('h1', null, 'Olá' + (st.nome ? ', ' + st.nome : '') + ' 👋'), el('p', null, A.boasVindas));
    P.append(ola);

    if (!STANDALONE) P.append(bannerInstalar());
    else if (PUSH_OK && !st.push && DESC && Notification.permission !== 'denied') P.append(bannerPush());

    // banner 16:9 do material principal
    var princ = mine.filter(function (i) { return (i.grupo || 'principal') === 'principal'; });
    princ.forEach(function (it) {
      var h = el('button', 'card hero'); h.type = 'button';
      var im = el('img'); im.src = it.banner || A.banner || it.capa; im.alt = ''; h.append(im);
      var tx = el('div', 'hero-txt'), p = lido(it.id);
      tx.append(el('small', 'etq', 'Material principal'), el('b', null, it.titulo));
      if (it.paginas) {
        tx.append(el('span', 'd', p > 1 ? 'Você parou na página ' + p + ' de ' + it.paginas : (A.numero ? A.numero + ' ' + (A.numeroRotulo || '') + ' · ' : '') + it.paginas + ' páginas'));
        if (p) { var br = el('div', 'barra'), i = el('i'); i.style.width = Math.round(p / it.paginas * 100) + '%'; br.append(i); tx.append(br); }
      }
      tx.append(el('span', 'btn largo', p > 1 ? '📖 Continuar lendo' : (it.botao || '📖 Abrir o material')));
      h.append(tx);
      h.onclick = function () { location.hash = 'item-' + it.id; };
      P.append(h);
    });

    var u = LS.get('ultimo'), ui = u && acha(u.id);
    if (ui && tem(ui) && (ui.grupo || 'principal') !== 'principal') {
      var c = el('button', 'card continuar'); c.type = 'button'; c.append(capa(ui, ''));
      var d = el('div'); d.append(el('small', null, 'Continuar de onde parou'), el('b', null, ui.titulo), el('span', null, 'Página ' + u.p + (ui.paginas ? ' de ' + ui.paginas : '')));
      c.append(d); c.onclick = function () { location.hash = 'ler-' + ui.id + '-' + u.p; }; P.append(c);
    }

    // carrossel: bônus e extras que a pessoa já tem
    var outros = mine.filter(function (i) { return (i.grupo || 'principal') !== 'principal'; });
    if (outros.length) {
      var temBonus = outros.some(function (i) { return i.grupo === 'bonus'; }), temOutro = outros.some(function (i) { return i.grupo !== 'bonus'; });
      var s1 = el('section', 'sec'); s1.append(secTit(temBonus && temOutro ? 'Seus bônus e extras' : temBonus ? 'Seus bônus' : 'Seus extras', outros.length + ' liberado' + (outros.length === 1 ? '' : 's')));
      var car = el('div', 'carrossel'); outros.forEach(function (it) { car.append(cartaoV(it)); }); s1.append(car);
      P.append(s1);
    }
    if (!mine.length) P.append(el('div', 'card vazio', 'Nenhum material liberado neste aparelho ainda. Entre com o e-mail da compra no Perfil.'));

    // à venda: empilhados
    if (venda.length) {
      var s2 = el('section', 'sec');
      s2.append(secTit(A.tituloLoja || 'Libere mais materiais', descontoLiberado() ? DESC + '% OFF liberado' : ''));
      var L = el('div', 'lista-prod'); venda.forEach(function (it) { L.append(linhaProd(it)); }); s2.append(L); P.append(s2);
    }
    var aj = el('p', 'vazio'); aj.append('Alguma dúvida? '); var l = el('a', 'link', 'Fale com o suporte'); l.href = '#suporte'; aj.append(l); P.append(aj);
    tela(P, 'inicio');
  }

  function telaMeus() {
    var P = el('main', 'pagina'), mine = meus();
    var s = el('section', 'sec'); s.append(secTit('Meus produtos', mine.length + ' no total'));
    ['principal', 'bonus', 'extra', 'loja'].forEach(function (gr) {
      var lista = mine.filter(function (i) { return (i.grupo || 'principal') === gr; });
      if (!lista.length) return;
      s.append(el('h3', 'tit sub-grupo', { principal: 'Material principal', bonus: 'Bônus', extra: 'Extras que você liberou', loja: 'Outros produtos' }[gr]));
      var L = el('div', 'lista-prod'); lista.forEach(function (it) { L.append(linhaProd(it)); }); s.append(L);
    });
    if (!mine.length) s.append(el('div', 'card vazio', 'Nada liberado ainda neste aparelho.'));
    var r = el('button', 'btn claro largo', '↻ Já comprei, atualizar meus acessos'); r.type = 'button';
    r.onclick = function () { atualizar(true); }; s.append(r);
    P.append(s); tela(P, 'meus');
  }

  function atualizar(avisa) {
    if (!st.email) { if (avisa) location.hash = 'perfil'; return Promise.resolve(); }
    var antes = meus().length;
    return sincronizar(st.email).then(function () {
      var depois = meus().length;
      if (avisa) toast(depois > antes ? '🎉 ' + (depois - antes) + ' material(is) novo(s) liberado(s)!' : 'Acessos atualizados.');
      if (depois !== antes || avisa) rota();
    }).catch(function () { if (avisa) toast('Sem internet agora. Tente de novo.'); });
  }

  /* ---------- produto ---------- */
  function telaItem(id) {
    var it = acha(id); if (!it) { location.hash = ''; return; }
    var ok = tem(it), P = el('main', 'pagina');
    var h = el('section', 'heroi'); h.append(capa(it, it.capa ? '' : 'emoji'));
    var d = el('div'); d.append(el('h1', null, it.titulo), el('p', null, it.desc || '')); h.append(d); P.append(h);
    ev(ok ? 'viu_item' : 'viu_bloqueado', it.id);
    if (!ok) { P.append.apply(P, blocoCompra(it)); tela(P, false, { voltar: true, titulo: it.titulo, sub: 'Disponível no app', semAvatar: true }); return; }

    if (it.embreve) {
      var eb = el('div', 'card vazio'); eb.append(el('b', null, '⏳ Em preparação'), el('br'), document.createTextNode('Este bônus já é seu e aparece aqui assim que ficar pronto.' + (PUSH_OK ? ' Você recebe o aviso por notificação.' : '')));
      P.append(eb);
    } else if (it.tipo === 'livro') {
      var p = lido(it.id), ac = el('div', 'sec');
      var bl = el('button', 'btn largo', p > 1 ? '📖 Continuar da página ' + p : '📖 Começar a ler'); bl.type = 'button';
      bl.onclick = function () { location.hash = 'ler-' + it.id + '-' + (p || 1); }; ac.append(bl);
      if (it.pdf) { var a = el('a', 'btn claro largo'); a.href = it.pdf; a.setAttribute('download', it.pdfNome || ''); a.append(svg(IC.baixar, 'width="18" height="18"'), el('span', null, 'Baixar em PDF para imprimir')); ac.append(a); }
      P.append(ac);
      if (it.secoes && it.secoes.length) {
        var ch = el('div', 'chips'); it.secoes.forEach(function (s) { var c = el('button', 'chip', s.nome); c.type = 'button'; c.onclick = function () { location.hash = 'ler-' + it.id + '-' + s.p; }; ch.append(c); });
        P.append(ch);
      }
      if (it.receitas && it.receitas.length) P.append(listaReceitas(it));
    } else if (it.tipo === 'receitas') {
      P.append(el('p', 'vazio', 'Carregando…')); tela(P, false, { voltar: true, titulo: it.titulo, sub: 'Seu material' });
      return carregaTexto(it, P);
    } else if (it.tipo === 'externo') {
      var e = el('a', 'btn largo', 'Abrir o material ↗'); e.href = it.url; e.target = '_blank'; e.rel = 'noopener'; P.append(e);
    } else if (it.tipo === 'pdf') {
      var b2 = el('a', 'btn largo'); b2.href = it.pdf; b2.setAttribute('download', it.pdfNome || ''); b2.append(svg(IC.baixar, 'width="18" height="18"'), el('span', null, 'Baixar o PDF')); P.append(b2);
    } else if (it.tipo === 'texto') {
      P.append(el('p', 'vazio', 'Carregando…')); tela(P, false, { voltar: true, titulo: it.titulo, sub: 'Seu material' });
      return carregaGuiaTexto(it, P);
    } else if (it.tipo === 'ferramenta') {
      P.append(el('p', 'vazio', 'Carregando…')); tela(P, false, { voltar: true, titulo: it.titulo, sub: 'Seu material' });
      return carregaFerramenta(it, P);
    } else if (it.tipo === 'videos') {
      P.append(listaVideos(it));
    }
    tela(P, false, { voltar: true, titulo: it.titulo, sub: 'Seu material' });
  }

  /* ---------- vídeos (tipo 'videos': episódios com <video>; o último assistido fica salvo no aparelho) ---------- */
  function listaVideos(it) {
    var s = el('section', 'sec vid-sec'), eps = it.videos || [], chave = 'video-' + it.id;
    var player = el('div', 'card vid-player'); player.hidden = true;
    var v = el('video', 'vid-video'); v.controls = true; v.setAttribute('playsinline', ''); v.preload = 'none';
    var nome = el('b', 'vid-nome'); player.append(v, nome); s.append(player);
    var botoes = [];
    function marca(i) { botoes.forEach(function (b, j) { b.classList.toggle('on', j === i); }); }
    function tocar(i) {
      var ep = eps[i]; if (!ep) return;
      v.poster = ep.capa || ''; v.src = ep.video; player.hidden = false;
      nome.textContent = (ep.num ? 'Episódio ' + ep.num + ' · ' : '') + ep.titulo;
      LS.set(chave, i); marca(i); ev('leu', it.id, { ep: ep.id || i }); c.textContent = '▶ Continuar: episódio ' + (ep.num || i + 1);
      player.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    }
    v.onended = function () { var i = LS.get(chave, 0); if (i + 1 < eps.length) LS.set(chave, i + 1); };
    var ult = LS.get(chave, null);
    var c = el('button', 'btn largo', ult == null ? '▶ Assistir o 1º episódio' : '▶ Continuar: episódio ' + (eps[ult] && eps[ult].num || ult + 1)); c.type = 'button';
    c.onclick = function () { tocar(ult == null ? 0 : ult); }; s.append(c);
    var t = el('div', 'sec-tit'); t.append(el('h2', null, 'Episódios'), el('span', null, eps.length + ' episódios')); s.append(t);
    var L = el('div', 'vid-lista');
    eps.forEach(function (ep, i) {
      var b = el('button', 'card vid-ep' + (i === ult ? ' on' : '')); b.type = 'button';
      var th = el('div', 'vid-th'); if (ep.capa) { var im = el('img'); im.src = ep.capa; im.alt = ''; im.loading = 'lazy'; th.append(im); } th.append(el('span', 'vid-play', '▶')); b.append(th);
      var tx = el('div', 'vid-tx'); tx.append(el('small', 'etq', 'Episódio ' + (ep.num || i + 1)), el('b', null, ep.orixa ? ep.orixa : ep.titulo)); if (ep.orixa) tx.append(el('span', 'd', ep.titulo)); b.append(tx);
      b.onclick = function () { tocar(i); }; botoes.push(b); L.append(b);
    });
    s.append(L);
    return s;
  }

  function blocoCompra(it) {
    var out = [];
    if (it.vem && it.vem.length) {
      var s = el('section', 'sec'); s.append(el('h2', 'tit', 'O que vem')); var ul = el('ul', 'lista-ok');
      it.vem.forEach(function (x) { ul.append(el('li', null, x)); }); s.append(ul); out.push(s);
    }
    if (it.amostra && it.amostra.length) {
      var am = el('div', 'chips'); it.amostra.forEach(function (src) { var i = el('img'); i.src = src; i.alt = ''; i.loading = 'lazy'; i.style.cssText = 'width:150px;border-radius:12px;flex:none;box-shadow:var(--sombra)'; am.append(i); });
      out.push(am);
    }
    var of = el('section', 'card oferta'), val = el('div', 'valores');
    var temDesc = DESC && it.checkoutDesc, liberado = descontoLiberado() && it.checkoutDesc;
    if (liberado) val.append(el('s', null, real(it.preco)), el('b', null, real(comDesc(it.preco, it))), el('span', 'selo-off', DESC + '% OFF do app'));
    else { if (it.de) val.append(el('s', null, real(it.de))); val.append(el('b', null, real(it.preco))); }
    of.append(val);
    var cta = el('a', 'btn largo' + (liberado ? ' verde' : ''), liberado ? '🔓 Desbloquear com ' + DESC + '% OFF' : '🔓 Desbloquear agora');
    cta.href = linkCompra(it, liberado); cta.target = '_blank'; cta.rel = 'noopener';
    cta.onclick = function () { ev('clicou_comprar', it.id, { desconto: !!liberado, preco: liberado ? comDesc(it.preco, it) : it.preco }); LS.set('comprando', Date.now()); };
    of.append(cta);
    of.append(el('small', null, 'Pagamento único por Pix ou cartão. Liberado aqui no app, no mesmo e-mail, logo depois do pagamento.'));
    out.push(of);
    if (temDesc && !liberado) {
      var dc = el('button', 'desconto'); dc.type = 'button';
      dc.append(el('div', 'pct', '-' + DESC + '%'));
      var t = el('div'); t.append(el('b', null, 'Pague ' + real(comDesc(it.preco, it)) + ' com o desconto do app'),
        el('span', null, STANDALONE || !IOS ? 'Ative as notificações e o desconto é liberado na hora.' : 'Baixe o app e ative as notificações para liberar.'));
      dc.append(t); dc.onclick = function () { if (STANDALONE || (!IOS && PUSH_OK)) folhaPush(it.id); else folhaInstalar(); };
      out.push(dc);
      if (!SS.get('popup-desc-' + it.id)) { SS.set('popup-desc-' + it.id); setTimeout(function () { folhaDescontoItem(it); }, 700); }
    }
    var ja = el('button', 'btn claro largo', '↻ Já paguei, liberar aqui'); ja.type = 'button'; ja.onclick = function () { atualizar(true); }; out.push(ja);
    return out;
  }
  function linkCompra(it, desc, conteudo) {
    var u = new URL(desc ? it.checkoutDesc : it.checkout);
    u.searchParams.set('utm_source', 'app'); u.searchParams.set('utm_medium', A.id); u.searchParams.set('utm_campaign', it.id);
    u.searchParams.set('utm_content', conteudo || (desc ? 'desconto' + DESC : 'cheio')); u.searchParams.set('utm_term', disp);
    if (st.email) u.searchParams.set('email', st.email);
    return u.toString();
  }

  function listaReceitas(it) {
    var s = el('section', 'sec'), t = el('div', 'sec-tit'); var IX = it.indice || A.indice || {}; t.append(el('h2', null, IX.titulo || 'Índice das receitas'), el('span', null, it.receitas.length + ' ' + (IX.unidade || 'receitas'))); s.append(t);
    var inp = el('input', 'busca'); inp.type = 'search'; inp.placeholder = IX.busca || 'Buscar fruta ou receita…'; s.append(inp);
    var L = el('div', 'card receitas'); L.style.padding = '0 12px';
    var linhas = it.receitas.map(function (r) {
      var b = el('button'); b.type = 'button'; b.append(el('span', 'n', String(r.n).padStart(2, '0')));
      var sp = el('span'); sp.append(r.nome); sp.append(el('small', null, r.sabor || r.cat || '')); b.append(sp);
      b.onclick = function () { location.hash = 'ler-' + it.id + '-' + r.p; }; L.append(b);
      return { b: b, t: semAcento(r.nome + ' ' + (r.sabor || '') + ' ' + (r.cat || '')) };
    });
    inp.oninput = function () { var q = semAcento(inp.value.trim()); linhas.forEach(function (x) { x.b.hidden = q && x.t.indexOf(q) < 0; }); };
    s.append(L); return s;
  }

  /* ---------- leitor de páginas ---------- */
  function telaLer(id, p) {
    var it = acha(id); if (!it || !tem(it)) { location.hash = 'item-' + id; return; }
    p = Math.min(Math.max(1, p || 1), it.paginas);
    var R = $('#app'); R.className = 'leitor';
    var tp = el('header', 'topo'), v = el('button', 'voltar'); v.type = 'button'; v.append(svg(IC.voltar)); v.onclick = function () { location.hash = 'item-' + id; };
    var m = el('div', 'marca'), cont = el('span', null, 'Página ' + p + ' de ' + it.paginas); m.append(el('b', null, it.titulo), cont);
    var S = el('select'); S.setAttribute('aria-label', 'Ir para'); var o0 = el('option', null, 'Ir para…'); o0.value = ''; S.append(o0);
    (it.secoes || []).forEach(function (s) { var o = el('option', null, s.nome); o.value = s.p; S.append(o); });
    (it.receitas || []).forEach(function (r) { var o = el('option', null, String(r.n).padStart(2, '0') + '. ' + r.nome); o.value = r.p; S.append(o); });
    S.onchange = function () { if (S.value) vai(+S.value); S.value = ''; };
    tp.append(v, m, S);
    var F = el('div', 'folhas'), imgs = [];
    for (var i = 1; i <= it.paginas; i++) {
      var im = el('img'); im.alt = 'Página ' + i; im.dataset.p = i; im.loading = 'lazy'; im.decoding = 'async';
      im.src = it.dir + '/' + pad3(i) + '.' + (it.ext || 'webp'); imgs.push(im); F.append(im);
    }
    var fim = el('div', 'fim'); fim.append(el('b', 'tit', 'Fim do material 🎉'));
    var bv = el('button', 'btn ouro', 'Voltar para o início'); bv.type = 'button'; bv.onclick = function () { location.hash = ''; }; fim.append(bv); F.append(fim);
    R.replaceChildren(tp, F, abas('meus'));
    function vai(n) { var alvo = imgs[n - 1]; if (alvo) { window.scrollTo(0, alvo.getBoundingClientRect().top + window.scrollY - 64); } }
    var ultimo = 0, maior = lido(id);
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; var n = +e.target.dataset.p; if (n === ultimo) return; ultimo = n;
        cont.textContent = 'Página ' + n + ' de ' + it.paginas; marcaLido(id, n);
        if (n > maior) { maior = n; if (n === it.paginas || n % 10 === 0) ev('leu', id, { p: n }); }
        history.replaceState(null, '', '#ler-' + id + '-' + n);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    imgs.forEach(function (x) { obs.observe(x); });
    // as páginas acima da escolhida carregam na hora, para o salto cair no lugar certo
    for (var k = 0; k < p; k++) imgs[k].loading = 'eager';
    requestAnimationFrame(function () { vai(p); setTimeout(function () { vai(p); }, 350); });
    marcaLido(id, p);
  }

  /* ---------- receitas em texto (extras) ---------- */
  var cacheTexto = {};
  function carregaTexto(it, P) {
    var pinta = function (g) {
      var out = [];
      if (g.intro) out.push(el('p', null, g.intro));
      if (g.aviso) out.push(el('div', 'aviso', '⚠️ ' + g.aviso));
      if (g.antes && g.antes.length) {
        var A2 = el('div', 'antes'); g.antes.forEach(function (a) { var c = el('div', 'card'); c.append(el('div', 'ic', a.icone), el('b', null, a.titulo), el('span', null, a.texto)); A2.append(c); });
        out.push(A2);
      }
      var inp = el('input', 'busca'); inp.type = 'search'; inp.placeholder = 'Buscar receita…'; out.push(inp);
      var blocos = [];
      (g.secoes || []).forEach(function (s) {
        var sec = el('section', 'sec'), h = el('h2', 'tit', (s.icone ? s.icone + ' ' : '') + s.nome); sec.append(h);
        var itens = [];
        s.receitas.forEach(function (r) {
          var d = el('details', 'card rec'), sm = el('summary'); sm.append(el('span', 'ic', r.icone || '🍶'));
          var tx = el('span'); tx.append(el('b', null, String(r.n).padStart(2, '0') + '. ' + r.nome), el('small', null, [r.rende && 'Rende ' + r.rende, r.tempo].filter(Boolean).join(' · ')));
          sm.append(tx); d.append(sm);
          var cp = el('div', 'corpo');
          if (r.ficha && r.ficha.length) cp.append(el('p', null, r.ficha.join(' · ')));
          cp.append(el('h4', null, 'Ingredientes')); var ul = el('ul'); (r.ingredientes || []).forEach(function (x) { ul.append(el('li', null, x)); }); cp.append(ul);
          cp.append(el('h4', null, 'Modo de fazer')); var ol = el('ol'); (r.passos || []).forEach(function (x) { ol.append(el('li', null, x)); }); cp.append(ol);
          if (r.dica) cp.append(el('div', 'dica', '💡 ' + r.dica));
          d.append(cp); sec.append(d);
          itens.push({ d: d, t: semAcento(r.nome + ' ' + (r.ingredientes || []).join(' ')) });
        });
        blocos.push({ sec: sec, itens: itens }); out.push(sec);
      });
      inp.oninput = function () {
        var q = semAcento(inp.value.trim());
        blocos.forEach(function (b) { var n = 0; b.itens.forEach(function (x) { var ok = !q || x.t.indexOf(q) >= 0; x.d.hidden = !ok; if (ok) n++; }); b.sec.hidden = n === 0; });
      };
      P.replaceChildren.apply(P, [P.firstChild].concat(out));
    };
    if (cacheTexto[it.id]) return pinta(cacheTexto[it.id]);
    fetch(it.fonte).then(function (r) { return r.json(); }).then(function (g) { cacheTexto[it.id] = g; pinta(g); })
      .catch(function () { P.lastChild.textContent = 'Não foi possível carregar agora. Confira a internet e tente de novo.'; });
  }

  /* ---------- tipo 'texto' (guia em texto: seções → cartões abríveis com blocos, busca) e tipo 'ferramenta' (módulo JS do app) ---------- */
  // texto: it.fonte = JSON { intro, aviso, busca, secoes: [{ nome, icone, itens: [{ icone, titulo, sub, blocos: [{ t, p | lista | passos }], dica }] }] }
  function carregaGuiaTexto(it, P) {
    var pinta = function (g) {
      var out = [];
      if (g.intro) out.push(el('p', 'txt-intro', g.intro));
      if (g.aviso) out.push(el('div', 'aviso', '⚠️ ' + g.aviso));
      var inp = el('input', 'busca'); inp.type = 'search'; inp.placeholder = g.busca || 'Buscar…'; out.push(inp);
      var blocos = [];
      (g.secoes || []).forEach(function (s) {
        var sec = el('section', 'sec'); sec.append(el('h2', 'tit', (s.icone ? s.icone + ' ' : '') + s.nome));
        if (s.texto) sec.append(el('p', 'd', s.texto));
        var itens = [];
        (s.itens || []).forEach(function (r) {
          var d = el('details', 'card rec'), sm = el('summary'); sm.append(el('span', 'ic', r.icone || '📌'));
          var tx = el('span'); tx.append(el('b', null, r.titulo)); if (r.sub) tx.append(el('small', null, r.sub)); sm.append(tx); d.append(sm);
          var cp = el('div', 'corpo'), busca = [r.titulo, r.sub || ''];
          (r.blocos || []).forEach(function (b) {
            if (b.t) cp.append(el('h4', null, b.t));
            if (b.p) { cp.append(el('p', null, b.p)); busca.push(b.p); }
            if (b.versos) { var vs = el('div', 'versos'); b.versos.forEach(function (x) { vs.append(x ? el('div', null, x) : el('br')); busca.push(x); }); cp.append(vs); }
            if (b.lista) { var ul = el('ul'); b.lista.forEach(function (x) { ul.append(el('li', null, x)); busca.push(x); }); cp.append(ul); }
            if (b.passos) { var ol = el('ol'); b.passos.forEach(function (x) { ol.append(el('li', null, x)); busca.push(x); }); cp.append(ol); }
          });
          if (r.dica) cp.append(el('div', 'dica', '💡 ' + r.dica));
          d.append(cp); sec.append(d);
          itens.push({ d: d, t: semAcento(busca.join(' ')) });
        });
        blocos.push({ sec: sec, itens: itens }); out.push(sec);
      });
      if (g.fim) out.push(el('p', 'vazio', g.fim));
      inp.oninput = function () {
        var q = semAcento(inp.value.trim());
        blocos.forEach(function (b) { var n = 0; b.itens.forEach(function (x) { var ok = !q || x.t.indexOf(q) >= 0; x.d.hidden = !ok; if (ok) { n++; if (q) x.d.open = true; } }); b.sec.hidden = n === 0; });
      };
      P.replaceChildren.apply(P, [P.firstChild].concat(out));
      if (it.pdf) { var a = el('a', 'btn claro largo'); a.href = it.pdf; a.setAttribute('download', it.pdfNome || ''); a.append(svg(IC.baixar, 'width="18" height="18"'), el('span', null, 'Baixar em PDF para imprimir')); P.insertBefore(a, P.children[1] || null); }
    };
    if (cacheTexto[it.id]) return pinta(cacheTexto[it.id]);
    fetch(it.fonte).then(function (r) { return r.json(); }).then(function (g) { cacheTexto[it.id] = g; pinta(g); })
      .catch(function () { P.lastChild.textContent = 'Não foi possível carregar agora. Confira a internet e tente de novo.'; });
  }
  // ferramenta: it.modulo = 'ferramentas/x.js', que registra window.FERRAMENTAS[it.id] = function (container, ctx) {...}
  function carregaFerramenta(it, P) {
    var box = el('div', 'ferramenta'); P.lastChild.replaceWith(box);
    var roda = function () { try { window.FERRAMENTAS[it.id](box, { el: el, real: real, LS: LS }); } catch (e) { box.textContent = 'Não foi possível abrir a ferramenta.'; } };
    if (window.FERRAMENTAS && window.FERRAMENTAS[it.id]) return roda();
    var s = document.createElement('script'); s.src = it.modulo + '?v=' + (A.versao || '1'); s.onload = roda;
    s.onerror = function () { box.textContent = 'Não foi possível carregar agora. Confira a internet e tente de novo.'; };
    document.head.append(s);
  }

  /* ---------- suporte ---------- */
  /* ---------- suporte (modelo do Guias de Contas: assunto → resposta rápida → mensagem → status) ---------- */
  function temasSuporte() {
    var S = A.suporte || {};
    if (S.temas) return S.temas;
    return [
      { k: 'acesso', e: '🔓', t: 'Não consigo abrir um material', r: 'Em "Meus produtos", toque no material e depois em "Abrir". Se o app pedir e-mail, use o mesmo da compra.', ph: 'Qual material não abre e o que aparece na tela?' },
      { k: 'compra', e: '🧾', t: 'Comprei e não liberou', r: 'No Pix a liberação leva 1 ou 2 minutos. Toque abaixo para atualizar e confira se entrou com o mesmo e-mail da compra.', atualizar: true, ph: 'O que você comprou e quando? Diga o e-mail usado na compra.' },
      { k: 'pdf', e: '📄', t: 'Baixar ou imprimir', r: 'Nos materiais com PDF, o botão "Baixar em PDF" baixa o arquivo inteiro. No iPhone ele vai para o app Arquivos; no Android, para Downloads. Prefira o Wi-Fi.', ph: 'Qual material e o que acontece quando tenta baixar?' },
      { k: 'conteudo', e: S.emoji || '📖', t: S.duvida || 'Dúvida no conteúdo', r: 'Diga o nome da ' + (S.unidade || 'receita') + ' e em que etapa travou. Assim a gente responde certinho.', ph: S.exemplo || 'Conte qual parte e onde travou.' },
      { k: 'reembolso', e: '↩️', t: 'Quero reembolso', r: 'Você tem 7 dias de garantia. Mande o pedido que a gente devolve 100% do valor.', ph: 'Se quiser, conte o motivo. Ajuda a gente a melhorar.' },
      { k: 'outro', e: '💬', t: 'Outro assunto', ph: 'Conte o que precisa.' },
    ];
  }
  function telaSuporte() {
    var P = el('main', 'pagina'), S = A.suporte || {}, TEMAS = temasSuporte();
    var cab = el('div', 'tela-cab'); cab.append(el('h1', null, 'Como podemos ajudar?'), el('p', null, 'Escolha o assunto. A gente responde aqui mesmo, em até 1 dia útil.')); P.append(cab);

    var passo1 = el('div', 'temas');
    TEMAS.forEach(function (t) { var b = el('button', 'tema'); b.type = 'button'; b.append(el('span', 'e', t.e), el('b', null, t.t)); b.onclick = function () { escolher(t); }; passo1.append(b); });
    P.append(passo1);

    var passo2 = el('section', 'card form-sup'); passo2.hidden = true; P.append(passo2);
    function escolher(t) {
      passo2.replaceChildren();
      var v = el('button', 'voltar-tema', '‹ Outro assunto'); v.type = 'button'; v.onclick = function () { passo2.hidden = true; passo1.hidden = false; }; passo2.append(v);
      var ct = el('div', 'cab-tema'); ct.append(el('span', 'e', t.e), el('h3', null, t.t)); passo2.append(ct);
      if (t.r) {
        var rr = el('div', 'resposta-rapida'); rr.append(el('b', null, 'Resposta rápida'), document.createTextNode(t.r));
        if (t.atualizar) { var ba = el('button', 'btn claro peq', '↻ Atualizar meus produtos'); ba.type = 'button'; ba.onclick = function () { atualizar(true); }; rr.append(ba); }
        passo2.append(rr);
      }
      var fm = el('form');
      var em = null;
      if (!st.email) { fm.append(el('label', null, 'Seu e-mail')); em = el('input', 'campo'); em.type = 'email'; em.required = true; em.placeholder = 'O mesmo da compra'; fm.append(em); }
      fm.append(el('label', null, 'Sobre qual produto?'));
      var sp = el('select', 'campo'); meus().map(function (i) { return i.titulo; }).concat(['Outro / geral']).forEach(function (x) { sp.append(el('option', null, x)); }); fm.append(sp);
      fm.append(el('label', null, 'Conte pra gente'));
      var msg = el('textarea', 'campo'); msg.maxLength = 2000; msg.placeholder = t.ph || ''; fm.append(msg);
      var erro = el('div', 'erro-sup'); erro.hidden = true; fm.append(erro);
      var bt = el('button', 'btn largo', 'Enviar mensagem'); bt.type = 'submit'; fm.append(bt);
      fm.append(el('div', 'prazo', '🕐 Resposta em até 1 dia útil, aqui na aba Suporte' + (st.push ? ' e por notificação' : '')));
      fm.onsubmit = function (e) {
        e.preventDefault();
        var m = msg.value.trim(), mail = em ? em.value.trim() : st.email;
        if (m.length < 10) { erro.textContent = 'Conte com um pouco mais de detalhe para a gente te ajudar.'; erro.hidden = false; return; }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail || '')) { erro.textContent = 'Confira o e-mail.'; erro.hidden = false; return; }
        erro.hidden = true; bt.disabled = true; bt.textContent = 'Enviando…';
        post({ acao: 'suporte', email: mail, nome: st.nome, assunto: t.t + ' · ' + sp.value, mensagem: m })
          .then(function (r) { if (!r.ok) throw 0; msg.value = ''; passo2.hidden = true; passo1.hidden = false; toast('✅ Mensagem enviada! Respondemos em até 1 dia útil.'); chamados(); })
          .catch(function () { erro.textContent = 'Não deu para enviar. Confira a internet e tente de novo.'; erro.hidden = false; })
          .then(function () { bt.disabled = false; bt.textContent = 'Enviar mensagem'; });
      };
      passo2.append(fm);
      passo1.hidden = true; passo2.hidden = false; passo2.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    var s3 = el('section', 'sec'); s3.append(secTit('Minhas mensagens'));
    var lista = el('div', 'chamados'); lista.append(el('div', 'card vazio', st.email ? 'Você ainda não mandou nenhuma mensagem.' : 'Entre com o e-mail da compra para ver suas mensagens.')); s3.append(lista); P.append(s3);
    function quando(t) { try { return new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
    function chamados() {
      if (!st.email) return;
      post({ acao: 'chamados', email: st.email }).then(function (r) {
        if (!r.lista || !r.lista.length) return;
        s3.firstChild.replaceWith(secTit('Minhas mensagens', r.lista.length + (r.lista.length === 1 ? ' mensagem' : ' mensagens')));
        lista.replaceChildren();
        r.lista.forEach(function (c) {
          var k = el('div', 'card chamado'), l1 = el('div', 'l1');
          l1.append(el('b', null, String(c.assunto || 'Mensagem').split(' · ')[0]), el('span', null, '#' + c.id + ' · ' + quando(c.criado_em)), el('span', 'est' + (c.resposta ? ' ok' : ''), c.resposta ? 'Respondido' : 'Aguardando'));
          k.append(l1, el('div', 'msg', c.mensagem));
          if (c.resposta) { var rp = el('div', 'resp'); rp.append(el('small', null, 'Resposta do suporte'), document.createTextNode(c.resposta)); k.append(rp); }
          lista.append(k);
        });
      }).catch(function () {});
    }
    chamados();

    if (S.faq && S.faq.length) {
      var s4 = el('section', 'sec'); s4.append(secTit('Dúvidas frequentes'));
      var f = el('div', 'card faq'); S.faq.forEach(function (q) { var d = el('details'); d.append(el('summary', null, q.p), el('p', null, q.r)); f.append(d); });
      s4.append(f); P.append(s4);
    }
    if (S.email) { var pe = el('p', 'vazio'); pe.append('Prefere e-mail? Escreva para '); var b = el('b', null, S.email); b.style.userSelect = 'all'; pe.append(b); P.append(pe); }
    tela(P, 'suporte');
  }

  /* ---------- perfil ---------- */
  function telaPerfil() {
    var P = el('main', 'pagina');
    var c = el('section', 'card'), cab = el('div', 'linha-perfil'), av = el('div', 'avatar', (st.nome || st.email || '?').charAt(0).toUpperCase());
    av.style.cssText = 'width:52px;height:52px;font-size:22px';
    var t = el('div', 't'); t.append(el('b', null, st.nome || 'Minha conta'), el('small', null, st.email || 'Acesso pelo link da compra'));
    cab.append(av, t); c.append(cab);
    var nl = el('button', 'linha-perfil'); nl.type = 'button';
    var tn = el('div', 't'); tn.append(el('b', null, 'Notificações'), el('small', null, st.push ? 'Ligadas' + (DESC ? ' · ' + DESC + '% OFF liberado' : '') : 'Receba novidades' + (DESC ? ' e ganhe ' + DESC + '% OFF' : '')));
    var ch = el('span', 'chave' + (st.push ? ' on' : '')); nl.append(tn, ch);
    nl.onclick = function () { if (st.push) desligarPush(); else if (!PUSH_OK || (IOS && !STANDALONE)) folhaInstalar(); else folhaPush(); };
    c.append(nl);
    if (!STANDALONE) {
      var ins = el('button', 'linha-perfil'); ins.type = 'button'; var ti = el('div', 't'); ti.append(el('b', null, '📲 Instalar o app'), el('small', null, 'Fica na tela inicial do celular'));
      ins.append(ti); ins.onclick = function () { folhaInstalar(); }; c.append(ins);
    }
    var at = el('button', 'linha-perfil'); at.type = 'button'; var ta = el('div', 't'); ta.append(el('b', null, '↻ Atualizar acessos'), el('small', null, 'Comprou algo novo? Toque aqui'));
    at.append(ta); at.onclick = function () { atualizar(true); }; c.append(at);
    P.append(c);

    if (!st.email) {
      var s0 = el('section', 'sec'); s0.append(el('h2', 'tit', 'Entrar com o e-mail'));
      var f = el('form', 'card form'), em = el('input', 'campo'); em.type = 'email'; em.placeholder = 'E-mail usado na compra'; em.required = true;
      var b = el('button', 'btn largo', 'Entrar'); b.type = 'submit'; f.append(em, b);
      f.onsubmit = function (e) { e.preventDefault(); b.disabled = true; sincronizar(em.value.trim().toLowerCase()).then(function (r) { b.disabled = false; if (r.ok) { toast('Pronto!'); rota(); } else toast('Não achamos compra com esse e-mail.'); }).catch(function () { b.disabled = false; toast('Sem internet agora.'); }); };
      s0.append(f); P.append(s0);
    }
    if (st.pedidos.length) {
      var s = el('section', 'sec'); s.append(el('h2', 'tit', 'Minhas compras'));
      var L = el('div', 'card');
      st.pedidos.slice().reverse().forEach(function (p) {
        var l = el('div', 'linha-perfil'), tt = el('div', 't'); tt.append(el('b', null, p.produto), el('small', null, new Date(p.data).toLocaleDateString('pt-BR')));
        l.append(tt, el('b', null, real(p.valor / 100))); L.append(l);
      });
      s.append(L); P.append(s);
    }
    var sair = el('button', 'btn claro largo', 'Sair da conta'); sair.type = 'button';
    sair.onclick = function () { ['email', 'nome', 'acessos', 'pedidos', 'legado', 'sem-email'].forEach(LS.del); st.email = ''; st.nome = ''; st.acessos = []; st.pedidos = []; st.legado = []; rota(); };
    P.append(sair);
    var v = el('p', 'vazio', A.nome + ' · ' + (A.suporte && A.suporte.email || '')); v.style.fontSize = '12px'; P.append(v);
    tela(P, 'perfil');
  }

  /* ---------- login ---------- */
  function telaLogin(erro) {
    var R = $('#app'); R.className = 'tela-login';
    var L = el('section', 'login'), cx = el('form', 'caixa'); cx.noValidate = true;
    var lg = el('img', 'login-icone'); lg.src = A.logo; lg.alt = '';
    var tit = el('h1'); tit.append(A.tituloLogin1 || A.curto + ' '); if (A.tituloLogin2) tit.append(el('em', null, A.tituloLogin2));
    var tx = el('p'); tx.append('Digite o '); tx.append(el('b', null, 'mesmo e-mail que você usou na compra')); tx.append(' para abrir os seus conteúdos.');
    var em = el('input', 'campo'); em.type = 'email'; em.placeholder = 'seuemail@gmail.com'; em.required = true; em.autocomplete = 'email'; em.inputMode = 'email';
    var b = el('button', 'btn largo', 'Entrar'); b.type = 'submit';
    cx.append(lg, el('span', 'kicker', 'Área de acesso'), tit, tx, em, b);
    if (erro) cx.append(el('div', 'erro', erro));
    if (st.legado.length) {
      var se = el('button', 'link sem-email', 'Entrar sem e-mail'); se.type = 'button';
      se.onclick = function () { LS.set('sem-email', true); ev('login', null, { via: 'link' }); rota(); setTimeout(depoisDoLogin, 900); }; cx.append(se);
    }
    var aj = el('p', 'ajuda'); aj.append('Problemas para entrar? '); var l = el('a', 'link', 'Fale com o suporte'); l.href = '#suporte'; aj.append(l); cx.append(aj);
    cx.onsubmit = function (e) {
      e.preventDefault(); var v = em.value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return telaLogin('Digite um e-mail válido, igual ao da compra.');
      cx.classList.add('carregando'); b.textContent = 'Conferindo…';
      sincronizar(v).then(function (r) {
        if (r && r.ok) { rota(); setTimeout(depoisDoLogin, 900); }
        else if (st.legado.length) { st.email = v; salvar(); rota(); setTimeout(depoisDoLogin, 900); }
        else telaLogin('Não encontramos compra com o e-mail ' + v + '. Confira se digitou igual ao da compra (às vezes é outro e-mail ou tem um erro de digitação), ou fale com o suporte.');
      }).catch(function () {
        if (st.legado.length) { st.email = v; salvar(); rota(); } else telaLogin('Sem conexão agora. Confira a internet e tente de novo.');
      });
    };
    L.append(cx);
    if (!STANDALONE) {
      var bx = el('button', 'btn baixar-login', '📲 Baixar o app'); bx.type = 'button';
      bx.onclick = function () { ev('clicou_instalar', null, { de: 'login' }); folhaInstalar(); };
      L.append(bx);
      if (DESC) L.append(el('span', 'baixar-dica', 'Baixe o app e ganhe ' + DESC + '% OFF nos extras'));
    }
    R.replaceChildren(L);
  }

  /* ---------- folhas: instalar, notificações, desconto ---------- */
  function folha(conteudo, aoFechar) {
    var S = $('#sheet'), fd = el('div', 'fundo-sheet'), sh = el('div', 'sheet');
    sh.append(el('div', 'pegador')); conteudo.forEach(function (c) { sh.append(c); }); fd.append(sh);
    var fecha = function () { S.replaceChildren(); var s = $('.seta-ios'); if (s) s.remove(); if (aoFechar) aoFechar(); };
    fd.onclick = function (e) { if (e.target === fd) fecha(); };
    S.replaceChildren(fd); return fecha;
  }
  function bannerInstalar() {
    var c = el('section', 'card instalar'), ic = el('img', 'ic'); ic.src = A.logo; ic.alt = '';
    var d = el('div'); d.append(el('b', null, DESC ? 'Baixe o app e ganhe ' + DESC + '% OFF' : 'Baixe o app no celular'), el('span', null, DESC ? 'Desconto em todos os extras, liberado no app.' : 'Seus materiais a um toque, na tela inicial.'));
    var b = el('button', 'btn peq', 'Baixar'); b.type = 'button'; b.onclick = function () { ev('clicou_instalar', null, { de: 'banner' }); folhaInstalar(); };
    c.append(ic, d, b); return c;
  }
  function bannerPush() {
    var c = el('button', 'desconto'); c.type = 'button'; c.append(el('div', 'pct', DESC + '%'));
    var t = el('div'); t.append(el('b', null, 'Ative as notificações e ganhe ' + DESC + '% OFF'), el('span', null, 'Vale para todos os materiais extras do app.'));
    c.append(t); c.onclick = function () { folhaPush(); }; return c;
  }
  function folhaInstalar() {
    ev('banner_instalar');
    var ic = el('img', 'icone-app'); ic.src = A.logo; ic.alt = '';
    var itens = [ic, el('h2', null, 'Instale o app ' + A.curto)];
    if (DESC) { itens.push(el('div', 'grande-off', DESC + '% OFF')); itens.push(el('p', null, 'Instale, abra pelo ícone e ative as notificações: o desconto vale para todos os materiais extras.')); }
    else itens.push(el('p', null, 'Seus materiais ficam na tela inicial do celular, como um aplicativo.'));
    var fecha;
    if (pedidoInstalar) {
      var b = el('button', 'btn largo', '📲 Baixar o app'); b.type = 'button';
      b.onclick = function () { ev('clicou_instalar', null, { de: 'android' }); pedidoInstalar.prompt(); pedidoInstalar.userChoice.then(function (r) { if (r.outcome === 'accepted') { ev('instalou', null, { via: 'android' }); toast('App instalado! Abra pelo ícone 🎉'); } fecha(); }); };
      itens.push(b);
    } else if (IOS) {
      var ol = el('ol', 'passos');
      var l1 = el('li'); l1.append(el('span', null, 'Toque em '), svg(IC.compartilhar), el('b', null, ' Compartilhar'), el('span', null, ' na barra do Safari'));
      var l2 = el('li'); l2.append(el('span', null, 'Escolha '), svg(IC.mais), el('b', null, ' Adicionar à Tela de Início'));
      var l3 = el('li'); l3.append(el('span', null, 'Toque em '), el('b', null, 'Adicionar'), el('span', null, ' e abra pelo ícone'));
      ol.append(l1, l2, l3); itens.push(ol);
      if (!/safari/i.test(navigator.userAgent) || /crios|fxios|instagram|fban|fbav/i.test(navigator.userAgent)) itens.push(el('p', null, '⚠️ Abra este link no Safari para instalar (no Instagram ou Facebook não aparece a opção).'));
      var ok = el('button', 'btn largo', 'Entendi'); ok.type = 'button'; ok.onclick = function () { ev('clicou_instalar', null, { de: 'ios' }); fecha(); }; itens.push(ok);
      setTimeout(function () { if ($('.fundo-sheet')) document.body.append(el('div', 'seta-ios', '⬇️')); }, 400);
    } else {
      itens.push(el('p', null, 'No celular Android, abra este link no Chrome e toque em ⋮ → "Instalar app" (ou "Adicionar à tela inicial").'));
      var ok2 = el('button', 'btn largo', 'Entendi'); ok2.type = 'button'; ok2.onclick = function () { ev('clicou_instalar', null, { de: 'manual' }); fecha(); }; itens.push(ok2);
    }
    var depois = el('button', 'link', 'Agora não'); depois.type = 'button'; depois.style.alignSelf = 'center';
    depois.onclick = function () { LS.set('instalar-adiado', Date.now()); fecha(); }; itens.push(depois);
    fecha = folha(itens);
  }
  function folhaPush(itemId) {
    ev('push_popup', itemId || null);
    var ic = el('div', 'grande-off', DESC ? DESC + '% OFF' : '🔔');
    var itens = [ic, el('h2', null, DESC ? 'Ative as notificações e ganhe ' + DESC + '% de desconto' : 'Ative as notificações'),
      el('p', null, (A.textoPush || 'Avisamos quando chegar receita nova e quando tiver promoção.') + ' ' + (DESC ? 'O desconto é liberado na hora e vale para todos os extras.' : ''))];
    var b = el('button', 'btn verde largo', DESC ? '🔔 Ativar e ganhar ' + DESC + '%' : '🔔 Ativar notificações'); b.type = 'button';
    var fecha;
    b.onclick = function () {
      b.disabled = true; b.textContent = 'Ativando…';
      ligarPush().then(function () { fecha(); toast(DESC ? '🎉 ' + DESC + '% OFF liberado em todos os extras!' : 'Notificações ligadas!'); rota(); })
        .catch(function (e) { b.disabled = false; b.textContent = 'Tentar de novo'; if (e === 'negou') { ev('push_negou'); toast('As notificações foram bloqueadas. Libere nos ajustes do celular.'); fecha(); } else toast('Não deu agora. Tente de novo.'); });
    };
    var depois = el('button', 'link', 'Agora não'); depois.type = 'button'; depois.style.alignSelf = 'center';
    depois.onclick = function () { LS.set('push-adiado', Date.now()); fecha(); };
    itens.push(b, depois);
    fecha = folha(itens);
  }
  function folhaDescontoItem(it) {
    if ($('.fundo-sheet') || !acha(it.id) || tem(it)) return;
    if (!location.hash.match(new RegExp('item-' + it.id + '$'))) return;
    var podePush = STANDALONE || (!IOS && PUSH_OK);
    var itens = [el('div', 'grande-off', '-' + DESC + '%'), el('h2', null, it.titulo + ' por ' + real(comDesc(it.preco, it))),
      el('p', null, podePush ? 'Ative as notificações do app e o desconto entra na hora.' : 'Baixe o app no celular e ative as notificações para pagar ' + DESC + '% menos.')];
    var b = el('button', 'btn verde largo', podePush ? '🔔 Ativar e liberar desconto' : '📲 Baixar o app'); b.type = 'button';
    var fecha; b.onclick = function () { fecha(); if (podePush) folhaPush(it.id); else folhaInstalar(); };
    var n = el('button', 'link', 'Ver sem desconto'); n.type = 'button'; n.style.alignSelf = 'center'; n.onclick = function () { fecha(); };
    itens.push(b, n); fecha = folha(itens);
  }

  /* ---------- push ---------- */
  var chaveB64 = function (b) { var p = '='.repeat((4 - b.length % 4) % 4), s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, function (c) { return c.charCodeAt(0); }); };
  function ligarPush() {
    if (!PUSH_OK) return Promise.reject('sem');
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw 'negou';
      return Promise.all([navigator.serviceWorker.ready, post({ acao: 'chave' })]);
    }).then(function (r) {
      return r[0].pushManager.getSubscription().then(function (s) { return s || r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveB64(r[1].publica) }); });
    }).then(function (sub) {
      return post({ acao: 'inscrever', sub: sub.toJSON() });
    }).then(function (r) { if (!r.ok) throw 'falha'; st.push = true; salvar(); });
  }
  function desligarPush() {
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (s) { if (s) { post({ acao: 'cancelar', endpoint: s.endpoint }); return s.unsubscribe(); } })
      .finally(function () { st.push = false; salvar(); toast('Notificações desligadas.'); rota(); });
  }

  /* ---------- depois do login / ao abrir ---------- */
  function depoisDoLogin() {
    if (logado() && !promoT.length) promoAgendar();
    if ($('.fundo-sheet') || !logado()) return;
    var dia = 864e5;
    if (!STANDALONE) {
      if (Date.now() - LS.get('instalar-adiado', 0) > 2 * dia && !SS.get('ofereceu-instalar')) { SS.set('ofereceu-instalar'); folhaInstalar(); }
    } else if (PUSH_OK && !st.push && Notification.permission !== 'denied' && Date.now() - LS.get('push-adiado', 0) > dia && !SS.get('ofereceu-push')) {
      SS.set('ofereceu-push'); folhaPush();
    }
  }

  /* ---------- aviso flutuante de desconto (A.promo) ----------
     A.promo = { itens: ['id1', 'id2'], tempos: [15, 90, 300] }: aos 15 s, 1,5 min e 5 min no app aparece um cartãozinho no canto
     inferior direito com um item que a pessoa ainda não tem, já com o preço do app (checkoutDesc). Não trava a tela e some sozinho.
     Saiu do app e voltou = o relógio zera. Quem tem as notificações ligadas recebe o 1º também como notificação do celular. */
  var PROMO = A.promo || null, promoT = [];
  function promoFila() {
    var ids = (PROMO.itens || []).concat(aVenda().map(function (i) { return i.id; })), vistos = {};
    return ids.map(acha).filter(function (it) { if (!it || vistos[it.id] || tem(it) || !it.checkout || !it.checkoutDesc) return false; vistos[it.id] = 1; return true; });
  }
  function promoParar() { promoT.forEach(clearTimeout); promoT = []; var c = $('.promo-flut'); if (c) c.remove(); }
  function promoAgendar() {
    promoParar();
    if (!PROMO || !logado()) return;
    (PROMO.tempos || [15, 90, 300]).forEach(function (seg, i) { promoT.push(setTimeout(function () { promoMostra(i); }, seg * 1000)); });
  }
  function promoMostra(i) {
    if (!logado() || document.visibilityState !== 'visible') return;
    var fila = promoFila(); if (!fila.length) return;
    if ($('.fundo-sheet')) { promoT.push(setTimeout(function () { promoMostra(i); }, 6000)); return; } // folha aberta: espera fechar
    var it = fila[i % fila.length], de = it.preco, por = comDesc(it.preco, it), link = linkCompra(it, true, 'promo' + (i + 1));
    var velho = $('.promo-flut'); if (velho) velho.remove();
    var c = el('div', 'promo-flut'), a = el('a', 'pf-corpo'); a.href = link; a.target = '_blank'; a.rel = 'noopener';
    if (it.capa) { var im = el('img'); im.src = it.capa; im.alt = ''; a.append(im); }
    var tx = el('div', 'pf-tx'), pr = el('span', 'pf-preco');
    pr.append(el('s', null, real(de)), el('b', null, real(por)));
    tx.append(el('small', null, '🎁 Desconto pra você'), el('b', 'pf-tit', it.titulo), pr, el('span', 'pf-btn', 'Aproveitar →'));
    a.append(tx);
    a.onclick = function () { ev('promo_clicou', it.id, { n: i + 1, preco: por }); LS.set('comprando', Date.now()); c.remove(); };
    var x = el('button', 'pf-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.onclick = function () { ev('promo_fechou', it.id, { n: i + 1 }); c.remove(); };
    c.append(a, x); document.body.append(c);
    ev('promo_viu', it.id, { n: i + 1, preco: por });
    setTimeout(function () { if (c.isConnected) { c.classList.add('sai'); setTimeout(function () { c.remove(); }, 400); } }, 15000);
    if (i === 0 && st.push && PUSH_OK && Notification.permission === 'granted') {
      navigator.serviceWorker.ready.then(function (reg) {
        return reg.showNotification('🎁 ' + it.titulo + ' com desconto', { body: 'De ' + real(de) + ' por ' + real(por) + ' só aqui no app. Toque para aproveitar.',
          icon: 'assets/icon-192.png', badge: 'assets/icon-192.png', tag: 'promo-' + A.id, data: { url: link } });
      }).catch(function () {});
    }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') promoAgendar(); else promoParar(); });

  /* ---------- rotas ---------- */
  function rota() {
    var h = decodeURIComponent(location.hash.slice(1));
    if (h === 'suporte' && !logado()) return telaSuporte();
    if (!logado()) return telaLogin();
    var m;
    if ((m = h.match(/^ler-([a-z0-9-]+)-(\d+)$/))) return telaLer(m[1], +m[2]);
    if ((m = h.match(/^item-([a-z0-9-]+)$/))) { var pi = acha(m[1]); if (pi && pi.pacote && tem(pi)) { location.hash = 'meus'; return; } return telaItem(m[1]); }
    if (h === 'meus') return telaMeus();
    if (h === 'suporte') return telaSuporte();
    if (h === 'perfil') return telaPerfil();
    telaInicio();
  }
  window.addEventListener('hashchange', rota);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pedidoInstalar = e; });
  window.addEventListener('appinstalled', function () { pedidoInstalar = null; ev('instalou', null, { via: 'appinstalled' }); });

  // abriu: 1 por sessão; a 1ª abertura pelo ícone conta como instalação (iPhone não avisa quando instala)
  if (!SS.get('abriu')) { SS.set('abriu'); ev('abriu', null, { tela: location.hash.slice(1) || 'inicio' }); }
  if (STANDALONE && !LS.get('marcou-instalado')) { LS.set('marcou-instalado', 1); ev('instalou', null, { via: 'primeira-abertura' }); }
  // a permissão pode ter sido desligada nos ajustes do celular
  if (st.push && PUSH_OK && Notification.permission !== 'granted') { st.push = false; salvar(); }

  rota();
  if (st.email) {
    var voltouDaCompra = Date.now() - LS.get('comprando', 0) < 6 * 3600e3;
    atualizar(false).then(function () { if (voltouDaCompra) LS.del('comprando'); });
  }
  if (logado()) setTimeout(depoisDoLogin, 1500);
  promoAgendar();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && st.email && LS.get('comprando', 0)) atualizar(false); });
})();
