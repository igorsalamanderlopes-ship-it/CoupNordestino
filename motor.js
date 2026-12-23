/* Motor de regras: puro, sem tela e sem rede. Roda no aparelho do anfitrião. */
(function (root) {
'use strict';
/* Os nomes são configurados no index.html (window.NOMES). Estes valem só se faltar algum lá. */
const PADRAO = {
  rei: ['Conde', 'Sebastião', 'o'], lampiao: ['Capitão', 'Lampião', 'o'], vaqueiro: ['Matador', 'Raimundo', 'o'],
  poeta: ['Senhorio', 'Severino', 'o'], mascarado: ['Espião', 'Papangu', 'o'], rendeira: ['Maria', 'Moça', 'a']
};
const PAPEIS = {};
Object.keys(PADRAO).forEach(k => {
  const c = (root.NOMES || {})[k] || {}, limpa = t => String(t).replace(/[<>"&]/g, '').trim();
  const g = limpa(c.grande || '') || PADRAO[k][0], q = c.pequeno == null ? (c.grande ? '' : PADRAO[k][1]) : limpa(c.pequeno);
  PAPEIS[k] = { titulo: g, menor: q, nome: q ? g + ' ' + q : g, artigo: c.artigo === 'a' || c.artigo === 'o' ? c.artigo : PADRAO[k][2] };
});
/* papel: aliado declarado | bloq: aliados que bloqueiam | todos: qualquer um pode bloquear */
const ACOES = {
  renda:     { nome: 'Renda',        custo: 0, efeito: 'Pega 1 moeda' },
  ajuda:     { nome: 'Ajuda',       custo: 0, efeito: 'Pega 2 moedas', bloq: ['rei'], todos: true },
  golpe:     { nome: 'Golpe',          custo: 7, efeito: 'Alvo perde um aliado', alvo: true },
  tributo:   { nome: 'Imposto',        custo: 0, efeito: 'Pega 3 moedas', papel: 'rei' },
  emboscada:     { nome: 'Emboscada',          custo: 3, efeito: 'Alvo perde um aliado', papel: 'vaqueiro', alvo: true, bloq: ['rendeira'] },
  lacada:    { nome: 'Roubo',         custo: 0, efeito: 'Toma 2 moedas do alvo', papel: 'lampiao', alvo: true, bloq: ['lampiao', 'poeta', 'mascarado'] },
  barganha:  { nome: 'Troca',       custo: 0, efeito: 'Compra 2 cartas, devolve 2', papel: 'poeta' },
  remexer:   { nome: 'Troca simples',        custo: 0, efeito: 'Compra 1 carta, devolve 1', papel: 'mascarado' },
  espiar:    { nome: 'Espiar',         custo: 0, efeito: 'Vê uma carta do alvo', papel: 'mascarado', alvo: true },
  virar:     { nome: 'Virar cordão',   custo: 1, efeito: 'Muda o seu cordão', cofre: true },
  virarOutro:{ nome: 'Virar outro',    custo: 2, efeito: 'Muda o cordão do alvo', cofre: true, alvo: true },
  raspar:    { nome: 'Raspar o cofre', custo: 0, efeito: 'Leva tudo do cofre', papel: 'semrei' }
};
const HOSTIS = ['golpe', 'emboscada', 'lacada', 'espiar'];
const CORDOES = { azul: 'Cordão Azul', encarnado: 'Cordão Encarnado' };

function sorteio(n) {
  const c = root.crypto || (typeof require !== 'undefined' && require('crypto').webcrypto);
  const lim = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
  do c.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}
function embaralha(a) { for (let i = a.length - 1; i > 0; i--) { const j = sorteio(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const J = (s, id) => s.jog.find(j => j.id === id);
const vivo = j => j.cartas.some(c => !c.fora);
const vivos = s => s.jog.filter(vivo);
const ocultas = j => j.cartas.filter(c => !c.fora);
const papeisEmJogo = op => ['rei', 'vaqueiro', 'lampiao', op.mascarado ? 'mascarado' : 'poeta', 'rendeira'];
const COPIAS = 5;          // cartas de cada aliado no baralho
const MIN_LADOS = 4;       // com menos gente não há religião: todos se atacam

/* jogadores: [{id,nome,av,bot,nivel}] já na ordem da mesa */
function nova(jogadores, op, inicioId) {
  if (jogadores.length < 2 || jogadores.length > 10) throw new Error('A mesa precisa de 2 a 10 jogadores.');
  op = Object.assign({}, op, { reforma: !!op.reforma && jogadores.length >= MIN_LADOS });
  const papeis = papeisEmJogo(op), k = COPIAS, monte = [];
  papeis.forEach(p => { for (let i = 0; i < k; i++) monte.push(p); });
  embaralha(monte);
  let ini = jogadores.findIndex(j => j.id === inicioId);
  const venc = ini >= 0;              // o último vencedor está na mesa e abre a partida
  if (!venc) ini = sorteio(jogadores.length);
  const cor0 = sorteio(2);
  const s = {
    op, papeis, copias: k, monte, cofre: 0, vez: jogadores[ini].id, rodada: 1, janela: 1, fase: 'acao', pend: null, vencedor: null, hist: [], decl: {},
    jog: jogadores.map((j, i) => ({
      id: j.id, nome: j.nome, av: j.av, bot: !!j.bot, nivel: j.nivel || null,
      moedas: jogadores.length === 2 && i === ini ? 1 : 2,
      cartas: [{ p: monte.pop(), fora: false }, { p: monte.pop(), fora: false }],
      cordao: op.reforma ? ((((i - ini + jogadores.length) % jogadores.length) + cor0) % 2 ? 'azul' : 'encarnado') : null
    }))
  };
  reg(s, 'inicio', { j: s.vez, pq: venc ? 'venc' : 'sorteio' });
  return s;
}
function reg(s, t, d) { s.hist.push(Object.assign({ n: (s.hn = (s.hn || 0) + 1), t, r: s.rodada }, d)); if (s.hist.length > 400) s.hist.shift(); }
function fase(s, f) { s.fase = f; s.janela++; }

/* A restrição de cordão cai quando todos os vivos estão do mesmo lado */
function mesmoLado(s, a, b) {
  if (!s.op.reforma) return false;
  const v = vivos(s);
  if (v.every(j => j.cordao === v[0].cordao)) return false;
  return J(s, a).cordao === J(s, b).cordao;
}
function alvosDe(s, id, ac) {
  return vivos(s).filter(j => j.id !== id && !(HOSTIS.includes(ac) && mesmoLado(s, id, j.id)) && !(ac === 'lacada' && j.moedas === 0)).map(j => j.id);
}
function acoesDe(s, id) {
  const eu = J(s, id), r = {};
  for (const k in ACOES) {
    const a = ACOES[k];
    if (a.papel && a.papel !== 'semrei' && !s.papeis.includes(a.papel)) continue;
    if ((a.cofre || k === 'raspar') && !s.op.reforma) continue;
    let nao = null;
    if (eu.moedas >= 10 && k !== 'golpe') nao = 'Com 10 moedas ou mais, o golpe é obrigatório';
    else if (eu.moedas < a.custo) nao = 'Custa ' + a.custo + ' moedas';
    else if (k === 'raspar' && !s.cofre) nao = 'O cofre está vazio';
    const alvos = a.alvo ? alvosDe(s, id, k) : null;
    if (!nao && alvos && !alvos.length) nao = 'Nenhum alvo permitido';
    r[k] = { nao, alvos };
  }
  return r;
}
const papeisBloq = (s, ac) => (ACOES[ac].bloq || []).filter(p => s.papeis.includes(p));
function quemBloqueia(s) {
  const p = s.pend, a = ACOES[p.ac];
  if (!papeisBloq(s, p.ac).length) return [];
  if (a.todos) return vivos(s).filter(j => j.id !== p.ator && !mesmoLado(s, p.ator, j.id)).map(j => j.id);
  return vivo(J(s, p.alvo)) ? [p.alvo] : [];
}
/* Quem a mesa está esperando agora */
function esperando(s) {
  const p = s.pend;
  switch (s.fase) {
    case 'acao': return [s.vez];
    case 'duvida': case 'bloqueio': case 'duvidaBloq': return p.espera.slice();
    case 'perde': return [p.perde.j];
    case 'troca': return [p.ator];
    case 'mostra': return [p.alvo];
    case 'espia': return [p.ator];
  }
  return [];
}
const erro = m => ({ erro: m });

function jogar(s, id, m) {
  if (s.fase === 'fim') return erro('A partida acabou.');
  if (!esperando(s).includes(id)) return erro('Não é a sua hora de responder.');
  const p = s.pend;
  switch (s.fase) {
    case 'acao': {
      const pode = m.t === 'acao' && Object.prototype.hasOwnProperty.call(ACOES, m.ac) && acoesDe(s, id)[m.ac];
      if (!pode) return erro('Jogada inválida.');
      if (pode.nao) return erro(pode.nao);
      if (pode.alvos && !pode.alvos.includes(m.alvo)) return erro('Escolha um alvo permitido.');
      const a = ACOES[m.ac], eu = J(s, id);
      eu.moedas -= a.custo;
      s.pend = { ator: id, ac: m.ac, alvo: pode.alvos ? m.alvo : null, papel: a.papel || null, plano: {}, espera: [] };
      if (a.papel && a.papel !== 'semrei') declara(s, id, a.papel);
      reg(s, 'acao', { j: id, ac: m.ac, a: s.pend.alvo, p: a.papel || undefined });
      if (a.papel) { s.pend.espera = vivos(s).filter(j => j.id !== id).map(j => j.id); fase(s, 'duvida'); }
      else abreBloqueio(s);
      return {};
    }
    case 'duvida':
      if (m.t === 'duvidar') { duvida(s, id, p.ator, p.papel, 'acao'); return {}; }
      if (m.t === 'bloquear') {
        if (!quemBloqueia(s).includes(id) || !papeisBloq(s, p.ac).includes(m.p)) return erro('Você não pode bloquear esta jogada.');
        p.plano[id] = m.p;
      } else if (m.t !== 'passar') return erro('Resposta inválida.');
      else p.plano[id] = 'passar';
      p.espera = p.espera.filter(x => x !== id);
      if (!p.espera.length) abreBloqueio(s);
      return {};
    case 'bloqueio':
      if (m.t === 'bloquear') { if (!papeisBloq(s, p.ac).includes(m.p)) return erro('Esse aliado não bloqueia esta jogada.'); bloqueia(s, id, m.p); return {}; }
      if (m.t !== 'passar') return erro('Resposta inválida.');
      p.espera = p.espera.filter(x => x !== id);
      if (!p.espera.length) resolve(s);
      return {};
    case 'duvidaBloq':
      if (m.t === 'duvidar') { duvida(s, id, p.bloq.j, p.bloq.p, 'bloqueio'); return {}; }
      if (m.t !== 'passar') return erro('Resposta inválida.');
      p.espera = p.espera.filter(x => x !== id);
      if (!p.espera.length) segue(s, 'fimBloq');
      return {};
    case 'perde': {
      const c = J(s, id).cartas[m.i];
      if (m.t !== 'perder' || !c || c.fora) return erro('Escolha uma carta sua ainda oculta.');
      tomba(s, id, m.i);
      return {};
    }
    case 'troca': {
      const eu = J(s, id), n = ocultas(eu).length, f = m.fica;
      if (m.t !== 'trocar' || !Array.isArray(f) || f.length !== n || new Set(f).size !== n || f.some(i => !Number.isInteger(i) || i < 0 || i >= p.opcoes.length)) return erro('Escolha ' + n + (n > 1 ? ' cartas.' : ' carta.'));
      const ficam = f.map(i => p.opcoes[i]);
      p.opcoes.forEach((c, i) => { if (!f.includes(i)) s.monte.push(c); });
      embaralha(s.monte);
      eu.cartas.forEach(c => { if (!c.fora) c.p = ficam.shift(); });
      delete s.decl[id];
      reg(s, 'trocou', { j: id, q: p.opcoes.length - n });
      fimVez(s);
      return {};
    }
    case 'mostra': {
      const c = J(s, id).cartas[m.i];
      if (m.t !== 'mostrar' || !c || c.fora) return erro('Escolha uma carta sua ainda oculta.');
      p.vista = m.i; fase(s, 'espia');
      return {};
    }
    case 'espia': {
      if (m.t !== 'decidir') return erro('Resposta inválida.');
      if (m.troca) {
        const c = J(s, p.alvo).cartas[p.vista];
        s.monte.push(c.p); embaralha(s.monte); c.p = s.monte.pop();
        delete s.decl[p.alvo];
      }
      reg(s, 'espiou', { j: p.ator, a: p.alvo, tr: !!m.troca });
      fimVez(s);
      return {};
    }
  }
}
function declara(s, id, papel) { const d = s.decl[id] = s.decl[id] || {}; d[papel] = (d[papel] || 0) + 1; }
function abreBloqueio(s) {
  const p = s.pend, q = quemBloqueia(s);
  if (!q.length) return resolve(s);
  const jaQuer = q.find(id => p.plano[id] && p.plano[id] !== 'passar');
  if (jaQuer) return bloqueia(s, jaQuer, p.plano[jaQuer]);
  const falta = q.filter(id => !p.plano[id]);
  if (!falta.length) return resolve(s);
  p.espera = falta; fase(s, 'bloqueio');
}
function bloqueia(s, id, papel) {
  const p = s.pend;
  p.bloq = { j: id, p: papel };
  declara(s, id, papel);
  reg(s, 'bloqueio', { j: id, p: papel, ac: p.ac, a: p.ator });
  p.espera = vivos(s).filter(j => j.id !== id).map(j => j.id);
  fase(s, 'duvidaBloq');
}
function duvida(s, quem, de, papel, onde) {
  const p = s.pend, d = J(s, de);
  const sem = papel === 'semrei';
  const honesto = sem ? !ocultas(d).some(c => c.p === 'rei') : ocultas(d).some(c => c.p === papel);
  reg(s, 'duvida', { j: quem, a: de, p: papel });
  if (honesto) {
    // prova, devolve ao monte e compra de novo
    const provas = sem ? ocultas(d) : [ocultas(d).find(c => c.p === papel)];
    reg(s, 'provou', { j: de, p: papel, v: provas.map(c => c.p) });
    provas.forEach(c => { s.monte.push(c.p); c.p = null; });
    embaralha(s.monte);
    provas.forEach(c => { c.p = s.monte.pop(); });
    if (!sem) avisaNova(s, de, papel, provas[0].p);
    if (sem) delete s.decl[de]; else if (s.decl[de]) delete s.decl[de][papel];
    p.perde = { j: quem, pq: 'duvida', prox: onde === 'acao' ? 'bloqueio' : 'fimBloq' };
    // regra da casa: no Roubo, o alvo que duvida e erra entrega as 2 moedas e ainda perde um aliado, sem poder bloquear
    if (onde === 'acao' && p.ac === 'lacada' && quem === p.alvo) { toma(s); p.perde.prox = 'fim'; }
  } else {
    reg(s, 'blefe', { j: de, p: papel });
    if (s.decl[de]) delete s.decl[de][papel];
    if (onde === 'acao') { J(s, p.ator).moedas += ACOES[p.ac].custo; p.perde = { j: de, pq: 'blefe', prox: 'fim' }; }
    // bloqueio de Roubo com blefe: as moedas saem na hora, antes da carta, para valer também quando é a última carta dele
    else { const roubo = p.ac === 'lacada'; if (roubo) toma(s); p.perde = { j: de, pq: 'blefe', prox: roubo ? 'fim' : 'resolve' }; }
    if (sem) p.perde.so = 'rei';
  }
  pedePerda(s);
}
function pedePerda(s) {
  const q = s.pend.perde, j = J(s, q.j);
  if (!vivo(j)) return segue(s, q.prox);
  const idx = j.cartas.map((c, i) => c.fora ? -1 : i).filter(i => i >= 0);
  if (q.so) { const i = idx.find(x => j.cartas[x].p === q.so); return tomba(s, q.j, i); }
  if (idx.length === 1) return tomba(s, q.j, idx[0]);
  fase(s, 'perde');
}
function tomba(s, id, i) {
  const j = J(s, id), q = s.pend.perde, c = j.cartas[i];
  c.fora = true;
  if (s.decl[id]) delete s.decl[id][c.p];
  reg(s, 'perdeu', { j: id, p: c.p });
  if (!vivo(j)) { j.moedas = 0; reg(s, 'eliminado', { j: id }); }
  s.pend.perde = null;
  const v = vivos(s);
  if (v.length === 1) { s.vencedor = v[0].id; s.pend = null; reg(s, 'venceu', { j: s.vencedor }); fase(s, 'fim'); return; }
  segue(s, q.prox);
}
/* aviso particular da carta que saiu e da que entrou */
function avisaNova(s, id, de, para) { s.novas = s.novas || {}; s.novas[id] = { n: s.nNova = (s.nNova || 0) + 1, de, para }; }
function segue(s, prox) {
  if (prox === 'bloqueio') {
    // dúvida perdida: quem tinha deixado passar pode reconsiderar e bloquear
    for (const k in s.pend.plano) if (s.pend.plano[k] === 'passar') delete s.pend.plano[k];
    return abreBloqueio(s);
  }
  if (prox === 'resolve') return resolve(s);
  if (prox === 'fimBloq') {
    const p = s.pend, b = p.bloq;   // bloqueio aceito não expõe a carta: ela fica com o dono
    reg(s, 'bloqueado', { j: b.j, ac: p.ac });
  }
  fimVez(s);
}
function toma(s) { const p = s.pend, eu = J(s, p.ator), al = J(s, p.alvo), q = Math.min(2, al.moedas); al.moedas -= q; eu.moedas += q; reg(s, 'tomou', { j: p.ator, a: p.alvo, q }); }
function resolve(s) {
  const p = s.pend, eu = J(s, p.ator), al = p.alvo && J(s, p.alvo);
  if (al && !vivo(al)) return fimVez(s);
  const ganha = q => { eu.moedas += q; reg(s, 'moedas', { j: p.ator, q }); };
  switch (p.ac) {
    case 'renda': ganha(1); break;
    case 'ajuda': ganha(2); break;
    case 'tributo': ganha(3); break;
    case 'golpe': case 'emboscada': p.perde = { j: p.alvo, pq: p.ac, prox: 'fim' }; return pedePerda(s);
    case 'lacada': toma(s); break;
    case 'barganha': case 'remexer':
      p.opcoes = ocultas(eu).map(c => c.p);
      for (let i = 0; i < (p.ac === 'barganha' ? 2 : 1); i++) if (s.monte.length) p.opcoes.push(s.monte.pop());
      return fase(s, 'troca');
    case 'espiar': return fase(s, 'mostra');
    case 'virar': s.cofre += 1; eu.cordao = eu.cordao === 'azul' ? 'encarnado' : 'azul'; reg(s, 'virou', { j: p.ator, a: p.ator, c: eu.cordao }); break;
    case 'virarOutro': s.cofre += 2; al.cordao = al.cordao === 'azul' ? 'encarnado' : 'azul'; reg(s, 'virou', { j: p.ator, a: p.alvo, c: al.cordao }); break;
    case 'raspar': { const q = s.cofre; s.cofre = 0; ganha(q); break; }
  }
  fimVez(s);
}
function fimVez(s) {
  s.pend = null;
  let i = s.jog.findIndex(j => j.id === s.vez);
  const i0 = i;
  do i = (i + 1) % s.jog.length; while (!vivo(s.jog[i]));
  if (i <= i0) s.rodada++;
  s.vez = s.jog[i].id;
  fase(s, 'acao');
}
/* Resposta automática quando o tempo acaba */
function automatico(s, id) {
  const j = J(s, id), i = j.cartas.findIndex(c => !c.fora);
  switch (s.fase) {
    case 'acao': {
      if (j.moedas >= 10) { const a = alvosDe(s, id, 'golpe'); if (a.length) return { t: 'acao', ac: 'golpe', alvo: a[sorteio(a.length)] }; }
      return { t: 'acao', ac: 'renda' };
    }
    case 'perde': return { t: 'perder', i };
    case 'mostra': return { t: 'mostrar', i };
    case 'espia': return { t: 'decidir', troca: false };
    case 'troca': return { t: 'trocar', fica: ocultas(j).map((_, k) => k) };
  }
  return { t: 'passar' };
}
/* Recorte da partida que cada um pode ver. Cartas alheias ocultas nunca saem daqui. */
function visao(s, id) {
  const p = s.pend, fim = s.fase === 'fim', v = {
    eu: id, op: s.op, papeis: s.papeis, copias: s.copias, monte: s.monte.length, cofre: s.cofre, vez: s.vez, rodada: s.rodada, janela: s.janela, fase: s.fase, vencedor: s.vencedor,
    espera: esperando(s), decl: s.decl, hist: s.hist.slice(-80),
    jog: s.jog.map(j => ({ id: j.id, nome: j.nome, av: j.av, bot: j.bot, nivel: j.nivel, moedas: j.moedas, cordao: j.cordao, vivo: vivo(j),
      cartas: j.cartas.map(c => ({ fora: c.fora, p: c.fora || j.id === id || fim ? c.p : null })) }))
  };
  if (s.novas && s.novas[id]) v.nova = s.novas[id];
  if (p) {
    v.pend = { ator: p.ator, ac: p.ac, alvo: p.alvo, papel: p.papel, bloq: p.bloq || null, perde: p.perde ? { j: p.perde.j, pq: p.perde.pq } : null };
    if (s.fase === 'troca' && p.ator === id) v.opcoes = p.opcoes.slice();
    if (s.fase === 'espia' && p.ator === id) v.vista = J(s, p.alvo).cartas[p.vista].p;
    if (s.fase === 'espia' && p.alvo === id) v.mostrei = p.vista;
    if (s.fase === 'duvida' && p.espera.includes(id) && quemBloqueia(s).includes(id)) v.posso = papeisBloq(s, p.ac);
    if (s.fase === 'bloqueio' && p.espera.includes(id)) v.posso = papeisBloq(s, p.ac);
  }
  if (s.fase === 'acao' && s.vez === id) v.acoes = acoesDe(s, id);
  return v;
}
const api = { PAPEIS, ACOES, CORDOES, HOSTIS, nova, jogar, visao, automatico, esperando, vivo, COPIAS, sorteio, embaralha };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Motor = api;
})(typeof window !== 'undefined' ? window : globalThis);
