/* Trilha original, sintetizada no navegador: um baião para a mesa e um tema de suspense para o golpe obrigatório */
(function () {
'use strict';
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const BPM = { baiao: 100, suspense: 76 };
// acordes por compasso (fundamental em MIDI + intervalos), em lá mixolídio
const HARM = [[45, [0, 4, 7, 10]], [45, [0, 4, 7, 10]], [43, [0, 4, 7]], [45, [0, 4, 7, 10]], [50, [0, 4, 7]], [43, [0, 4, 7]], [40, [0, 3, 7]], [45, [0, 4, 7, 10]]];
// melodia: [passo de semicolcheia, nota, duração]; compassos de 16 passos
const MEL = [
  [[0, 69, 3], [3, 73, 3], [6, 76, 2], [10, 74, 2], [12, 73, 3]], [[0, 71, 3], [3, 73, 2], [6, 69, 6]],
  [[2, 67, 2], [4, 71, 2], [6, 74, 4], [11, 71, 2], [13, 67, 2]], [[0, 69, 3], [3, 67, 3], [6, 69, 8]],
  [[0, 78, 3], [3, 76, 3], [6, 74, 2], [9, 76, 3], [13, 74, 2]], [[0, 71, 3], [3, 74, 3], [6, 79, 5], [12, 76, 3]],
  [[0, 76, 2], [3, 74, 2], [6, 71, 2], [9, 67, 2], [12, 71, 3]], [[0, 73, 3], [3, 71, 3], [6, 69, 9]]
];
function ruido(c) { if (c._r) return c._r; const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return c._r = b; }
function env(c, d, t, pico, at, dur) { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(pico, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(d); return g; }
function osc(c, d, tipo, f, t, dur, det) { const o = c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(d); o.start(t); o.stop(t + dur + .03); return o; }
function tambor(c, d, t, f, v, dur) { const o = osc(c, env(c, d, t, v, .004, dur), 'sine', f * 1.9, t, dur); o.frequency.exponentialRampToValueAtTime(f, t + .07); }
function chiado(c, d, t, f, q, v, dur) { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = ruido(c); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(env(c, d, t, v, .002, dur)); s.start(t, Math.random() * .5, dur + .05); }
function triangulo(c, d, t, aberto) { const g = env(c, d, t, aberto ? .035 : .018, .001, aberto ? .28 : .045);[4180, 6270, 8890].forEach(f => osc(c, g, 'sine', f, t, aberto ? .28 : .05)); }
function sanfona(c, d, t, m, dur, v) {
  const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; f.Q.value = .6;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .035); g.gain.setValueAtTime(v * .85, t + Math.max(.04, dur - .06)); g.gain.linearRampToValueAtTime(.0001, t + dur);
  f.connect(g); g.connect(d); osc(c, f, 'sawtooth', hz(m), t, dur, -7); osc(c, f, 'sawtooth', hz(m), t, dur, 8); osc(c, f, 'square', hz(m) / 2, t, dur, 0).detune.value = 2;
}
function baiao(c, d, t, n) {
  const p = 60 / BPM.baiao / 4, i = n % 16, comp = Math.floor(n / 16), h = HARM[comp % 8], volta = Math.floor(comp / 8) % 3;
  if (i % 8 === 0) tambor(c, d, t, 58, .5, .3);
  if (i % 8 === 3) tambor(c, d, t, 58, .4, .34);
  if (i % 8 === 6) chiado(c, d, t, 2300, 1.1, .1, .07);
  triangulo(c, d, t, i % 4 === 2);
  if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) { const m = h[0] - (h[0] > 45 ? 12 : 0) + (i % 8 === 6 ? 7 : 0), g = env(c, d, t, .2, .008, p * 2.8); osc(c, g, 'triangle', hz(m), t, p * 2.8); }
  if (i % 8 === 2 || i % 8 === 6) h[1].forEach(x => sanfona(c, d, t, h[0] + 12 + x, p * 1.3, .016));
  if (volta !== 2) MEL[comp % 8].forEach(x => { if (x[0] === i) sanfona(c, d, t, x[1] - (volta ? 12 : 0), x[2] * p * .95, .05); });
}
function suspense(c, d, t, n) {
  const p = 60 / BPM.suspense / 4, i = n % 16, comp = Math.floor(n / 16), base = [38, 38, 39, 37][comp % 4];
  if (i % 8 === 0) tambor(c, d, t, 46, .75, .34);
  if (i % 8 === 2) tambor(c, d, t, 42, .5, .4);
  if (i % 4 === 0) { chiado(c, d, t, 5200, 6, .05, .03); }
  // cordas graves em trêmulo, subindo de intensidade a cada compasso
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420 + 260 * (comp % 4) + i * 14; f.connect(env(c, d, t, .07 + .012 * (comp % 4), .012, p * 1.05));
  [0, 7, 13].forEach(x => osc(c, f, 'sawtooth', hz(base + 12 + x), t, p, (i % 2 ? 6 : -6)));
  const m = [[0, 74], [3, 75], [6, 74], [10, 69]][[0, 3, 6, 10].indexOf(i)];
  if (m && comp % 2) { const g = env(c, d, t, .07, .004, .7); osc(c, g, 'triangle', hz(m[1] + (comp % 4 === 3 ? 1 : 0)), t, .7); osc(c, g, 'sine', hz(m[1] + 12), t, .7); }
}
const TOCA = { baiao, suspense };
let ctx = null, geral, faixas = {}, atual = null, tm = null, ligado = true, querer = null;
try { ligado = localStorage.getItem('cdb-som') !== '0'; } catch (e) { }
function monta() {
  if (ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); geral = ctx.createGain(); geral.gain.value = baixo ? .14 : .5;
  const comp = ctx.createDynamicsCompressor(); geral.connect(comp); comp.connect(ctx.destination);
  for (const k in TOCA) { const g = ctx.createGain(); g.gain.value = 0; g.connect(geral); faixas[k] = { g, n: 0, t: 0 }; }
}
function passo() {
  if (!ctx || ctx.state !== 'running' || !atual) return;
  const f = faixas[atual], p = 60 / BPM[atual] / 4;
  if (f.t < ctx.currentTime) f.t = ctx.currentTime + .06;
  while (f.t < ctx.currentTime + .35) { TOCA[atual](ctx, f.g, f.t, f.n++); f.t += p; }
}
function troca(k) {
  if (!ctx || atual === k) return;
  const t = ctx.currentTime;
  for (const x in faixas) { const g = faixas[x].g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(x === k ? 1 : 0, t, x === k ? .12 : .18); }
  atual = k; if (k) { faixas[k].n = 0; faixas[k].t = t + .08; }
}
/* faixa: 'baiao', 'suspense' ou null */
function pede(k) { querer = k; if (ctx) troca(ligado && !document.hidden ? k : null); }
function gesto() { if (!ligado) return; monta(); if (!ctx) return; if (ctx.state !== 'running') ctx.resume().catch(() => { }); if (!tm) tm = setInterval(passo, 100); pede(querer); }
['pointerup', 'keydown'].forEach(e => document.addEventListener(e, gesto, true));
document.addEventListener('visibilitychange', () => { if (!ctx) return; pede(querer); if (document.hidden) setTimeout(() => { if (document.hidden) ctx.suspend(); }, 700); else if (ligado) ctx.resume().catch(() => { }); });
/* duas notas curtas quando chega a vez do jogador */
function sino() { if (!ctx || !ligado || ctx.state !== 'running') return; [[0, 81], [.16, 88]].forEach(x => { const t = ctx.currentTime + .02 + x[0], g = env(ctx, geral, t, .4, .005, .55); osc(ctx, g, 'triangle', hz(x[1]), t, .55); osc(ctx, g, 'sine', hz(x[1] + 12), t, .3); }); }
/* abaixa a música quando alguém está com o microfone ligado */
let baixo = false;
function abaixa(b) { baixo = b; if (geral) geral.gain.setTargetAtTime(b ? .14 : .5, ctx.currentTime, .3); }
window.Musica = { abaixa, sino, pede, ligado: () => ligado, atual: () => atual, alterna() { ligado = !ligado; try { localStorage.setItem('cdb-som', ligado ? '1' : '0'); } catch (e) { } if (ligado) gesto(); else pede(querer); return ligado; }, TOCA, BPM };
})();
