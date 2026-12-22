/* Câmera e voz: ligação direta entre os navegadores (WebRTC). A sala só entrega os convites de ligação, já cifrados. */
(function () {
'use strict';
const ICE = (window.CONFIG && CONFIG.ice) || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const VIDEO = { width: { ideal: 320 }, height: { ideal: 320 }, aspectRatio: { ideal: 1 }, frameRate: { ideal: 15, max: 20 }, facingMode: 'user' };
const AUDIO = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
let sala = null, eu = null, trilhas = { cam: null, mic: null }, pares = {}, meuVideo = null, caixa = null, gente = [], tm = null, pedindo = false;
const ligou = j => !!(j.cam || j.mic);
function cx() { if (!caixa) { caixa = document.createElement('div'); caixa.id = 'midias'; caixa.setAttribute('aria-hidden', 'true'); document.body.append(caixa); } return caixa; }
function elem(tag, mudo) { const v = document.createElement(tag); v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.muted = !!mudo; cx().append(v); return v; }
const toca = v => { const p = v && v.srcObject && v.play(); if (p) p.catch(() => { }); };
document.addEventListener('pointerup', () => Object.values(pares).forEach(p => { if (p.audio && p.audio.paused) toca(p.audio); if (p.video && p.video.paused) toca(p.video); }));

function manda(para, d) { if (sala) sala.enviar({ t: 'sinal', para, d }); }
function fecha(id) { const p = pares[id]; if (!p) return; delete pares[id]; clearTimeout(p.tm); if (p.pc) { p.pc.onconnectionstatechange = p.pc.ontrack = null; p.pc.close(); } [p.video, p.audio].forEach(x => { if (x) { x.srcObject = null; x.remove(); } }); }
function novoPC(id, n) {
  const p = pares[id] = pares[id] || { tent: 0 };
  if (p.pc) { p.pc.onconnectionstatechange = p.pc.ontrack = null; p.pc.close(); }
  const pc = p.pc = new RTCPeerConnection({ iceServers: ICE }); p.n = n; p.ok = false;
  pc.ontrack = ev => {
    const k = ev.track.kind === 'video' ? 'video' : 'audio';
    if (!p[k]) p[k] = elem(k, k === 'video');
    p[k].srcObject = new MediaStream([ev.track]); toca(p[k]);
  };
  pc.onconnectionstatechange = () => {
    if (pares[id] !== p || p.pc !== pc) return;
    if (pc.connectionState === 'connected') { p.ok = true; p.tent = 0; p.falhou = false; clearTimeout(p.tm); poupa(pc); avisa(); }
    if (pc.connectionState === 'failed') { p.ok = false; tenta(id); }
  };
  clearTimeout(p.tm); p.tm = setTimeout(() => { if (pares[id] === p && !p.ok) tenta(id); }, 16000);
  return p;
}
/* limita o vídeo para caber na internet do celular */
function poupa(pc) { pc.getSenders().forEach(s => { if (s.track && s.track.kind === 'video') try { const q = s.getParameters(); if (q.encodings && q.encodings.length) { q.encodings[0].maxBitrate = 130000; s.setParameters(q).catch(() => { }); } } catch (e) { } }); }
const reune = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const f = () => { if (pc.iceGatheringState === 'complete') r(); }; pc.addEventListener('icegatheringstatechange', f); setTimeout(r, 2500); });
const lados = pc => { const t = pc.getTransceivers(); return { mic: t.find(x => x.receiver.track.kind === 'audio'), cam: t.find(x => x.receiver.track.kind === 'video') }; };
async function poe(pc) { const l = lados(pc); for (const k of ['mic', 'cam']) if (l[k]) await l[k].sender.replaceTrack(trilhas[k]); poupa(pc); }
async function oferece(id) {
  const n = Math.random().toString(36).slice(2, 10), p = novoPC(id, n), pc = p.pc;
  pc.addTransceiver('audio', { direction: 'sendrecv' }); pc.addTransceiver('video', { direction: 'sendrecv' });
  await poe(pc); await pc.setLocalDescription(await pc.createOffer()); await reune(pc);
  if (p.pc === pc) manda(id, { k: 'oferta', n, sdp: pc.localDescription.sdp });
}
function tenta(id) {
  const p = pares[id]; if (!p) return;
  if (++p.tent > 4) { p.falhou = true; return avisa(); }
  if (eu < id) oferece(id).catch(() => { }); else { manda(id, { k: 'pede' }); clearTimeout(p.tm); p.tm = setTimeout(() => { if (pares[id] === p && !p.ok) tenta(id); }, 16000); }
}
async function sinal(de, d) {
  if (!sala || !d) return; const j = gente.find(x => x.id === de); if (!j || j.bot) return;
  if (d.k === 'pede') { if (eu < de) await oferece(de); return; }
  if (d.k === 'oferta' && de < eu) {
    const p = novoPC(de, d.n), pc = p.pc;
    await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
    pc.getTransceivers().forEach(t => { t.direction = 'sendrecv'; });
    await poe(pc); await pc.setLocalDescription(await pc.createAnswer()); await reune(pc);
    if (p.pc === pc) manda(de, { k: 'resposta', n: d.n, sdp: pc.localDescription.sdp });
    return;
  }
  if (d.k === 'resposta') { const p = pares[de]; if (p && p.n === d.n && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }); }
}
/* chamado a cada estado da sala: abre e fecha as ligações necessárias */
function atualiza(s, e) {
  if (sala !== s) { encerra(); sala = s; s.aoSinal = (de, d) => sinal(de, d).catch(() => { }); }
  eu = e.eu; gente = e.jog;
  const meu = gente.find(j => j.id === eu); if (!meu || !window.RTCPeerConnection) return;
  const euLigo = !!(trilhas.cam || trilhas.mic);
  if (!pedindo && (!!meu.cam !== !!trilhas.cam || !!meu.mic !== !!trilhas.mic)) anuncia();
  gente.forEach(j => {
    if (j.id === eu || j.bot) return;
    const quer = j.on && !j.saiu && (euLigo || ligou(j));
    if (quer && !pares[j.id]) { pares[j.id] = { tent: 0 }; if (eu < j.id) oferece(j.id).catch(() => { }); else pares[j.id].tm = setTimeout(() => { const p = pares[j.id]; if (p && !p.ok && !p.pc) tenta(j.id); }, 4000); }
    else if (!quer && pares[j.id] && !j.on === false) fecha(j.id);
  });
  Object.keys(pares).forEach(id => { const j = gente.find(x => x.id === id); if (!j || j.saiu) fecha(id); });
  if (!tm) tm = setInterval(quadro, 70);
  if (window.Musica && Musica.abaixa) Musica.abaixa(gente.some(j => j.mic && (j.on || j.id === eu)));
}
let ultAnuncio = 0;
function anuncia(ja) { if (!ja && Date.now() - ultAnuncio < 2500) return; ultAnuncio = Date.now(); if (sala) sala.enviar({ t: 'midia', cam: !!trilhas.cam, mic: !!trilhas.mic }); }
async function alterna(k) { // k: 'cam' ou 'mic'
  if (pedindo) return null;
  if (trilhas[k]) { trilhas[k].stop(); trilhas[k] = null; }
  else {
    if (!navigator.mediaDevices || !window.RTCPeerConnection) return 'Este navegador não permite câmera e voz. Abra o jogo no Chrome, Edge ou Safari.';
    pedindo = true;
    try {
      const st = await navigator.mediaDevices.getUserMedia(k === 'cam' ? { video: VIDEO } : { audio: AUDIO });
      const t = st.getTracks()[0];
      if (!sala) { t.stop(); return null; }
      trilhas[k] = t; t.onended = () => { if (trilhas[k] === t) { trilhas[k] = null; aplica(k); } };
    } catch (e) {
      const o = k === 'cam' ? 'a câmera' : 'o microfone';
      return e.name === 'NotAllowedError' ? 'Sem permissão para usar ' + o + '. Libere no cadeado ao lado do endereço.' : e.name === 'NotFoundError' ? 'Nenhum aparelho encontrado para usar ' + o + '.' : 'Não foi possível ligar ' + o + '. Veja se outro programa está usando.';
    } finally { pedindo = false; }
  }
  aplica(k); return null;
}
function aplica(k) {
  if (k === 'cam') { if (trilhas.cam) { if (!meuVideo) meuVideo = elem('video', true); meuVideo.srcObject = new MediaStream([trilhas.cam]); toca(meuVideo); } else if (meuVideo) { meuVideo.srcObject = null; meuVideo.remove(); meuVideo = null; } }
  Object.values(pares).forEach(p => { if (p.pc) poe(p.pc).catch(() => { }); });
  anuncia(true);
}
/* desenha cada câmera no círculo do jogador, em cima do personagem */
function quadro() {
  document.querySelectorAll('canvas[data-cam]').forEach(c => {
    const id = c.dataset.cam, v = id === eu ? meuVideo : pares[id] && pares[id].video;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const x = c.getContext('2d'), l = Math.min(v.videoWidth, v.videoHeight), W = c.width;
    x.save(); if (id === eu) { x.translate(W, 0); x.scale(-1, 1); }
    x.drawImage(v, (v.videoWidth - l) / 2, (v.videoHeight - l) / 2, l, l, 0, 0, W, W); x.restore(); c.classList.add('viva');
  });
}
let aoMudar = null; function avisa() { if (aoMudar) aoMudar(); }
function encerra() { Object.keys(pares).forEach(fecha); for (const k in trilhas) if (trilhas[k]) { trilhas[k].stop(); trilhas[k] = null; } if (meuVideo) { meuVideo.remove(); meuVideo = null; } clearInterval(tm); tm = null; sala = null; gente = []; if (window.Musica && Musica.abaixa) Musica.abaixa(false); }
window.Midia = { atualiza, alterna, encerra, quadro, ligada: k => !!trilhas[k], falhou: id => !!(pares[id] && pares[id].falhou), ligadoA: id => !!(pares[id] && pares[id].ok), set aoMudar(f) { aoMudar = f; }, pares };
})();
