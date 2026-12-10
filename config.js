// scripts: dados.js, extras.js
// Área de membros do +100 Receitas de Refrigerante Natural de Kombucha (modelo apps/membros-base). Montar:
//   node apps/membros-base/montar.cjs apps/acesso-refrikombucha
// Wiapy: front 6b0df5ec2dd5c3d2179baa3c (R$ 17,90), entregável -> este domínio ?l=basico. O Plano Completo (R$ 27,90) é oferta do MESMO
// produto: quem libera o 'completo' é a regra acesso_por_valor do tracker.app_config (checkout.amount >= 2790). Links antigos ?l=completo seguem valendo.
// Bumps entregam aqui: ?l=alcool, ?l=licor, ?l=xarope, ?l=vinagre. Checkouts avulsos do app (10/12): R$ 14,90 e oferta "App 20% OFF" R$ 11,90.
// O app antigo (index escrito à mão) ficou em classico.html; quem entrou por ele tem os acessos em localStorage "rk-acessos".
(function () {
  var D = window.DADOS, G = D.guia, X = window.EXTRAS || [];
  var x = function (id) { return X.filter(function (e) { return e.id === id; })[0] || {}; };
  var bonus = D.bonus.map(function (b) {
    return { id: b.id, tipo: 'livro', grupo: 'bonus', titulo: b.titulo, desc: b.desc, capa: 'assets/capas/' + b.id + '.webp',
      dir: b.dir, paginas: b.paginas, secoes: [{ nome: 'Capa', p: 1 }].concat(b.itens || []), pdf: b.pdf, pdfNome: b.pdfNome, libera: ['completo'] };
  });
  // extras (bumps do front) em texto: extras/<id>.json
  var extra = function (id, vem, checkout, checkoutDesc) {
    var e = x(id);
    return { id: id, tipo: 'receitas', grupo: 'extra', titulo: e.titulo, desc: e.desc, capa: 'assets/capas/' + id + '.webp', fonte: 'extras/' + id + '.json',
      libera: [id], preco: 14.90, precoDesc: 11.90, vem: vem, checkout: checkout, checkoutDesc: checkoutDesc };
  };
  window.APP = {
    id: 'refri', host: 'acesso-refrikombucha.vercel.app', legadoChave: 'rk-acessos',
    nome: '+100 Receitas de Refrigerante Natural de Kombucha', curto: 'Refri de Kombucha', sub: '+100 receitas de refri natural',
    logo: 'assets/icon-192.png', icone180: 'assets/icon-180.png', capaLogin: 'assets/capa.webp',
    tituloLogin1: '+100 Receitas de ', tituloLogin2: 'Refri de Kombucha',
    boasVindas: 'Tudo o que você comprou fica aqui. Escolha o sabor, separe a garrafa PET e bora fazer o refri da casa!',
    numero: 100, numeroRotulo: 'receitas de refri',
    tituloLoja: 'Libere mais receitas',
    textoPush: 'Avisamos quando chegar receita nova e quando tiver promoção.',
    indice: { titulo: 'Índice das receitas', unidade: 'receitas', busca: 'Procure: limão, uva, Fanta, gengibre…' },
    desconto: 20,
    promo: { itens: ['xarope', 'licor', 'alcool', 'vinagre', 'vinhocaseiro', 'cervejacaseira', 'chipsnaturais'], tempos: [15, 90, 300] }, // aviso flutuante de desconto (10/12)
    cores: { pri: '#F26A1B', pri2: '#C4520F', acc: '#E0662A', bg: '#F7F5F2', card: '#FFFFFF', tx: '#24282B', tx2: '#6B6F73' },
    fontesUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap',
    fontes: { titulo: '"Montserrat", system-ui, sans-serif', texto: '"Montserrat", system-ui, sans-serif' },
    suporte: {
      email: D.suporte || 'suportedigitalht@gmail.com', emoji: '🥤', duvida: 'Dúvida numa receita', unidade: 'receita',
      exemplo: 'Ex.: Refri de Uva, dia 2: a garrafa não ficou dura.',
      faq: [
        { p: 'Comprei mais de uma coisa. Como libero tudo?', r: 'Entre com o mesmo e-mail da compra. Tudo o que você comprou nesse e-mail aparece em "Meus produtos". Se acabou de comprar, toque em "Atualizar acessos" no Perfil.' },
        { p: 'Preciso de máquina de gás?', r: 'Não. O gás nasce sozinho na garrafa PET fechada, em 2 ou 3 dias, na segunda fermentação. Quando a garrafa fica dura ao apertar, é hora de gelar.' },
        { p: 'Não tenho kombucha. Por onde começo?', r: 'Comece pela "A base de kombucha" no guia. Quem tem o Plano Completo tem também o bônus "Base do Zero", que ensina a fazer o SCOBY a partir de 1 garrafinha de mercado.' },
        { p: 'Posso imprimir as receitas?', r: 'Pode. No guia tem o botão "Baixar em PDF para imprimir", com todas as receitas.' },
        { p: 'Como instalo o app no celular?', r: 'No iPhone: abra no Safari, toque em Compartilhar e "Adicionar à Tela de Início". No Android: no Chrome, toque em "Baixar app" ou em ⋮ e "Instalar app".' },
        { p: 'Como ganho o desconto de 20%?', r: 'Instale o app, abra pelo ícone e ative as notificações. O desconto aparece na hora nos materiais extras.' },
        { p: 'Como funciona a garantia?', r: 'Você tem 7 dias a partir da compra. Se não gostar, mande uma mensagem com o assunto "Quero reembolso" que a gente devolve 100% do valor.' },
      ],
    },
    itens: [
      { id: 'guia', tipo: 'livro', grupo: 'principal', titulo: G.titulo, desc: '1 receita por página: ingredientes, dias de fermentação e quando gelar.',
        capa: 'assets/capas/guia.webp', banner: 'assets/capas/banner.webp', botao: '🥤 Abrir as receitas',
        dir: G.dir, paginas: G.paginas, secoes: G.secoes,
        receitas: G.receitas.map(function (r) { return { n: r.n, nome: r.nome, cat: [r.parece ? 'tipo ' + r.parece : r.sabor, r.dias].filter(Boolean).join(' · '), p: r.p }; }),
        pdf: G.pdf, pdfNome: G.pdfNome, libera: ['basico', 'completo', 'base'] },
    ].concat(bonus, [
      extra('xarope', ['50 xaropes de fruta para guardar na geladeira', 'Uma colher na água com gás e o refri sai na hora', 'Sem esperar fermentar'],
        'https://pay.wiapy.com/sbOKseL1xuV', 'https://pay.wiapy.com/vMCzoFWRu4'),
      extra('licor', ['30 licores de fruta, chocolate e doce de leite', 'Versões com e sem álcool', 'Ótimos para dar de presente'],
        'https://pay.wiapy.com/UFm5vmrL7Tq', 'https://pay.wiapy.com/ZWtgA0V4tC'),
      extra('alcool', ['36 receitas de cerveja, hidromel e vinho de fruta', 'No garrafão de 5 litros, com utensílios de casa', 'Passo a passo do garrafão ao copo'],
        'https://pay.wiapy.com/V3IKSj949Re', 'https://pay.wiapy.com/VZzD1A1Bjy'),
      extra('vinagre', ['A kombucha que passou do ponto vira vinagre', 'Vinagres saborizados para salada e tempero', 'Nada se perde'],
        'https://pay.wiapy.com/JX4ag7Q9SyM', 'https://pay.wiapy.com/iuU_tAY19v'),
      { id: 'vinhocaseiro', tipo: 'externo', grupo: 'loja', titulo: '+100 Receitas de Vinho Caseiro', desc: 'Vinho de fruta no garrafão de 5 litros com balão de festa, 1 receita por página, com bônus.',
        capa: 'assets/loja/vinhocaseiro.webp', url: 'https://acesso-vinhocaseiro.vercel.app/', libera: ['acesso-vinhocaseiro.vercel.app:completo', 'acesso-vinhocaseiro.vercel.app:basico'], preco: 17.90,
        vem: ['100 receitas de vinho de fruta, 1 por página', 'Fermentação no garrafão, como o refri', 'Bônus: tabela do açúcar, "deu errado, e agora?", calendário e rótulos'],
        checkout: 'https://pay.wiapy.com/d4s4X7oCxwu', checkoutDesc: 'https://pay.wiapy.com/oH7oU5EbCf' },
      { id: 'cervejacaseira', tipo: 'externo', grupo: 'loja', titulo: '+50 Receitas de Cerveja Feita em Casa', desc: 'O guia ilustrado completo de cerveja caseira, página por página, com bônus.',
        capa: 'assets/loja/cervejacaseira.webp', url: 'https://acesso-cervejacaseira.vercel.app/', libera: ['acesso-cervejacaseira.vercel.app:*'], preco: 17.90,
        vem: ['50 receitas ilustradas, 1 por página', 'Do galão à garrafa com gás', 'Bônus: calculadora do gás e "deu errado, e agora?"'],
        checkout: 'https://pay.wiapy.com/ZJNdH0kGwou', checkoutDesc: 'https://pay.wiapy.com/Z3pVC0KmCB' },
      { id: 'chipsnaturais', tipo: 'externo', grupo: 'loja', titulo: '+100 Fichas Visuais de Chips Naturais', desc: 'Chips de fruta, legume e raiz, sem óleo, para acompanhar o refri.',
        capa: 'assets/loja/chipsnaturais.webp', url: 'https://acesso-chipsnaturais.vercel.app/', libera: ['acesso-chipsnaturais.vercel.app:*'], preco: 17.90,
        vem: ['100 fichas, 1 chips por página', 'Forno, air fryer e desidratador', 'Petisco perfeito para a hora do refri'],
        checkout: 'https://pay.wiapy.com/R09JmmN45I9', checkoutDesc: 'https://pay.wiapy.com/-43FTGM8CMP' },
    ]),
  };
})();
