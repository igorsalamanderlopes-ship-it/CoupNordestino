/* Rede: o aparelho do anfitrião conduz a partida e manda a cada jogador só o que ele pode ver, cifrado. */
(function () {
'use strict';
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const aleat = n => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Motor.sorteio(a.length)]; return s; };
const ALG = { name: 'ECDH', namedCurve: 'P-256' };
const guarda = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };

async function novaChave() {
  const k = await crypto.subtle.generateKey(ALG, true, ['deriveKey']);
  return { priv: await crypto.subtle.exportKey('jwk', k.privateKey), pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) };
}
async function deriva(jwk, pub) {
  const p = await crypto.subtle.importKey('jwk', jwk, ALG, false, ['deriveKey']);
  const q = await crypto.subtle.importKey('raw', un64(pub), ALG, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: q }, p, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function cifra(k, o) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { v: b64(iv), c: b64grande(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(o)))) }; }
async function decifra(k, m) { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(m.v) }, k, un64(m.c)))); }
function b64grande(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
async function topico(cod) { return CONFIG.prefixo + b64(await crypto.subtle.digest('SHA-256', enc.encode('sala:' + cod))).replace(/[^A-Za-z0-9]/g, '').slice(0, 22); }

/* Liga em todos os servidores, publica em todos e descarta repetições */
class Canal {
  constructor(assina, aoReceber, aoStatus) {
    this.vistos = new Set(); this.fila = Promise.resolve(); this.n = 0;
    this.cs = CONFIG.servidores.map(u => {
      const c = mqtt.connect(u, { clientId: 'cdb_' + aleat(14), clean: true, keepalive: 25, reconnectPeriod: 2500, connectTimeout: 9000 });
      c.on('connect', () => c.subscribe(assina, { qos: 0 }, () => { c.pronto = true; aoStatus(this.ligados()); }));
      c.on('close', () => { c.pronto = false; aoStatus(this.ligados()); });
      c.on('error', () => { });
      c.on('message', (t, raw) => {
        let m; try { m = JSON.parse(raw.toString()); } catch (e) { return; }
        if (!m || typeof m.m !== 'string' || this.vistos.has(m.m)) return;
        this.vistos.add(m.m); if (this.vistos.size > 1500) this.vistos.delete(this.vistos.values().next().value);
        this.fila = this.fila.then(() => aoReceber(m)).catch(() => { });
      });
      return c;
    });
  }
  ligados() { return this.cs.filter(c => c.pronto).length; }
  envia(t, o) { const s = JSON.stringify(Object.assign({ m: aleat(12) }, o)); this.cs.forEach(c => { if (c.pronto) c.publish(t, s, { qos: 0 }); }); }
  acorda() { this.cs.forEach(c => { if (!c.connected) try { c.reconnect(); } catch (e) { } }); }
  fecha() { this.cs.forEach(c => c.end(true)); }
}
const limpaNome = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Jogador';

/* ======================= RANK GERAL =======================
   Guarda o resultado de cada sala: { sala: { t, j: { id: [nome, personagem, vitórias, partidas] } } }.
   Cada aparelho tem o seu e, ao entrar em uma sala, todos juntam o que sabem. A mesma sala nunca conta duas vezes:
   para cada pessoa vale o registro com mais partidas. Bots ficam de fora. */
const Geral = {
  le() { const g = guarda.get('cdb-geral'); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; },
  junta(novo) {
    if (!novo || typeof novo !== 'object') return false;
    const g = this.le(); let mudou = false;
    Object.keys(novo).slice(0, 400).forEach(c => {
      const n = novo[c]; if (!/^[A-Z0-9]{4,8}$/.test(c) || !n || !n.j || typeof n.j !== 'object') return;
      Object.keys(n.j).slice(0, 60).forEach(id => {
        const x = n.j[id]; if (!/^[hj][A-Za-z0-9]{4,16}$/.test(id) || !Array.isArray(x)) return;
        const v = x[2], p = x[3]; if (!Number.isInteger(v) || !Number.isInteger(p) || v < 0 || p < 1 || v > p || p > 9999) return;
        const s = g[c], a = s && s.j[id]; if (a && a[3] >= p) return;
        (g[c] = s || { t: 0, j: {} }).j[id] = [limpaNome(x[0]), String(x[1]).replace(/\W/g, '').slice(0, 20), v, p];
        g[c].t = Math.max(g[c].t, Math.min(Date.now(), +n.t || 0)); mudou = true;
      });
    });
    if (mudou) guarda.set('cdb-geral', g);
    return mudou;
  },
  daSala(cod, rank) { const j = {}; Object.keys(rank || {}).forEach(id => { const r = rank[id]; if (id[0] !== 'b' && r.p) j[id] = [r.nome, r.av, r.v, r.p]; }); return Object.keys(j).length ? this.junta({ [cod]: { t: Date.now(), j } }) : false; },
  /* o que vai pela rede: as salas mais recentes */
  recentes() { const g = this.le(), r = {}; Object.keys(g).sort((a, b) => g[b].t - g[a].t).slice(0, 100).forEach(c => { r[c] = g[c]; }); return r; },
  /* soma por nome, sem diferenciar maiúsculas nem acentos */
  lista() {
    const g = this.le(), m = {};
    Object.keys(g).sort((a, b) => g[a].t - g[b].t).forEach(c => Object.values(g[c].j).forEach(x => {
      const k = x[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), r = m[k] = m[k] || { v: 0, p: 0 };
      r.nome = x[0]; r.av = x[1]; r.v += x[2]; r.p += x[3];
    }));
    return Object.values(m).sort((a, b) => b.v - a.v || a.p - b.p || a.nome.localeCompare(b.nome));
  }
};

/* ======================= ANFITRIÃO ======================= */
class Anfitriao {
  static salva() { return guarda.get('cdb-sala-v2'); }
  static async cria(perfil, modo) {
    const k = await novaChave(), id = 'h' + aleat(8);
    return new Anfitriao({ cod: aleat(6), chave: k, dono: id, jog: [{ id, nome: limpaNome(perfil.nome), av: perfil.av }], op: { modo: modo === 'completo' ? 'completo' : 'basico', mascarado: modo === 'completo', reforma: true, tempo: 40, conversa: true }, s: null, partida: 0, rank: {}, chat: [], v: 1 });
  }
  constructor(d) { this.d = d; if (!d.op.modo) d.op.modo = 'completo'; d.op.reforma = true; if (d.s && d.s.fase === 'fim') this.abreFila(d.fila && d.fila.r); d.jog.forEach(j => { j.cam = j.mic = false; }); this.eu = d.dono; this.souDono = true; this.vivos = {}; this.chaves = {}; this.feitos = new Set(); this.plano = {}; this.ouvintes = []; this.ia = guarda.get('cdb-ia') || null; this.iaErro = ''; this.ultFala = 0; this.ultTick = Date.now(); this.lidoHist = d.s ? d.s.hn : 0; this.ligados = 0; }
  async liga() {
    this.base = await topico(this.d.cod);
    this.canal = new Canal(this.base + '/h', m => this.recebe(m), n => { this.ligados = n; this.avisa(); });
    this.tm = setInterval(() => this.tick(), 400);
    this.marca(); this.muda();
  }
  marca() { guarda.set('cdb-host-vivo', { cod: this.d.cod, t: Date.now() }); }
  async chaveDe(pub) { return this.chaves[pub] || (this.chaves[pub] = await deriva(this.d.chave.priv, pub)); }
  async recebe(m) {
    if (typeof m.i !== 'string' || typeof m.p !== 'string' || m.i.length > 20) return;
    const k = await this.chaveDe(m.p);
    if (m.q) return this.responde(m.i, k, { t: 'oi' });
    const j = this.d.jog.find(x => x.id === m.i);
    if (j && (j.pub !== m.p)) return;
    const o = await decifra(k, m);
    if (o.t === 'entrar') {
      const viv = this.vivos[m.i];
      if (j) {
        if (!o.f && viv && viv.s !== o.s && Date.now() - viv.t < 9000) return this.responde(m.i, k, { t: 'ocupado' });
        j.nome = this.nomeLivre(o.nome, j.id); j.av = String(o.av).slice(0, 20);
        if (j.saiu) { j.saiu = false; const g = this.noJogo(j.id); if (g) g.bot = false; }
      } else {
        this.dispensaVaga(1);
        if (this.d.jog.length >= this.limite()) return this.responde(m.i, k, { t: 'cheia', n: this.limite() });
        this.d.jog.push({ id: m.i, pub: m.p, nome: this.nomeLivre(o.nome), av: String(o.av).slice(0, 20) });
        this.sistema(this.d.jog[this.d.jog.length - 1].nome + ' entrou na sala.');
      }
      this.vivos[m.i] = { t: Date.now(), s: o.s };
      return this.muda();
    }
    if (!j || j.saiu) return this.responde(m.i, k, { t: 'fora' });
    const antes = this.on(j.id); this.vivos[j.id] = { t: Date.now(), s: o.s };
    if (o.t === 'ping') { if (!antes) this.muda(); else if (o.v !== this.d.v) this.mandaEstado(j); else this.responde(j.id, k, { t: 'pong' }); return; }
    if (o.k) { this.responde(j.id, k, { t: 'ack', k: o.k }); if (this.feitos.has(o.k)) return; this.feitos.add(o.k); if (this.feitos.size > 800) this.feitos.delete(this.feitos.values().next().value); }
    this.trata(j.id, o);
  }
  nomeLivre(n, id) { n = limpaNome(n); let r = n, i = 2; while (this.d.jog.some(j => j.id !== id && j.nome.toLowerCase() === r.toLowerCase())) r = n.slice(0, 12) + ' ' + i++; return r; }
  async responde(id, k, o) { this.canal.envia(this.base + '/p/' + id, Object.assign({ p: this.d.chave.pub }, await cifra(k, o))); }
  on(id) { if (id === this.eu) return true; const j = this.d.jog.find(x => x.id === id); return !!(j && (j.bot || (this.vivos[id] && Date.now() - this.vivos[id].t < 15000))); }
  noJogo(id) { return this.d.s && this.d.s.jog.find(j => j.id === id); }
  enviar(o) { const r = this.trata(this.eu, o); if (r && r.erro) this.avisoLocal && this.avisoLocal(r.erro); }

  trata(id, o) {
    const d = this.d, dono = id === this.eu;
    switch (o.t) {
      case 'jogada': {
        if (!d.s || o.w !== d.s.janela || o.pt !== d.partida) return {};
        const r = Motor.jogar(d.s, id, o.j || {});
        if (r && r.erro) { if (!dono) { const j = d.jog.find(x => x.id === id); this.chaveDe(j.pub).then(k => this.responde(id, k, { t: 'aviso', m: r.erro })); } return r; }
        this.aposJogo(); return {};
      }
      case 'chat': { const m = String(o.m || '').replace(/\s+/g, ' ').trim().slice(0, 160); if (m) { this.fala(id, m); this.botsOuvem(id, m); } return {}; }
      case 'sair': this.tira(id, true); return {};
      case 'geral': {   // junta o rank que a pessoa trouxe e devolve o de todos
        const mudou = Geral.junta(o.g), g = Geral.recentes();
        d.jog.forEach(j => { if (!j.bot && !j.saiu && j.id !== this.eu && (mudou ? this.vivos[j.id] : j.id === id)) this.chaveDe(j.pub).then(k => this.responde(j.id, k, { t: 'geral', g })); });
        return {};
      }
      case 'denovo': if (d.fila && o.pt === d.partida && d.jog.some(j => j.id === id)) { d.fila.r[id] = !!o.v; this.muda(); } return {};
      case 'midia': { const j = d.jog.find(x => x.id === id); if (j && !j.bot) { j.cam = !!o.cam; j.mic = !!o.mic; this.muda(); } return {}; }
      case 'sinal': {
        const j = d.jog.find(x => x.id === o.para); if (!j || j.bot || j.id === id || JSON.stringify(o.d || '').length > 30000) return {};
        if (j.id === this.eu) this.aoSinal && this.aoSinal(id, o.d); else this.chaveDe(j.pub).then(k => this.responde(j.id, k, { t: 'sinal', de: id, d: o.d }));
        return {};
      }
    }
    if (!dono) return {};
    switch (o.t) {
      case 'op':
        if (this.emJogo()) return erroJ();
        if (o.op.modo) {
          const c = o.op.modo === 'completo';
          if (!c && d.jog.length > 6) return { erro: 'O Básico vai até 6 jogadores. Tire alguém da mesa antes de mudar.' };
          Object.assign(d.op, { modo: c ? 'completo' : 'basico', mascarado: c });
        } else Object.assign(d.op, o.op);
        d.op.reforma = true;   // os lados valem nos dois modos
        break;
      case 'bot': {
        if (this.emJogo()) return erroJ();
        this.dispensaVaga(1);
        if (d.jog.length >= this.limite()) return { erro: d.op.modo === 'basico' ? 'O Básico vai até 6 jogadores. Mude para o Completo para chamar mais gente.' : 'A mesa já tem 10 lugares ocupados.' };
        this.poeBot(o.nivel); break;
      }
      case 'nivel': { const j = d.jog.find(x => x.id === o.id); if (j) { j.nivel = o.nivel; const g = this.noJogo(j.id); if (g) g.nivel = o.nivel; } break; }
      case 'tirar': this.tira(o.id, false); return {};
      case 'comecar': {
        if (this.emJogo()) return erroJ();
        const r = this.comeca(); if (r.erro) return r; break;
      }
      case 'sala': d.s = null; d.fila = null; this.plano = {}; break;
      case 'ia': this.ia = o.ia; if (o.ia) guarda.set('cdb-ia', o.ia); else guarda.del('cdb-ia'); this.iaErro = ''; break;
      case 'zerar': d.rank = {}; break;
    }
    this.muda(); return {};
  }
  poeBot(nivel, vaga) {
    const d = this.d, livres = Bots.GENTE.filter(g => !d.jog.some(j => j.nome === g.nome));
    const semAv = livres.filter(g => !d.jog.some(j => j.av === g.av)), g = Motor.embaralha((semAv.length ? semAv : livres).slice())[0];
    const b = { id: 'b' + aleat(8), nome: g.nome, av: g.av, bot: true, nivel }; if (vaga) b.vaga = true;
    d.jog.push(b); return b;
  }
  /* o bot que entrou só para completar 4 dá o lugar quando chega mais gente */
  dispensaVaga(chegando) {
    const d = this.d; if (this.emJogo() || !d.jog.some(j => j.vaga)) return;
    if (d.jog.filter(j => !j.vaga).length + chegando >= 4) d.jog = d.jog.filter(j => !j.vaga);
  }
  /* começa com todos da sala ou só com quem aceitou na fila; os outros assistem */
  comeca(ids) {
    const d = this.d; d.jog = d.jog.filter(j => !j.saiu);
    let q = d.jog.filter(j => !ids || ids.includes(j.id));
    if (q.filter(j => !j.vaga).length >= 4) { d.jog = d.jog.filter(j => !j.vaga); q = q.filter(j => !j.vaga); }
    if (q.length < 2) return { erro: 'Convide alguém ou inclua um bot para começar.' };
    if (q.length === 3) {   // com 3, um bot completa a mesa e os lados ficam 2 contra 2
      const nv = q.find(j => j.bot), b = this.poeBot(nv ? nv.nivel : 'medio', true); q.push(b);
      this.sistema(b.nome + ' (bot) completou a mesa como 4º jogador.');
    }
    d.fila = null; d.partida++; d.s = Motor.nova(q, { mascarado: !!d.op.mascarado, reforma: !!d.op.reforma }, d.ultVenc);
    this.lidoHist = 0; this.plano = {}; this.janela = null; return {};
  }
  /* ---- fila da nova partida: true joga, false não joga, sem resposta espera ---- */
  abreFila(r) { this.d.fila = { r: r || {}, fim: Date.now() + FILA, ok: false }; }
  resposta(j) { return j.bot ? true : this.d.fila.r[j.id]; }
  cuidaFila(agora) {
    const d = this.d, f = d.fila, todos = d.jog.every(j => this.resposta(j) !== undefined);
    if (todos && !f.ok) { f.ok = true; f.antes = f.fim; f.fim = Math.min(f.fim, agora + 1800); return this.muda(); }
    if (!todos && f.ok) { f.ok = false; f.fim = Math.max(f.antes, agora + 10000); return this.muda(); }
    if (agora < f.fim) return;
    const sim = d.jog.filter(j => this.resposta(j) === true), gente = sim.filter(j => !j.bot);
    if (!gente.length || sim.length < 2) {
      d.s = null; d.fila = null; this.plano = {};
      this.sistema(gente.length ? 'Só ' + gente[0].nome + ' quis jogar de novo. A mesa voltou à sala.' : 'Ninguém quis jogar de novo. A mesa voltou à sala.');
    } else this.comeca(sim.map(j => j.id));
    this.muda();
  }
  limite() { return this.d.op.modo === 'basico' ? 6 : 10; }
  emJogo() { return !!(this.d.s && this.d.s.fase !== 'fim'); }
  tira(id, porVontade) {
    const d = this.d, i = d.jog.findIndex(j => j.id === id); if (i < 0 || id === this.eu) return;
    const j = d.jog[i], g = this.noJogo(id);
    delete this.vivos[id];
    if (this.emJogo() && g && Motor.vivo(g) && !j.bot) { g.bot = true; g.nivel = g.nivel || 'medio'; j.saiu = true; this.sistema(j.nome + (porVontade ? ' saiu' : ' foi retirado') + '. Um bot assumiu o lugar.'); }
    else if (!(this.emJogo() && g && Motor.vivo(g))) { d.jog.splice(i, 1); if (!j.bot) this.sistema(j.nome + ' saiu da sala.'); }
    this.muda();
  }
  aposJogo() {
    const d = this.d, s = d.s;
    if (s.fase === 'fim' && d.contada !== d.partida) {
      d.contada = d.partida; d.ultVenc = s.vencedor;
      s.jog.forEach(j => {
        const r = d.rank[j.id] = d.rank[j.id] || { v: 0, seq: 0, max: 0, p: 0 };
        r.nome = j.nome; r.av = j.av; r.p++;
        if (j.id === s.vencedor) { r.v++; r.seq++; r.max = Math.max(r.max, r.seq); } else r.seq = 0;
      });
      d.jog = d.jog.filter(j => !j.saiu); this.abreFila();
    }
    this.muda(); this.botsComentam();
  }
  muda() {
    const s = this.d.s, agora = Date.now();
    this.d.v++;
    if (s && this.janela !== s.janela) {
      this.janela = s.janela; this.plano = {};
      this.prazo = this.d.op.tempo && s.fase !== 'fim' ? agora + this.d.op.tempo * 1000 : 0;
    }
    if (s) Motor.esperando(s).forEach(id => {
      const g = this.noJogo(id);
      if (g.bot && !this.plano[id]) this.plano[id] = agora + ({ acao: 1900, perde: 1500, troca: 1900, espia: 1500, mostra: 1300 }[s.fase] || 1100) + Math.random() * 1500;
    });
    guarda.set('cdb-sala-v2', this.d); this.marca();
    this.d.jog.forEach(j => { if (!j.bot && !j.saiu && j.id !== this.eu && this.vivos[j.id]) this.mandaEstado(j); });
    this.avisa();
  }
  estado(id) {
    const d = this.d;
    return { t: 'estado', v: d.v, cod: d.cod, dono: d.dono, op: d.op, partida: d.partida, rank: d.rank, prox: d.jog.some(j => j.id === d.ultVenc && !j.saiu) ? d.ultVenc : null, chat: d.chat.slice(-30), eu: id,
      jog: d.jog.map(j => ({ id: j.id, nome: j.nome, av: j.av, bot: !!j.bot, nivel: j.nivel, on: this.on(j.id), saiu: !!j.saiu, cam: !!j.cam && this.on(j.id), mic: !!j.mic && this.on(j.id) })),
      jogo: d.s ? Motor.visao(d.s, id) : null, resta: this.prazo && this.emJogo() ? Math.max(0, this.prazo - Date.now()) : 0,
      fila: d.s && d.s.fase === 'fim' && d.fila ? { r: Object.fromEntries(d.jog.map(j => [j.id, this.resposta(j)])), ok: d.fila.ok, resta: Math.max(0, d.fila.fim - Date.now()), total: FILA } : null };
  }
  async mandaEstado(j) { const v = this.estado(j.id); this.responde(j.id, await this.chaveDe(j.pub), v); }
  avisa() { const e = this.estado(this.eu); this.ouvintes.forEach(f => f(e, this.ligados > 0 ? 'ok' : 'sem')); }
  tick() {
    const agora = Date.now(), lac = agora - this.ultTick; this.ultTick = agora;
    if (lac > 4000 && this.prazo) this.prazo += lac;     // o aparelho dormiu: ninguém perde tempo por isso
    if (agora - (this.ultMarca || 0) > 2000) { this.ultMarca = agora; this.marca(); }
    const on = this.d.jog.map(j => this.on(j.id)).join(); if (on !== this.ultOn) { this.ultOn = on; return this.muda(); }
    const s = this.d.s; if (!s) return;
    if (s.fase === 'fim') { if (this.d.fila) { if (lac > 4000) this.d.fila.fim += lac; this.cuidaFila(agora); } return; }
    const esp = Motor.esperando(s);
    for (const id of esp) {
      if (this.plano[id] && agora >= this.plano[id]) {
        delete this.plano[id];
        const g = this.noJogo(id); if (!g.bot) continue;
        const v = Motor.visao(s, id); let r;
        try { r = Motor.jogar(s, id, Bots.decidir(v, g.nivel)); } catch (e) { r = { erro: 1 }; }
        if (r.erro) Motor.jogar(s, id, Motor.automatico(s, id));
        return this.aposJogo();
      }
    }
    if (this.prazo && agora >= this.prazo) {
      const w = s.janela;
      for (const id of esp) { if (s.janela !== w) break; Motor.jogar(s, id, Motor.automatico(s, id)); }
      this.aposJogo();
    }
  }
  /* ---- conversa ---- */
  sistema(m) { this.d.chat.push({ k: aleat(6), s: 1, m, t: Date.now() }); this.d.chat = this.d.chat.slice(-60); }
  fala(id, m) { const j = this.d.jog.find(x => x.id === id) || this.noJogo(id); if (!j) return; this.d.chat.push({ k: aleat(6), j: id, n: j.nome, m, t: Date.now() }); this.d.chat = this.d.chat.slice(-60); this.muda(); }
  botsOuvem(id, m) {
    if (!this.d.op.conversa) return;
    const bs = this.d.jog.filter(j => j.bot); if (!bs.length) return;
    const t = m.toLowerCase(), citado = bs.find(b => t.includes(b.nome.toLowerCase()) || b.nome.toLowerCase().split(' ').some(p => p.length > 3 && !/^(dona|mestre|doutora)$/.test(p) && t.includes(p)));
    if (!citado && Date.now() - this.ultFala < 2500) return;
    const b = citado || bs[Motor.sorteio(bs.length)], quem = this.d.jog.find(j => j.id === id);
    this.botFala(b, 'chat', `${quem ? quem.nome : 'Alguém'} disse no chat: "${m}". Responda.`, m);
  }
  botsComentam() {
    const s = this.d.s; if (!s) return;
    const novos = s.hist.filter(h => h.n > this.lidoHist); this.lidoHist = s.hn;
    if (!this.d.op.conversa || Date.now() - this.ultFala < 7000) return;
    const T = { acao: 'blefar', bloqueio: 'bloquear', duvida: 'duvidar', provou: 'provei', blefe: 'pego', perdeu: 'perder', eliminado: 'sair', venceu: 'vencer' };
    for (const h of novos.reverse()) {
      const g = T[h.t] && this.noJogo(h.j), b = g && this.d.jog.find(j => j.id === h.j && j.bot);
      if (!b || (h.t === 'acao' && !h.p)) continue;
      if (Math.random() > ({ acao: .22, venceu: 1, eliminado: .8, blefe: .7, provou: .6 }[h.t] || .4)) continue;
      return this.botFala(b, T[h.t], 'Acabou de acontecer: ' + Textos.hist(h, s.jog, true) + ' Comente como ' + b.nome + '.');
    }
  }
  async botFala(b, tipo, momento, texto) {
    this.ultFala = Date.now();
    let m = null; const t0 = Date.now();
    if (this.ia && this.ia.chave) {
      const s = this.d.s, mesa = s ? s.jog.map(j => `${j.nome}: ${j.moedas} moedas, ${j.cartas.filter(c => !c.fora).length} aliados ocultos` + (j.cartas.some(c => c.fora) ? ', revelou ' + j.cartas.filter(c => c.fora).map(c => Motor.PAPEIS[c.p].nome).join(' e ') : '')).join('; ') : 'na sala, antes de começar';
      try {
        m = await Bots.falaIA(this.ia, b, { mesa, momento, hist: s ? s.hist.slice(-8).map(h => Textos.hist(h, s.jog, true)).join('\n') : '', chat: this.d.chat.filter(c => !c.s).slice(-8).map(c => c.n + ': ' + c.m).join('\n') });
        this.iaErro = 'ok';
      } catch (e) { this.iaErro = 'A IA não respondeu (' + (e.name === 'AbortError' ? 'demorou demais' : e.message) + '). Os bots estão usando as falas prontas.'; }
    }
    m = m || Bots.falaPronta(tipo, texto);
    setTimeout(() => { if (this.d.jog.some(j => j.id === b.id)) this.fala(b.id, m); }, Math.max(0, 900 + Math.random() * 1200 - (Date.now() - t0)));
  }
  acorda() { this.canal.acorda(); this.muda(); }
  encerra() { clearInterval(this.tm); this.d.jog.forEach(j => { if (j.pub) this.chaveDe(j.pub).then(k => this.responde(j.id, k, { t: 'fim' })); }); guarda.del('cdb-sala-v2'); guarda.del('cdb-host-vivo'); setTimeout(() => this.canal.fecha(), 600); }
}
const FILA = 30000;   // tempo para responder se joga de novo
const erroJ = () => ({ erro: 'Isso só pode ser mudado entre as partidas.' });

/* ======================= CONVIDADO ======================= */
class Convidado {
  constructor(cod, perfil) { this.cod = cod; this.perfil = perfil; this.sess = aleat(6); this.fila = []; this.v = 0; this.ouvintes = []; this.ultHost = 0; this.ligados = 0; this.t0 = Date.now(); }
  async liga() {
    const kk = 'cdb-lugar-' + this.cod; let c = null;
    try { c = JSON.parse(sessionStorage.getItem(kk)); } catch (e) { }
    this.forca = !!c; c = c || guarda.get(kk) || await this.credencial();
    this.usa(c);
    this.base = await topico(this.cod); this.abre();
    this.tm = setInterval(() => this.tick(), 1000);
  }
  async credencial() { const k = await novaChave(); return { id: 'j' + aleat(10), chave: k }; }
  usa(c) { this.c = c; this.eu = c.id; const kk = 'cdb-lugar-' + this.cod; try { sessionStorage.setItem(kk, JSON.stringify(c)); } catch (e) { } guarda.set(kk, c); }
  abre() { if (this.canal) this.canal.fecha(); this.k = null; this.canal = new Canal(this.base + '/p/' + this.eu, m => this.recebe(m), n => { this.ligados = n; if (n && !this.k) this.ola(); this.avisa(); }); }
  ola() { this.canal.envia(this.base + '/h', { i: this.eu, p: this.c.chave.pub, q: 1 }); }
  async manda(o) { if (!this.k) return; o.s = this.sess; this.canal.envia(this.base + '/h', Object.assign({ i: this.eu, p: this.c.chave.pub }, await cifra(this.k, o))); }
  entra() { this.manda({ t: 'entrar', nome: this.perfil.nome, av: this.perfil.av, f: this.forca }); }
  async recebe(m) {
    if (typeof m.p !== 'string') return;
    if (this.hpub && m.p !== this.hpub) return;
    const k = this.k || await deriva(this.c.chave.priv, m.p), o = await decifra(k, m);
    this.hpub = m.p; this.k = k; this.ultHost = Date.now();
    switch (o.t) {
      case 'oi': if (!this.e) this.entra(); break;
      case 'estado': if (o.v >= this.v || o.partida !== (this.e && this.e.partida)) { this.v = o.v; this.e = o; this.forca = true; this.avisa(); if (!this.trouxe) { this.trouxe = true; this.enviar({ t: 'geral', g: Geral.recentes() }); } } break;
      case 'geral': Geral.junta(o.g); break;
      case 'ack': this.fila = this.fila.filter(x => x.k !== o.k); break;
      case 'sinal': this.aoSinal && this.aoSinal(o.de, o.d); break;
      case 'aviso': this.avisoLocal && this.avisoLocal(o.m); break;
      case 'ocupado': this.usa(await this.credencial()); this.hpub = null; this.forca = false; this.abre(); break;
      case 'cheia': this.fim('A mesa já está cheia, com ' + (o.n || 10) + ' jogadores.'); break;
      case 'fora': if (this.e) this.fim('Você não está mais nesta sala.'); else this.entra(); break;
      case 'fim': this.fim('O anfitrião encerrou a sala.'); break;
    }
  }
  enviar(o) { o = Object.assign({ k: aleat(8) }, o); this.fila.push(Object.assign({ te: Date.now() }, o)); this.manda(o); }
  tick() {
    const a = Date.now();
    if (!this.k) { if (a - (this.uo || 0) > 2500) { this.uo = a; this.ola(); } }
    else if (!this.e) { if (a - (this.ue || 0) > 2500) { this.ue = a; this.entra(); } }
    else {
      if (a - (this.up || 0) > 4000) { this.up = a; this.manda({ t: 'ping', v: this.v }); }
      this.fila = this.fila.filter(x => a - x.te < 20000);
      this.fila.forEach(x => { if (a - (x.ur || x.te) > 2200) { x.ur = a; const o = Object.assign({}, x); delete o.te; delete o.ur; this.manda(o); } });
    }
    this.avisaStatus();
  }
  status() { if (!this.ligados) return 'sem'; if (!this.ultHost) return Date.now() - this.t0 > 12000 ? 'nada' : 'procura'; return Date.now() - this.ultHost > 13000 ? 'host' : 'ok'; }
  avisa() { this.us = this.status(); this.ouvintes.forEach(f => f(this.e || null, this.us)); }
  avisaStatus() { if (this.us !== this.status()) this.avisa(); }
  acorda() { this.canal.acorda(); this.up = 0; }
  fim(m) { this.fecha(); this.aoFim && this.aoFim(m); }
  fecha() { clearInterval(this.tm); this.canal.fecha(); }
  async sair() { await this.manda({ t: 'sair' }); try { sessionStorage.removeItem('cdb-lugar-' + this.cod); } catch (e) { } guarda.del('cdb-lugar-' + this.cod); setTimeout(() => this.fecha(), 500); }
}
window.Rede = { Anfitriao, Convidado, Geral, guarda };
})();
