/* Textos do histórico, da situação da mesa e das regras */
(function () {
'use strict';
const { PAPEIS, ACOES, CORDOES } = Motor;
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pa = p => p === 'semrei' ? 'não ter o Rei' : PAPEIS[p].artigo + ' ' + PAPEIS[p].nome;
const moedas = q => q + (q === 1 ? ' moeda' : ' moedas');
function hist(h, jog, puro) {
  const N = id => { const j = jog.find(x => x.id === id), n = j ? j.nome : '?'; return puro ? n : '<b>' + esc(n) + '</b>'; };
  switch (h.t) {
    case 'inicio': return h.pq === 'venc' ? `${N(h.j)} venceu a última e abre a partida.` : `Sorteio: ${N(h.j)} abre a partida.`;
    case 'acao': return `${N(h.j)} ` + (h.p === 'semrei' ? 'quer raspar o cofre e diz não ter o Rei' : h.p ? `declara ${pa(h.p)}: ${ACOES[h.ac].nome}` : h.ac === 'golpe' ? 'paga 7 e dá um golpe' : `joga ${ACOES[h.ac].nome}`) + (h.a ? ` em ${N(h.a)}` : '') + '.';
    case 'bloqueio': return `${N(h.j)} bloqueia com ${pa(h.p)}.`;
    case 'bloqueado': return `Bloqueio de ${N(h.j)} valeu.`;
    case 'duvida': return `${N(h.j)} duvida de ${N(h.a)}.`;
    case 'provou': return h.p === 'semrei' ? `${N(h.j)} provou não ter o Rei e trocou as cartas mostradas.` : `${N(h.j)} mostrou ${pa(h.p)} e trocou a carta.`;
    case 'blefe': return h.p === 'semrei' ? `${N(h.j)} tinha o Rei. Era blefe.` : `${N(h.j)} não tinha ${pa(h.p)}. Era blefe.`;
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
const PODERES = {
  rei: { j: '<b>Tributo:</b> pega 3 moedas do tesouro. É a jogada que mais rende.', b: 'A Vaquinha de qualquer jogador.', d: 'Você diz ter o Rei e pega 3 moedas. Se ninguém duvidar, elas são suas, com ou sem a carta.' },
  lampiao: { j: '<b>Emboscada:</b> paga 3 moedas e o alvo perde um aliado. Sai bem mais barato que o Golpe, que custa 7.', b: 'Nada.', d: 'O alvo pode duvidar de você ou dizer que tem a Rendeira. Se ela bloquear, as 3 moedas não voltam.' },
  vaqueiro: { j: '<b>Laçada:</b> toma 2 moedas de um adversário. Se ele só tiver 1, toma 1.', b: 'A Laçada feita contra você.', d: 'Serve para atrasar quem está chegando às 7 moedas do Golpe.' },
  poeta: { j: '<b>Barganha:</b> compra 2 cartas do monte, escolhe com quais fica e devolve 2.', b: 'A Laçada feita contra você.', d: 'Com dois aliados, você olha 4 cartas e fica com as 2 melhores. A mesa não sabe o que mudou.' },
  rendeira: { j: 'Não tem jogada própria. É uma carta só de defesa.', b: 'A Emboscada feita contra você.', d: 'Se alguém pagar 3 moedas por uma Emboscada contra você, declare a Rendeira. O Golpe ela não segura.' },
  mascarado: { so: true, j: '<b>Remexer:</b> compra 1 carta e devolve 1. <b>Ou Espiar:</b> o alvo escolhe uma carta para mostrar só a você, e você decide se ele fica com ela ou troca.', b: 'A Laçada feita contra você.', d: 'Entra no lugar do Poeta. A cada vez, faz só uma das duas jogadas. Espiar não pode ser bloqueado, só duvidado.' }
};
const explica = p => `<p>${PODERES[p].j}</p><p><b>Bloqueia:</b> ${PODERES[p].b}</p><p class="ex">${PODERES[p].d}</p>`;
/* regra completa de cada carta, aberta pelo botão (i) */
const DET = {
  rei: ['Ninguém bloqueia o Tributo, mas podem duvidar dele.', 'Qualquer jogador pode declarar o Rei para bloquear uma Vaquinha, não só quem está ao lado.', '@A Vaquinha de alguém do seu cordão você não pode bloquear.', '@Quem tem o Rei não pode raspar o cofre. Se tentar e alguém duvidar, perde o Rei.'],
  lampiao: ['As 3 moedas são pagas na hora de declarar.', 'Se duvidarem e você não tiver o Lampião, as 3 moedas voltam e você perde um aliado.', 'Se o alvo duvidar e você provar que tem o Lampião, ele perde um aliado pela dúvida. Se ainda restar outro, pode bloquear com a Rendeira ou perde esse também.', 'O alvo escolhe qual aliado perde.', '@Não vale contra alguém do seu cordão.'],
  vaqueiro: ['Só o alvo pode bloquear, declarando Vaqueiro, Poeta ou Mascarado, conforme as cartas em jogo.', 'Não dá para escolher um alvo sem moedas.', 'O Vaqueiro também defende: quando tentam a Laçada contra você, declare que tem um.', '@Não vale contra alguém do seu cordão.'],
  poeta: ['Ninguém bloqueia a Barganha, mas podem duvidar dela.', 'Você pode ficar com as cartas que já tinha, sem trocar nada.', 'Com um aliado só, você olha 3 cartas e fica com 1.', 'As cartas devolvidas voltam ao monte, que é embaralhado.'],
  rendeira: ['Só vale quando o alvo da Emboscada é você.', 'Se o bloqueio passar, quem jogou a Emboscada perde as 3 moedas.', 'Qualquer jogador pode duvidar da sua Rendeira.', 'Se for blefe e duvidarem, você perde um aliado pela mentira e outro pela Emboscada. Com dois aliados, isso tira você da partida.'],
  mascarado: ['Remexer e Espiar não podem ser bloqueados, só duvidados.', 'Em Espiar, só você vê a carta. A mesa fica sabendo apenas se ela foi trocada.', 'Se mandar trocar, a carta volta ao monte e o alvo compra outra.', '@Espiar não vale contra alguém do seu cordão.']
};
function ficha(p, op) {
  const l = DET[p].filter(t => t[0] !== '@' || op.reforma).map(t => t.replace('@', ''));
  return `<div class="verc"><img src="assets/carta-${p}.webp" alt=""><div>${explica(p)}</div></div>
  <div class="regras"><section><h3>Detalhes da regra</h3><ul>${l.map(t => `<li>${t}</li>`).join('')}</ul></section>
  <section><h3>Se alguém duvidar</h3><ul><li><b>Você tem a carta:</b> mostra, devolve ao monte e compra outra. Quem duvidou perde um aliado e a sua jogada segue.</li><li><b>Era blefe:</b> você perde um aliado e a sua jogada ou bloqueio não vale.</li></ul></section></div>`;
}
const SO = ' <span class="so">Só no Completo</span>';
const regras = () => `
<section><h3>Objetivo</h3><p>Cada jogador tem dois aliados secretos. Quem perde os dois sai da mesa. Vence quem sobrar com pelo menos um aliado oculto.</p></section>
<section><h3>Básico ou Completo</h3><table><tr><th></th><th>Básico</th><th>Completo</th></tr>
<tr><td>Jogadores</td><td>2 a 6</td><td>2 a 10</td></tr>
<tr><td>Aliados</td><td>Rei, Lampião, Vaqueiro, Poeta e Rendeira</td><td>O Mascarado entra no lugar do Poeta</td></tr>
<tr><td>Cordões, cofre e troca de lado</td><td>Não</td><td>Sim</td></tr></table>
<p class="nota">No Completo, o anfitrião pode desligar o Mascarado ou os cordões antes de começar.</p></section>
<section><h3>Preparação</h3><ul>
<li>Cada jogador recebe 2 cartas e 2 moedas. Com apenas 2 jogadores, quem começa recebe 1 moeda.</li>
<li>O baralho tem 3 cópias de cada aliado até 6 jogadores, 4 cópias com 7 ou 8 e 5 cópias com 9 ou 10.</li>
<li>A primeira partida começa com um jogador sorteado. Nas seguintes, começa quem venceu a anterior. Se o vencedor não estiver mais na sala, há novo sorteio. A vez segue o sentido horário.</li></ul></section>
<section><h3>Na sua vez, escolha uma jogada</h3><p>Você pode declarar qualquer aliado, mesmo sem ter a carta.</p>
<table><tr><th>Jogada</th><th>Efeito</th><th>Quem bloqueia</th></tr>
<tr><td>Trocado</td><td>Pega 1 moeda</td><td>Ninguém</td></tr>
<tr><td>Vaquinha</td><td>Pega 2 moedas</td><td>Rei</td></tr>
<tr><td>Golpe</td><td>Paga 7, alvo perde um aliado</td><td>Ninguém, nem se duvida</td></tr></table>
<p class="nota"><b>Com 10 moedas ou mais, o golpe é obrigatório.</b> O jogador nessa situação fica brilhando para a mesa toda.</p></section>
<section><h3>Os aliados</h3><div class="aliados">${Object.keys(PODERES).map(p => `<article><img src="assets/carta-${p}.webp" alt="Carta ${PAPEIS[p].nome}" loading="lazy"><div><h4>${PAPEIS[p].nome}${PODERES[p].so ? SO : ''}</h4>${explica(p)}</div></article>`).join('')}</div></section>
<section><h3>Duvidar</h3><ul>
<li>Sempre que alguém declara um aliado, para jogar ou para bloquear, qualquer outro jogador pode duvidar. Vale a primeira dúvida.</li>
<li>Se era blefe, quem mentiu perde um aliado e a jogada não acontece. Na Emboscada, as 3 moedas voltam.</li>
<li>Se era verdade, quem duvidou perde um aliado. A carta mostrada volta ao monte, que é embaralhado, e o dono compra outra. A jogada continua.</li>
<li>Quem perde um aliado escolhe qual das suas cartas revela.</li></ul></section>
<section><h3>Bloquear</h3><ul>
<li>As dúvidas vêm antes dos bloqueios. O alvo ainda pode bloquear depois que uma dúvida falha.</li>
<li>A Vaquinha pode ser bloqueada por qualquer um. Emboscada e Laçada, só pelo alvo.</li>
<li>Bloqueio também pode ser blefe, e também pode ser duvidado. Emboscada bloqueada não devolve as moedas.</li></ul></section>
<section><h3>Cordões (facções)${SO}</h3><p>A mesa se divide entre Cordão Azul e Cordão Encarnado. O lado de cada um fica visível para todos.</p><ul>
<li>Os lados se alternam em volta da mesa no começo.</li>
<li>Você não pode dar Golpe, Emboscada, Laçada ou Espiar em alguém do seu cordão, nem bloquear a Vaquinha dele. Duvidar é sempre permitido.</li>
<li>Quando todos os que restam estão do mesmo lado, as restrições acabam.</li>
<li>Virar cordão: 1 moeda para mudar o seu, 2 para mudar o de outro. Essas moedas vão para o cofre.</li>
<li>Raspar o cofre: leva tudo o que está no cofre. Só pode quem não tem o Rei. Se duvidarem e você tiver o Rei, perde essa carta.</li></ul></section>
<section><h3>Placar</h3><p>A sala conta as vitórias de cada jogador, a sequência atual e a maior sequência de vitórias seguidas. Perder uma partida zera a sequência atual, mas o recorde fica.</p></section>`;
window.Textos = { esc, pa, moedas, hist, regras, explica, ficha };
})();
