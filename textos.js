/* Textos do histórico, da situação da mesa e das regras */
(function () {
'use strict';
const { PAPEIS, ACOES, CORDOES } = Motor;
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oa = p => PAPEIS[p].artigo + ' ' + PAPEIS[p].nome;
const pa = p => p === 'semrei' ? 'não ter ' + oa('rei') : oa(p);
/* {rei} vira o nome da carta; {o:rei} vem com artigo; {O:rei} com artigo maiúsculo */
const troca = t => t.replace(/\{(?:([oO]):)?(\w+)\}/g, (m, a, p) => !PAPEIS[p] ? m : a === 'o' ? oa(p) : a === 'O' ? oa(p).replace(/^./, c => c.toUpperCase()) : PAPEIS[p].nome);
const moedas = q => q + (q === 1 ? ' moeda' : ' moedas');
function hist(h, jog, puro) {
  const N = id => { const j = jog.find(x => x.id === id), n = j ? j.nome : '?'; return puro ? n : '<b>' + esc(n) + '</b>'; };
  switch (h.t) {
    case 'inicio': return h.pq === 'venc' ? `${N(h.j)} venceu a última e abre a partida.` : `Sorteio: ${N(h.j)} abre a partida.`;
    case 'acao': return `${N(h.j)} ` + (h.p === 'semrei' ? 'quer raspar o cofre e diz ' + pa('semrei') : h.p ? `declara ${pa(h.p)}: ${ACOES[h.ac].nome}` : h.ac === 'golpe' ? 'paga 7 e dá um golpe' : `joga ${ACOES[h.ac].nome}`) + (h.a ? ` em ${N(h.a)}` : '') + '.';
    case 'bloqueio': return `${N(h.j)} bloqueia com ${pa(h.p)}.`;
    case 'bloqueado': return `Bloqueio de ${N(h.j)} valeu.`;
    case 'duvida': return `${N(h.j)} duvida de ${N(h.a)}.`;
    case 'provou': return h.p === 'semrei' ? `${N(h.j)} provou ${pa('semrei')} e trocou as cartas mostradas.` : `${N(h.j)} mostrou ${pa(h.p)} e trocou a carta.`;
    case 'blefe': return h.p === 'semrei' ? `${N(h.j)} tinha ${oa('rei')}. Era blefe.` : `${N(h.j)} não tinha ${pa(h.p)}. Era blefe.`;
    case 'perdeu': return `${N(h.j)} perdeu ${pa(h.p)}.`;
    case 'eliminado': return `${N(h.j)} está fora da partida.`;
    case 'moedas': return `${N(h.j)} recebe ${moedas(h.q)}.`;
    case 'tomou': return `${N(h.j)} toma ${moedas(h.q)} de ${N(h.a)}.`;
    case 'trocou': return `${N(h.j)} devolveu ${h.q} ${h.q === 1 ? 'carta' : 'cartas'} ao monte.`;
    case 'espiou': return `${N(h.j)} espiou uma carta de ${N(h.a)}` + (h.tr ? ' e mandou trocar.' : ' e deixou ficar.');
    case 'virou': return h.j === h.a ? `${N(h.j)} passou para o ${CORDOES[h.c]}.` : `${N(h.j)} pôs ${N(h.a)} no ${CORDOES[h.c]}.`;
    case 'venceu': return `${N(h.j)} venceu a partida!`;
  }
  return '';
}
/* Escreve os nomes nas figuras ao abrir o jogo: título grande, nome menor embaixo */
const COR = { rei: '#a98bd6', lampiao: '#ee6a3b', vaqueiro: '#f4b72b', poeta: '#69b35c', rendeira: '#f08fab', mascarado: '#56b0d6' };
const prontas = {};
const Cartas = {
  url: p => prontas[p] || 'carta-' + (PAPEIS[p] ? p : 'verso') + '.webp?v=9',
  async prepara() {
    try { await Promise.race([document.fonts.load('60px Rakkas', 'AÇÃO'), new Promise(r => setTimeout(r, 3000))]); } catch (e) { }
    await Promise.all(Object.keys(PAPEIS).map(async p => {
      try {
        const im = new Image(); im.src = 'carta-' + p + '.webp?v=9'; await im.decode();
        const k = document.createElement('canvas'), x = k.getContext('2d'), W = k.width = im.naturalWidth, H = k.height = im.naturalHeight, u = W / 300;
        x.drawImage(im, 0, 0, W, H); x.textAlign = 'center';
        const linha = (t, y, tam, cor) => { x.fillStyle = cor; x.font = tam * u + 'px Rakkas, Georgia, serif'; const l = x.measureText(t).width; if (l > 246 * u) x.font = tam * u * 246 * u / l + 'px Rakkas, Georgia, serif'; x.fillText(t, 150 * u, y * u); };
        const g = PAPEIS[p].titulo.toUpperCase(), q = PAPEIS[p].menor.toUpperCase();
        if (q) { linha(g, 382, 42, COR[p]); linha(q, 403, 20, '#fff4dc'); } else linha(g, 395, 52, COR[p]);
        const b = await new Promise(r => k.toBlob(r, 'image/webp', .9)); if (b) prontas[p] = URL.createObjectURL(b);
      } catch (e) { }
    }));
  }
};
window.Cartas = Cartas;
const PODERES = {
  rei: { j: '<b>Imposto:</b> pega 3 moedas do tesouro. É a jogada que mais rende.', b: 'A Ajuda de qualquer jogador.', d: 'Você diz ter {o:rei} e pega 3 moedas. Se ninguém duvidar, elas são suas, com ou sem a carta.' },
  vaqueiro: { j: '<b>Emboscada:</b> paga 3 moedas e o alvo perde um aliado. Sai bem mais barato que o Golpe, que custa 7.', b: 'Nada.', d: 'O alvo pode duvidar de você ou dizer que tem {o:rendeira}. Se o bloqueio valer, as 3 moedas não voltam.' },
  lampiao: { j: '<b>Roubo:</b> toma 2 moedas de um adversário. Se ele só tiver 1, toma 1.', b: 'O Roubo feito contra você.', d: 'Serve para atrasar quem está chegando às 7 moedas do Golpe.' },
  poeta: { j: '<b>Troca:</b> compra 2 cartas do monte, escolhe com quais fica e devolve 2.', b: 'O Roubo feito contra você.', d: 'Com dois aliados, você olha 4 cartas e fica com as 2 melhores. A mesa não sabe o que mudou.' },
  rendeira: { j: 'Não tem jogada própria. É uma carta só de defesa.', b: 'A Emboscada feita contra você.', d: 'Se alguém pagar 3 moedas por uma Emboscada contra você, declare {o:rendeira}. O Golpe não pode ser bloqueado.' },
  mascarado: { so: true, j: '<b>Troca simples:</b> compra 1 carta e devolve 1. <b>Ou Espiar:</b> o alvo escolhe uma carta para mostrar só a você, e você decide se ele fica com ela ou troca.', b: 'O Roubo feito contra você.', d: 'Entra no lugar d{o:poeta}. A cada vez, faz só uma das duas jogadas. Espiar não pode ser bloqueado, só duvidado.' }
};
const explica = p => troca(`<p>${PODERES[p].j}</p><p><b>Bloqueia:</b> ${PODERES[p].b}</p><p class="ex">${PODERES[p].d}</p>`);
/* regra completa de cada carta, aberta pelo botão (i) */
const DET = {
  rei: ['Ninguém bloqueia o Imposto, mas podem duvidar dele.', 'Qualquer jogador pode declarar {o:rei} para bloquear uma Ajuda, não só quem está ao lado.', '@A Ajuda de alguém do seu cordão você não pode bloquear.', '@Quem tem {o:rei} não pode raspar o cofre. Se tentar e alguém duvidar, perde {o:rei}.'],
  vaqueiro: ['As 3 moedas são pagas na hora de declarar.', 'Se duvidarem e você não tiver {o:vaqueiro}, as 3 moedas voltam e você perde um aliado.', 'Se o alvo duvidar e você provar que tem {o:vaqueiro}, ele perde um aliado pela dúvida. Se ainda restar outro, pode bloquear com {o:rendeira} ou perde esse também.', 'O alvo escolhe qual aliado perde.', '@Não vale contra alguém do seu cordão.'],
  lampiao: ['Só o alvo pode bloquear, declarando {lampiao}, {poeta} ou {mascarado}, conforme as cartas em jogo.', 'Se o alvo duvidar e você provar que tem a carta, ele perde um aliado e entrega as 2 moedas, sem poder bloquear.', 'Não dá para escolher um alvo sem moedas.', '{O:lampiao} também defende: quando tentam o Roubo contra você, declare que tem um.', '@Não vale contra alguém do seu cordão.'],
  poeta: ['Ninguém bloqueia a Troca, mas podem duvidar dela.', 'Você pode ficar com as cartas que já tinha, sem trocar nada.', 'Com um aliado só, você olha 3 cartas e fica com 1.', 'As cartas devolvidas voltam ao monte, que é embaralhado.'],
  rendeira: ['Só vale quando o alvo da Emboscada é você.', 'Se o bloqueio passar, quem jogou a Emboscada perde as 3 moedas.', 'Qualquer jogador pode duvidar desse bloqueio.', 'Se for blefe e duvidarem, você perde um aliado pela mentira e outro pela Emboscada. Com dois aliados, isso tira você da partida.'],
  mascarado: ['Troca simples e Espiar não podem ser bloqueados, só duvidados.', 'Em Espiar, só você vê a carta. A mesa fica sabendo apenas se ela foi trocada.', 'Se mandar trocar, a carta volta ao monte e o alvo compra outra.', '@Espiar não vale contra alguém do seu cordão.']
};
function ficha(p, op) {
  const l = DET[p].filter(t => t[0] !== '@' || op.reforma).map(t => troca(t.replace('@', '')));
  return `<div class="verc"><img src="${Cartas.url(p)}" alt=""><div>${explica(p)}</div></div>
  <div class="regras"><section><h3>Detalhes da regra</h3><ul>${l.map(t => `<li>${t}</li>`).join('')}</ul></section>
  <section><h3>Se alguém duvidar</h3><ul><li><b>Você tem a carta:</b> mostra, devolve ao monte e compra outra. Quem duvidou perde um aliado e a sua jogada segue.</li><li><b>Era blefe:</b> você perde um aliado e a sua jogada ou bloqueio não vale.</li></ul></section></div>`;
}
const SO = ' <span class="so">Só no Completo</span>';
const regras = () => troca(`
<section><h3>Objetivo</h3><p>Cada jogador tem dois aliados secretos. Quem perde os dois sai da mesa. Vence quem sobrar com pelo menos um aliado oculto.</p></section>
<section><h3>Básico ou Completo</h3><table><tr><th></th><th>Básico</th><th>Completo</th></tr>
<tr><td>Jogadores</td><td>2 a 6</td><td>2 a 10</td></tr>
<tr><td>Aliados</td><td>{rei}, {lampiao}, {vaqueiro}, {poeta} e {rendeira}</td><td>{O:mascarado} entra no lugar d{o:poeta}</td></tr>
<tr><td>Cordões (religião), cofre e troca de lado</td><td>Com 4 ou mais</td><td>Com 4 ou mais</td></tr></table>
<p class="nota">No Completo, o anfitrião pode desligar {o:mascarado} antes de começar. Com menos de 4 na mesa, contando os bots, não há religião nem cofre, e todos se atacam.</p></section>
<section><h3>Preparação</h3><ul>
<li>Cada jogador recebe 2 cartas e 2 moedas. Com apenas 2 jogadores, quem começa recebe 1 moeda.</li>
<li>O baralho tem 5 cartas de cada aliado, 25 no total.</li>
<li>Aliado perdido fica virado para cima na mesa e não volta ao baralho. Carta trocada ou mostrada para provar volta ao baralho, que é embaralhado.</li>
<li>A primeira partida começa com um jogador sorteado. Nas seguintes, começa quem venceu a anterior. Se o vencedor não estiver mais na sala, há novo sorteio. A vez segue o sentido horário.</li></ul></section>
<section><h3>Na sua vez, escolha uma jogada</h3><p>Você pode declarar qualquer aliado, mesmo sem ter a carta.</p>
<table><tr><th>Jogada</th><th>Efeito</th><th>Quem bloqueia</th></tr>
<tr><td>Renda</td><td>Pega 1 moeda</td><td>Ninguém</td></tr>
<tr><td>Ajuda</td><td>Pega 2 moedas</td><td>{rei}</td></tr>
<tr><td>Golpe</td><td>Paga 7, alvo perde um aliado</td><td>Ninguém, nem se duvida</td></tr></table>
<p class="nota"><b>Com 10 moedas ou mais, o golpe é obrigatório.</b> O jogador nessa situação fica brilhando para a mesa toda.</p></section>
<section><h3>Os aliados</h3><div class="aliados">${Object.keys(PODERES).map(p => `<article><img src="${Cartas.url(p)}" alt="Carta ${PAPEIS[p].nome}" loading="lazy"><div><h4>${PAPEIS[p].nome}${PODERES[p].so ? SO : ''}</h4>${explica(p)}</div></article>`).join('')}</div></section>
<section><h3>Esconder as cartas</h3><p>Toque em uma carta sua para virá-la para baixo e toque de novo para ver. Com alguma carta virada, somem também as dicas de verdade ou blefe, e as cartas compradas chegam viradas.</p></section>
<section><h3>Duvidar</h3><ul>
<li>Sempre que alguém declara um aliado, para jogar ou para bloquear, qualquer outro jogador pode duvidar. Vale a primeira dúvida.</li>
<li>Se era blefe, quem mentiu perde um aliado e a jogada não acontece. Na Emboscada, as 3 moedas voltam.</li>
<li>Se era verdade, quem duvidou perde um aliado. A carta mostrada volta ao monte, que é embaralhado, e o dono compra outra. A jogada continua.</li>
<li>Quem perde um aliado escolhe qual das suas cartas revela.</li></ul></section>
<section><h3>Bloquear</h3><ul>
<li>As dúvidas vêm antes dos bloqueios. O alvo ainda pode bloquear depois que uma dúvida falha, menos no Roubo em que ele mesmo duvidou.</li>
<li><b>Carta exposta:</b> se duvidam de você e você prova que tem a carta, para jogar ou para bloquear, ela volta ao baralho, que é embaralhado, e você compra outra. Se ninguém duvida, a carta não é mostrada e continua com você.</li>
<li><b>Roubo bloqueado com blefe:</b> se duvidam do bloqueio e quem bloqueou não tem a carta, ele perde um aliado e entrega as 2 moedas a quem fez o Roubo. Vale mesmo que seja o último aliado dele.</li>
<li><b>Roubo:</b> se o alvo duvida e quem jogou tem mesmo a carta, o alvo perde um aliado e também entrega as 2 moedas.</li>
<li>A Ajuda pode ser bloqueada por qualquer um. Emboscada e Roubo, só pelo alvo.</li>
<li>Bloqueio também pode ser blefe, e também pode ser duvidado. Emboscada bloqueada não devolve as moedas.</li></ul></section>
<section><h3>Cordões (religião)</h3><p>A mesa se divide entre Cordão Azul e Cordão Encarnado. O lado de cada um fica visível para todos. Vale com 4 ou mais jogadores, contando os bots. Com 2 ou 3, todos se atacam.</p><ul>
<li>Os lados se alternam em volta da mesa no começo.</li>
<li>Você não pode dar Golpe, Emboscada, Roubo ou Espiar em alguém do seu cordão, nem bloquear a Ajuda dele. Duvidar é sempre permitido.</li>
<li>Quando todos os que restam estão do mesmo lado, as restrições acabam.</li>
<li>Virar cordão: 1 moeda para mudar o seu, 2 para mudar o de outro. Essas moedas vão para o cofre.</li>
<li>Raspar o cofre: leva tudo o que está no cofre. Só pode quem não tem {o:rei}. Se duvidarem e você tiver {o:rei}, perde essa carta.</li></ul></section>
<section><h3>Nova partida</h3><p>No fim, cada pessoa escolhe se joga de novo. O boneco fica verde para quem joga, vermelho para quem não joga e branco para quem ainda não respondeu. São 30 segundos. A partida começa quando todos respondem ou o tempo acaba, e quem não responder fica assistindo.</p></section>
<section><h3>Placar</h3><p>A sala conta as vitórias de cada jogador, a sequência atual e a maior sequência de vitórias seguidas. Perder uma partida zera a sequência atual, mas o recorde fica.</p><p>O rank geral soma as vitórias de todas as salas, pelo nome de cada pessoa e sem os bots.</p></section>`);
window.Textos = { esc, pa, oa, moedas, hist, regras, explica, ficha };
})();
