/* Interface */
(function () {
'use strict';
const { PAPEIS, ACOES } = Motor, { esc, pa } = Textos, guarda = Rede.guarda;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const AV = { sanfoneiro: 'Sanfoneiro', cantadora: 'Cantadora', jangadeiro: 'Jangadeiro', doutora: 'Doutora', quadrilheira: 'Quadrilheira', onca: 'Onça', raposa: 'Raposa', carcara: 'Carcará', papagaio: 'Papagaio', coruja: 'Coruja' };
const CURTO = { renda: '+1 moeda', ajuda: '+2 moedas', golpe: 'Tira um aliado', tributo: '+3 moedas', emboscada: 'Tira um aliado', lacada: 'Toma 2 moedas', barganha: 'Troca até 2', remexer: 'Troca até 1', espiar: 'Vê uma carta', virar: 'Muda seu lado', virarOutro: 'Muda o alvo', raspar: 'Leva o cofre' };
const FUN = { rei: [['Imposto', 'pega 3 moedas']], vaqueiro: [['Emboscada', 'paga 3, tira um aliado']], lampiao: [['Roubo', 'toma 2 moedas']], poeta: [['Troca', 'troca até 2 cartas']], rendeira: [['Defesa', 'sem jogada própria']], mascarado: [['Troca simples', 'troca 1 carta'], ['Espiar', 'vê carta do alvo']] };
const BLQ = { rei: 'Ajuda', vaqueiro: 'nada', lampiao: 'Roubo', poeta: 'Roubo', rendeira: 'Emboscada', mascarado: 'Roubo' };
const funcao = p => `<span class="fun"><em>${PAPEIS[p].titulo}</em>${FUN[p].map(f => `<span><b>${f[0]}:</b> ${f[1]}</span>`).join('')}<span><b>Bloqueia:</b> ${BLQ[p]}</span></span>`;
const info = p => `<button class="ii" type="button" data-ver="${p}" aria-label="Regra da carta ${PAPEIS[p].nome}">i</button>`;
const av = a => 'avatar-' + (AV[a] ? a : 'sanfoneiro') + '.webp';
const carta = p => Cartas.url(p);
const IC = { cam: '<path d="M3 7h11v10H3zM14 11l7-4v10l-7-4z"/>', mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>' };
const icone = (k, corta) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}${corta ? '<path class="corte" d="M4 3l16 18"/>' : ''}</svg>`;
const NM = { cam: 'câmera', mic: 'voz' };
const midiaBt = (k, texto) => { const l = Midia.ligada(k), t = (l ? 'Desligar ' : 'Ligar ') + NM[k]; return `<button class="${texto ? 'bt' : 'mid'} ${l ? 'on' : ''}" type="button" data-mid="${k}" title="${t}" aria-label="${t}" aria-pressed="${l}">${icone(k, !l)}${texto ? t : ''}</button>`; };
/* rosto do jogador: a câmera, quando ligada, por cima do personagem */
const rosto = (id, a) => { const j = e.jog.find(x => x.id === id), c = j && j.cam; return `<img src="${av(a)}" alt="">${c ? `<canvas class="cam" data-cam="${id}" width="168" height="168"></canvas>` : ''}`; };
const voz = id => { const j = e.jog.find(x => x.id === id); return j && j.mic ? `<span class="voz" title="Voz ligada">${icone('mic')}</span>` : ''; };
const moeda = '<img class="moeda" src="moeda.svg" alt="moedas">';
const perfil = guarda.get('cdb-perfil') || { nome: '', av: Object.keys(AV)[Motor.sorteio(10)] };
if (!AV[perfil.av]) perfil.av = Object.keys(AV)[Motor.sorteio(10)];
let sala = null, e = null, st = 'ok', ui = zeraUi(), histAll = [], histPt = -1, vistoN = 0, vistoNova = 0, prazoFim = 0, painel = null, ultJan = null, naoLidas = 0, vistoChat = new Set(), flashFila = [], flashOn = false;
function zeraUi() { return { ac: null, sel: [], enviado: null, vistas: [] }; }
/* cartas da própria mão viradas para baixo, para quem joga com telas lado a lado */
let viradas = guarda.get('cdb-viradas') || [];
const discreto = () => { const j = e && e.jogo && e.jogo.jog.find(x => x.id === e.eu); return !!j && j.cartas.some((c, i) => !c.fora && viradas.includes(i)); };
function vira(i) { viradas = viradas.includes(i) ? viradas.filter(x => x !== i) : viradas.concat(i); guarda.set('cdb-viradas', viradas); desenha(); }
const tampada = '<span class="fun oculta"><span>Toque para ver</span></span>';
const linkSala = cod => location.href.split('#')[0] + '#sala=' + cod;
const codUrl = () => { const m = /sala=([A-Za-z0-9]{4,8})/.exec(location.hash); return m ? m[1].toUpperCase() : null; };
function aviso(m) { const a = $('#aviso'); a.textContent = m; a.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('on'), 3400); }

/* ================= aviso de vez ================= */
const TITULO = document.title;
let avisar = guarda.get('cdb-avisar') === true, minhaVez = false, notif = null, piscaT = null, regSW = null;
const podeNotificar = () => 'Notification' in window;
const avisoLigado = () => avisar && podeNotificar() && Notification.permission === 'granted';
async function registro() { if (!regSW && 'serviceWorker' in navigator) try { await navigator.serviceWorker.register('sw.js'); regSW = await navigator.serviceWorker.ready; } catch (x) { } return regSW; }
if (avisoLigado()) registro();
async function notifica(texto) {
  const op = { body: texto, icon: 'avatar-onca.webp', tag: 'cdb-vez', renotify: true, data: location.href };
  const r = await registro();
  if (!minhaVez || !document.hidden) return;
  try { if (r) return await r.showNotification('Sua vez de jogar!', op); } catch (x) { }
  try { notif = new Notification('Sua vez de jogar!', op); notif.onclick = () => { window.focus(); notif.close(); }; } catch (x) { }
}
async function limpaNotif() { if (notif) { notif.close(); notif = null; } if (regSW) try { (await regSW.getNotifications({ tag: 'cdb-vez' })).forEach(x => x.close()); } catch (x) { } }
/* chamada a cada mudança: avisa uma vez quando a vez chega e limpa quando ela passa */
function vezDeJogar(sim, texto) {
  if (sim === minhaVez) return;
  minhaVez = sim; clearInterval(piscaT); document.title = TITULO; $('#vez') && $('#vez').remove();
  if (!sim) return limpaNotif();
  document.title = 'Sua vez! ' + TITULO;
  piscaT = setInterval(() => { document.title = document.title === TITULO ? 'Sua vez! ' + TITULO : TITULO; }, 1000);
  const f = document.createElement('div'); f.id = 'vez'; f.setAttribute('role', 'status'); f.innerHTML = `<b>Sua vez de jogar!</b>${texto ? `<span>${esc(texto)}</span>` : ''}`; document.body.append(f); setTimeout(() => f.remove(), 3200);
  Musica.sino(); if (navigator.vibrate) try { navigator.vibrate([120, 70, 120]); } catch (x) { }
  if (document.hidden && avisoLigado()) notifica(texto || 'A mesa está esperando a sua jogada.');
}
async function trocaAviso() {
  if (avisoLigado()) { avisar = false; guarda.set('cdb-avisar', false); limpaNotif(); return; }
  if (!podeNotificar()) return aviso('Este navegador não mostra notificações. No iPhone, adicione o jogo à Tela de Início e abra por lá.');
  if (Notification.permission === 'denied') return aviso('As notificações estão bloqueadas. Libere nas permissões do site, no cadeado ao lado do endereço.');
  if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return aviso('Sem a permissão, o aviso fica só dentro do jogo.');
  avisar = true; guarda.set('cdb-avisar', true); await registro(); aviso('Notificação ligada neste aparelho.');
}
const avisoHtml = () => `<label class="op"><input type="checkbox" data-aviso ${avisoLigado() ? 'checked' : ''}><span><b>Notificar minha vez</b><small>Avisa neste aparelho quando o jogo estiver em segundo plano</small></span></label>`;
const marcaAviso = () => $$('[data-aviso]').forEach(c => { c.checked = avisoLigado(); });

/* ================= temas da mesa ================= */
const tile = (w, h, d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${d}</svg>`)}")`;
const cacto = (x, y, k) => `<g transform="translate(${x},${y}) scale(${k})" fill="none" stroke="#17131f" stroke-linecap="round" stroke-linejoin="round"><path d="M0 40V-34M0 14H-20V-10M0 2H20V-22" stroke-width="18"/><path d="M0 40V-34M0 14H-20V-10M0 2H20V-22" stroke="#3f8f4a" stroke-width="12"/><path d="M0 36V-32" stroke="#7cc46b" stroke-width="2.5"/><circle cy="-42" r="5" fill="#e8436b" stroke-width="2.5"/></g>`;
const bandeira = (x, y, c) => `<path d="M${x} ${y}h24v32l-12-10-12 10z" fill="${c}" stroke="#17131f" stroke-width="2.5" stroke-linejoin="round"/>`;
const estrela = (x, y, r, c) => `<path transform="translate(${x},${y}) scale(${r})" d="M0-10L2.6-3.4 9.6-3.1 4.2 1.4 6 8.2 0 4.4-6 8.2-4.2 1.4-9.6-3.1-2.6-3.4Z" fill="${c}"/>`;
const MESAS = {
  chita: { nome: 'Chita', noite: '#0b3f3d', topo: '#072f2e', faixa: '#0d4b48', pano: '#116b66', borda: '#6b3a1e', centro: '#0b2f2eeb', tile: 'url(chita.webp)' },
  sertao: { nome: 'Sertão', noite: '#5b2413', topo: '#3c160b', faixa: '#6d2e19', pano: '#d9803a', borda: '#4c2413', centro: '#3a190ef0', tile: tile(240, 240, `<circle cx="178" cy="60" r="26" fill="#f4c63f" stroke="#17131f" stroke-width="3"/><path d="M178 20v-10M178 110v-10M138 60h-10M228 60h-10M150 32l-7-7M213 95l-7-7M206 32l7-7M143 95l7-7" stroke="#f4c63f" stroke-width="6" stroke-linecap="round"/>${cacto(62, 74, 1)}${cacto(180, 184, .85)}<path d="M20 170l22-10 18 14 20-8M34 200l16 8 22-10" fill="none" stroke="#a5521f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`) },
  praia: { nome: 'Praia', noite: '#0c3d57', topo: '#082c40', faixa: '#10506f', pano: '#1f93b8', borda: '#c99a4e', centro: '#082f45f0', tile: tile(240, 240, `<g fill="none" stroke="#7fd3e6" stroke-width="5" stroke-linecap="round"><path d="M130 34q12-14 24 0t24 0 24 0"/><path d="M14 142q12-14 24 0t24 0 24 0"/><path d="M130 226q12-14 24 0t24 0 24 0"/></g><g stroke="#17131f" stroke-width="3" stroke-linejoin="round"><path d="M64 16V88H22Q34 40 64 16Z" fill="#fff4dc"/><path d="M68 26V88H100Q94 52 68 26Z" fill="#f4c63f"/><path d="M14 92H110L98 108H28Z" fill="#a65a28"/><path d="M184 136V204H144Q156 158 184 136Z" fill="#fff4dc"/><path d="M188 146V204H218Q212 170 188 146Z" fill="#e2482d"/><path d="M136 208H228L216 220H150Z" fill="#a65a28"/></g>`) },
  saojoao: { nome: 'São João', noite: '#1c1748', topo: '#120e33', faixa: '#272060', pano: '#352c86', borda: '#8a3d1c', centro: '#141039f0', tile: tile(240, 240, `<path d="M0 22Q60 44 120 22T240 22M0 142Q60 164 120 142T240 142" fill="none" stroke="#fff4dc" stroke-width="3"/>${['#e2482d', '#f4c63f', '#35c25a', '#4aa3ea', '#f07fb0', '#fff4dc'].map((c, i) => bandeira(8 + i * 40, 28 + [6, 6, 2, -5, -7, -4][i], c) + bandeira(8 + i * 40, 148 + [6, 6, 2, -5, -7, -4][i], ['#f4c63f', '#35c25a', '#f07fb0', '#fff4dc', '#e2482d', '#4aa3ea'][i])).join('')}${estrela(40, 100, 1.1, '#f4c63f')}${estrela(200, 104, .8, '#fff4dc')}${estrela(120, 222, .9, '#f4c63f')}<g transform="translate(120,96)" stroke="#17131f" stroke-width="2.5" stroke-linejoin="round"><path d="M0-22L20-4 9 16H-9L-20-4Z" fill="#e2482d"/><path d="M0-22L8-4 4 16H-4L-8-4Z" fill="#f4c63f"/></g>`) },
  xilo: { nome: 'Xilogravura', noite: '#3b2a1d', topo: '#241810', faixa: '#4a3626', pano: '#e6d2a3', borda: '#241810', centro: '#241810f2', tile: tile(240, 240, `<g fill="none" stroke="#2a1d14" stroke-linecap="round" stroke-linejoin="round"><path d="M60 104V32M60 80H36V50M60 68H84V40" stroke-width="17"/><path d="M180 224V160M180 204H159V178M180 194H201V170" stroke-width="15"/><path d="M178 30v-14M178 112v-14M137 64h14M205 64h14M149 35l9 9M198 84l9 9M207 35l-9 9M158 84l-9 9" stroke-width="6"/><path d="M24 116H98M146 232H214" stroke-width="5"/></g><circle cx="178" cy="64" r="20" fill="#2a1d14"/><circle cx="178" cy="64" r="10" fill="none" stroke="#e6d2a3" stroke-width="3"/><path d="M60 98V36M180 218V166" stroke="#e6d2a3" stroke-width="2.5" stroke-dasharray="7 6"/>${estrela(60, 178, 2.4, '#2a1d14')}${estrela(100, 222, 1, '#2a1d14')}${estrela(24, 214, 1, '#2a1d14')}`) }
};
function vesteMesa(k) { const m = MESAS[k] || MESAS.chita, s = document.documentElement.style; ['noite', 'topo', 'faixa', 'pano', 'borda', 'centro', 'tile'].forEach(p => s.setProperty('--' + p, m[p])); }
const mesasHtml = trava => `<fieldset class="temas" ${trava ? 'disabled' : ''}><legend>Tema da mesa</legend><div>${Object.keys(MESAS).map(k => `<label><input type="radio" name="mesa" value="${k}" ${(e.op.mesa || 'chita') === k ? 'checked' : ''}><i style="background:${MESAS[k].pano} ${MESAS[k].tile.replace(/"/g, '&quot;')} center/74px;border-color:${MESAS[k].borda}"></i><span>${MESAS[k].nome}</span></label>`).join('')}</div></fieldset>`;

/* ================= tela cheia ================= */
const cheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const cheiaBt = (cl, texto) => `<button type="button" class="${cl}" data-cheia aria-pressed="${cheia()}" title="${cheia() ? 'Sair da tela cheia' : 'Tela cheia'}" aria-label="${cheia() ? 'Sair da tela cheia' : 'Tela cheia'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${cheia() ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'}"/></svg>${texto ? `<span>${cheia() ? 'Sair da tela cheia' : 'Tela cheia'}</span>` : ''}</button>`;
async function trocaCheia() {
  const r = document.documentElement, pede = r.requestFullscreen || r.webkitRequestFullscreen, sai = document.exitFullscreen || document.webkitExitFullscreen;
  if (!pede) return aviso('Este navegador não tem tela cheia. No iPhone, use Compartilhar, Adicionar à Tela de Início e abra o jogo por lá.');
  try { await (cheia() ? sai.call(document) : pede.call(r)); } catch (x) { aviso('O navegador não liberou a tela cheia.'); }
}
document.addEventListener('click', ev => { if (ev.target.closest('[data-cheia]')) trocaCheia(); });
['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, () => { if (sala && e) desenha(); else $$('[data-cheia]').forEach(b => { b.outerHTML = cheiaBt(b.className, !!b.querySelector('span')); }); }));
['apple-mobile-web-app-capable', 'mobile-web-app-capable'].forEach(n => { const m = document.createElement('meta'); m.name = n; m.content = 'yes'; document.head.append(m); });

/* ================= entrada ================= */
const MODOS = { basico: ['Básico', '2 a 6 jogadores, 5 aliados, com religião e cofre a partir de 4 na mesa.'], completo: ['Completo', '2 a 10 jogadores, com ' + PAPEIS.mascarado.nome + ', e religião e cofre a partir de 4 na mesa.'] };
const modosHtml = (m, trava) => `<fieldset class="modos" ${trava ? 'disabled' : ''}><legend>Tipo de jogo</legend>${Object.keys(MODOS).map(k => `<label><input type="radio" name="modo" value="${k}" ${m === k ? 'checked' : ''}><span><b>${MODOS[k][0]}</b><small>${MODOS[k][1]}</small></span></label>`).join('')}</fieldset>`;
function telaInicio(msg) {
  Musica.pede(null); vezDeJogar(false); Midia.encerra();
  sala = null; e = null; painel = null; document.body.className = 'fora'; papoOn = false; papo.hidden = true; vesteMesa('chita');
  const cod = codUrl(), salva = Rede.Anfitriao.salva();
  $('#app').innerHTML = `<main class="inicio">
   <header class="capa"><div class="leque" aria-hidden="true"><img src="${carta('rei')}" alt=""><img src="${carta('lampiao')}" alt=""><img src="${carta('rendeira')}" alt=""></div>
    <h1>Cordel do Blefe</h1><p>Minta com classe, duvide na hora certa e seja o último na mesa.</p></header>
   <form class="ficha" novalidate>
    ${msg ? `<p class="recado">${esc(msg)}</p>` : ''}
    ${cod ? `<p class="convite">Você foi convidado para a sala <b>${esc(cod)}</b></p>` : ''}
    <label class="campo">Seu nome<input id="nome" maxlength="14" autocomplete="nickname" value="${esc(perfil.nome)}" placeholder="Como a mesa vai te chamar"></label>
    <fieldset><legend>Seu personagem</legend><div class="avs">${Object.keys(AV).map(k => `<label title="${AV[k]}"><input type="radio" name="av" value="${k}" ${perfil.av === k ? 'checked' : ''}><img src="${av(k)}" alt="${AV[k]}"><span>${AV[k]}</span></label>`).join('')}</div></fieldset>
    ${cod ? `<button class="bt forte" data-a="entrar" type="submit">Entrar na sala</button><button class="bt leve" data-a="limpar" type="button">Criar ou entrar em outra sala</button>`
      : `${modosHtml(perfil.modo || 'basico')}<button class="bt forte" data-a="criar" type="submit">Criar sala</button>
         ${salva ? `<button class="bt" data-a="retomar" type="button">Retomar minha sala ${esc(salva.cod)}</button>` : ''}
         <div class="oucod"><label class="campo">Tem um código?<input id="cod" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="Ex.: K7P2QX"></label><button class="bt" data-a="cod" type="button">Entrar</button></div>`}
    <div class="linha pares"><button class="bt leve" data-a="regras" type="button">Ler as regras</button><button class="bt leve" data-a="placar" type="button">Rank geral</button>${cheiaBt('bt leve ch', 1)}</div>
   </form></main>`;
  const f = $('.ficha');
  const pega = () => { const n = $('#nome').value.trim(); if (!n) { aviso('Escreva seu nome para continuar.'); $('#nome').focus(); return false; } perfil.nome = n; perfil.av = $('input[name=av]:checked').value; if ($('input[name=modo]')) perfil.modo = $('input[name=modo]:checked').value; guarda.set('cdb-perfil', perfil); return true; };
  f.onsubmit = ev => { ev.preventDefault(); if (pega()) cod ? entrar(cod) : criar(); };
  f.onclick = ev => { const b = ev.target.closest('[data-a]'); if (!b || b.type === 'submit') return;
    if (b.dataset.a === 'regras') abreRegras();
    if (b.dataset.a === 'placar') abrePlacar();
    if (b.dataset.a === 'limpar') { history.replaceState(null, '', location.pathname + location.search); telaInicio(); }
    if (b.dataset.a === 'retomar') retomar();
    if (b.dataset.a === 'cod') { const c = $('#cod').value.trim().toUpperCase(); if (!/^[A-Z0-9]{4,8}$/.test(c)) return aviso('O código tem 6 letras e números.'); if (pega()) entrar(c); }
  };
  $('#cod') && $('#cod').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); $('[data-a=cod]').click(); } });
}
function conecta(s) {
  sala = s; e = null; ui = zeraUi(); histAll = []; histPt = -1; vistoN = 0; vistoNova = 0; cofreAntes = null; vistoChat = new Set(); ultJan = null; naoLidas = 0; painel = null;
  s.avisoLocal = m => { ui.enviado = null; aviso(m); desenha(); };
  s.aoFim = m => { sala = null; history.replaceState(null, '', location.pathname + location.search); $('#janela').close(); telaInicio(m); };
  s.ouvintes.push((n, x) => { if (sala === s) chegou(n, x); }); document.body.className = 'dentro';
  s.liga().catch(() => aviso('Não foi possível ligar a sala neste navegador.'));
}
async function criar() {
  if (!window.crypto || !crypto.subtle) return aviso('Abra o jogo por um endereço https para criar a sala.');
  const s = await Rede.Anfitriao.cria(perfil, perfil.modo); history.replaceState(null, '', '#sala=' + s.d.cod); marcaDono(s.d.cod); conecta(s);
}
const marcaDono = c => { try { sessionStorage.setItem('cdb-dono', c); } catch (x) { } };
function retomar() { const d = Rede.Anfitriao.salva(); if (!d) return telaInicio(); history.replaceState(null, '', '#sala=' + d.cod); marcaDono(d.cod); conecta(new Rede.Anfitriao(d)); }
function entrar(c) { if (!window.crypto || !crypto.subtle) return aviso('Abra o jogo por um endereço https para entrar na sala.'); history.replaceState(null, '', '#sala=' + c); conecta(new Rede.Convidado(c, perfil)); telaEspera(); }
function telaEspera() {
  const t = { sem: ['Ligando aos servidores', 'Se demorar, confira a sua internet.'], procura: ['Procurando a sala', 'Só um instante.'], nada: ['O anfitrião não respondeu', 'Confira o código e peça para ele manter o jogo aberto na tela. Continuamos tentando.'], ok: ['Entrando', 'Só um instante.'], host: ['O anfitrião está fora do ar', 'Continuamos tentando.'] }[st] || ['Entrando', ''];
  $('#app').innerHTML = `<main class="espera"><img src="${carta('verso')}" alt=""><h2>${t[0]}</h2><p>${t[1]}</p><button class="bt leve" id="desiste">Voltar</button></main>`;
  $('#desiste').onclick = () => { sala.fecha(); history.replaceState(null, '', location.pathname + location.search); telaInicio(); };
}

/* ================= chegada de estado ================= */
function chegou(n, s) {
  st = s;
  if (!n) return telaEspera();
  const v0 = e && e.v; e = n; Rede.Geral.daSala(n.cod, n.rank);
  if (n.v !== v0) prazoFim = n.resta ? Date.now() + n.resta : 0;
  if (n.fila && n.v !== v0) filaFim = Date.now() + n.fila.resta;
  const g = n.jogo;
  if (histPt !== n.partida) { vistoNova = g && g.nova && g.hist.length > 6 ? g.nova.n : 0; histAll = []; histPt = n.partida; vistoN = g && g.hist.length ? (g.hist.length > 6 ? g.hist[g.hist.length - 1].n : 0) : 0; }
  if (g) {
    const ult = histAll.length ? histAll[histAll.length - 1].n : 0;
    const novos = g.hist.filter(h => h.n > ult); histAll.push(...novos);
    novos.filter(h => h.n > vistoN).forEach((h, i, l) => {
      if (h.t === 'inicio') {
        flash([], Textos.hist(h, g.jog), 'bom', h.pq === 'venc' ? 'Começa!' : 'Sorteio!');
        const m = g.jog.find(j => j.id === n.eu), c = m && m.cordao;
        if (c) flash([], '', 'lem f-' + c, `${LADO[c]}<strong>Você é ${NC[c]}</strong><p>Ataque quem é <b>${NC[c === 'azul' ? 'encarnado' : 'azul']}</b>. Quem é ${NC[c]} está do seu lado.</p>`, 2600);
        else if (m) flash([], '', 'lem bom', '<strong>Sem religião</strong><p>Com menos de 4 na mesa, todos se atacam.</p>', 2200);
      }
      if (h.t === 'bloqueio') flash([], '', 'quem q-bloq', cenaBloqueio(h, g), 2200);
      if (h.t === 'duvida') flash([], '', 'quem q-duv', cenaDuvida(h, l[i + 1], g, l[i + 2]), 3000);
      if (h.t === 'virou') flash([], Textos.hist(h, g.jog), 'f-' + h.c, NC[h.c]);
      if (h.t === 'perdeu') flash([h.p], Textos.hist(h, g.jog), 'ruim');
    });
    if (g.nova && g.nova.n > vistoNova) { vistoNova = g.nova.n; if (g.fase !== 'fim') flash([], '', 'nova', cenaNova(g.nova), 3000); }
    if (histAll.length) vistoN = histAll[histAll.length - 1].n;
    if (ultJan !== g.janela + '/' + n.partida) {
      ultJan = g.janela + '/' + n.partida; ui = zeraUi();
      if (g.espera.includes(n.eu) && !(g.fase === 'acao') && navigator.vibrate) try { navigator.vibrate(50); } catch (x) { }
    }
  }
  Musica.pede(trilha(g)); Midia.atualiza(sala, n);
  const eu = g && g.jog.find(j => j.id === n.eu);
  vezDeJogar(!!(g && g.fase === 'acao' && g.vez === n.eu), eu && eu.moedas >= 10 ? 'Você tem 10 moedas ou mais: o golpe é obrigatório.' : '');
  n.chat.forEach(c => { if (!vistoChat.has(c.k)) { vistoChat.add(c.k); if (v0 != null) { c0[c.k] = Date.now(); if (painel !== 'lado' && !papoOn && !c.s && c.j !== n.eu) naoLidas++; } } });
  desenha();
}
const c0 = {}; let filaFim = 0;
/* suspense do início da vez de quem tem 10 moedas ou mais até o golpe ser resolvido */
let tenso = null;
function trilha(g) {
  if (!g || g.fase === 'fim') { tenso = null; return null; }
  if (g.fase === 'acao') tenso = g.jog.find(j => j.id === g.vez).moedas >= 10 ? g.vez : null;
  return tenso && tenso === g.vez ? 'suspense' : 'baiao';
}
/* quem bloqueou e quem duvidou: rosto, nome e contra quem */
const pessoa = (id, g, cl) => { const j = g.jog.find(x => x.id === id); return `<figure class="${cl || ''} ${j.cordao ? 'c-' + j.cordao : ''}"><img src="${av(j.av)}" alt=""><figcaption>${esc(j.nome)}${id === e.eu ? ' (você)' : ''}</figcaption></figure>`; };
const nomeDe = (id, g) => esc((g.jog.find(x => x.id === id) || {}).nome);
const cenaBloqueio = (h, g) => `<div class="duelo">${pessoa(h.j, g, 'fez')}<strong>Bloqueou!</strong>${pessoa(h.a, g)}</div><p><b>${nomeDe(h.j, g)}</b> bloqueou ${h.ac === 'lacada' ? 'o' : 'a'} ${ACOES[h.ac].nome} de <b>${nomeDe(h.a, g)}</b></p><div class="prova"><img src="${carta(h.p)}" alt=""><span>Diz ter<br><b>${PAPEIS[h.p].nome}</b></span></div>`;
function cenaDuvida(h, r, g, x) {
  const ok = r && r.t === 'provou', fim = r && (ok || r.t === 'blefe'), p = h.p === 'semrei' ? 'rei' : h.p;
  return `<div class="duelo">${pessoa(h.j, g, 'fez')}<strong>Duvidou!</strong>${pessoa(h.a, g)}</div><p><b>${nomeDe(h.j, g)}</b> duvidou de <b>${nomeDe(h.a, g)}</b></p>${fim ? `<div class="prova ${ok ? 'v' : 'f'}">${h.p === 'semrei' && ok ? '' : `<img src="${carta(p)}" alt="">`}<span><b>${ok ? 'Era verdade!' : 'Era blefe!'}</b><br>${Textos.hist(r, g.jog).replace(' Era blefe.', '')}<br><b>${nomeDe(ok ? h.j : h.a, g)}</b> perde um aliado${x && x.t === 'tomou' ? ` e entrega ${Textos.moedas(x.q)}` : ''}.</span></div>` : ''}`;
}
/* só na tela do dono: a carta que voltou ao monte e a que ele comprou */
const cenaNova = x => `<strong>Carta trocada</strong><div class="troca2"><figure><img src="${carta(x.de)}" alt=""><figcaption>Voltou ao monte</figcaption></figure><b aria-hidden="true">&rarr;</b><figure class="entra"><img src="${carta(x.para)}" alt=""><figcaption>${x.de === x.para ? 'Veio a mesma' : 'Sua carta nova'}</figcaption></figure></div><p>Só você vê este aviso.</p>`;
/* bloqueios e dúvidas da jogada atual, até alguém declarar a próxima */
function disputas() { const l = []; for (let i = histAll.length - 1; i >= 0 && histAll[i].t !== 'acao' && histAll[i].t !== 'inicio'; i--) if (histAll[i].t === 'bloqueio' || histAll[i].t === 'duvida') l.unshift([histAll[i], histAll[i + 1]]); return l; }
function feitoHtml(g) {
  const l = disputas(); if (!l.length) return '';
  return `<div class="feito">${l.map(([h, r]) => `<span class="${h.t === 'duvida' ? 'duv' : 'bloq'}"><img src="${av(g.jog.find(j => j.id === h.j).av)}" alt=""><span><b>${nomeDe(h.j, g)}</b> ${h.t === 'duvida' ? `duvidou de <b>${nomeDe(h.a, g)}</b>${r && r.t === 'blefe' ? ', era blefe' : r && r.t === 'provou' ? ', era verdade' : ''}` : `bloqueou <b>${nomeDe(h.a, g)}</b> com ${PAPEIS[h.p].nome}`}</span></span>`).join('')}</div>`;
}
function flash(ps, t, cl, tit, ms) { flashFila.push({ ps, t, cl, tit, ms }); if (!flashOn) proxFlash(); }
function proxFlash() {
  const f = flashFila.shift(), el = $('#flash'); if (!f) { flashOn = false; el.className = ''; el.innerHTML = ''; return; }
  flashOn = true; el.innerHTML = `<div class="${f.cl}">${f.ps.map(p => `<img src="${carta(p)}" alt="${PAPEIS[p].nome}">`).join('')}${f.ms ? f.tit : (f.tit ? `<strong>${f.tit}</strong>` : '') + `<p>${f.t}</p>`}</div>`; el.className = 'on';
  setTimeout(proxFlash, f.ms || (flashFila.length > 2 ? 1000 : 1700));
}

/* ================= desenho ================= */
function desenha() {
  if (!e) return;
  const foco = document.activeElement && document.activeElement.id === 'msg' ? $('#msg') : null, rasc = $('#msg') ? $('#msg').value : '', pos = foco ? foco.selectionStart : 0;
  const rolH = $('.hist'), topo = rolH ? rolH.scrollTop : 0, emBaixo = !rolH || rolH.scrollHeight - rolH.scrollTop - rolH.clientHeight < 40;
  const g = e.jogo; vesteMesa(e.op.mesa);
  $('#app').innerHTML = barra() + (g ? telaMesa(g) : telaSala()); pintaPapo(g);
  const m = $('#msg'); if (m) { m.value = rasc; if (foco) { m.focus({ preventScroll: true }); m.setSelectionRange(pos, pos); } }
  const h = $('.hist'); if (h) h.scrollTop = emBaixo ? h.scrollHeight : topo;
  const c = $('#app .chat'); if (c) c.scrollTop = c.scrollHeight;
  Midia.quadro();
  relogio();
}
/* conversa no celular: folha na parte de baixo, fora do #app para o teclado não fechar quando a mesa se redesenha */
let papoOn = false;
const papo = document.createElement('section'); papo.id = 'papo'; papo.hidden = true; papo.setAttribute('aria-label', 'Conversa');
papo.innerHTML = '<header><h2>Conversa</h2><button type="button" class="bt forte" data-papo="jogar" hidden>Sua vez, jogar</button><button type="button" class="bt" data-papo="fechar">Fechar</button></header><div class="falas chat"></div><form class="fala"><input maxlength="160" autocomplete="off" enterkeyhint="send" placeholder="Escreva para a mesa" aria-label="Mensagem"><button class="bt forte">Enviar</button></form>';
document.body.append(papo);
function abrePapo(v) {
  papoOn = v; papo.hidden = !v; if (v) { painel = null; naoLidas = 0; } else papo.querySelector('input').blur();
  if (e && sala) desenha(); if (v) papo.querySelector('input').focus({ preventScroll: true });
}
function pintaPapo(g) {
  if (!papoOn) return;
  const f = papo.querySelector('.falas'), h = falasHtml(); if (f.dataset.h !== h) { f.innerHTML = h; f.dataset.h = h; f.scrollTop = f.scrollHeight; }
  papo.querySelector('[data-papo=jogar]').hidden = !(g && (g.espera.includes(e.eu) && !ui.enviado || e.fila && e.fila.r[e.eu] === undefined));
}
papo.addEventListener('click', ev => { if (ev.target.closest('[data-papo]')) abrePapo(false); });
papo.addEventListener('keydown', ev => { if (ev.key === 'Escape') abrePapo(false); });
/* o teclado do celular cobre a parte de baixo: a folha sobe junto */
if (window.visualViewport) { const vv = window.visualViewport, sobe = () => { papo.style.setProperty('--tec', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px'); papo.style.setProperty('--alt', Math.round(vv.height) + 'px'); const f = papo.querySelector('.falas'); f.scrollTop = f.scrollHeight; }; vv.addEventListener('resize', sobe); vv.addEventListener('scroll', sobe); sobe(); }
function barra() {
  const s = { ok: 'Conectado', sem: 'Sem conexão', host: 'Anfitrião fora do ar' }[st] || 'Ligando';
  return `<header class="topo"><b class="marca">Cordel do Blefe</b><button class="cod" data-a="convite" title="Convidar">Sala ${esc(e.cod)}</button><span class="st ${st}" title="${s}">${st === 'ok' ? '' : s}</span><nav>${e.jogo ? `<span class="so-pc">${midiaBt('cam')}${midiaBt('mic')}</span>` : ''}<span class="so-pc">${cheiaBt('mid')}</span>
   <button data-a="papo" class="so-cel conv" aria-expanded="${papoOn}">Conversa${naoLidas ? `<i>${naoLidas > 9 ? '9+' : naoLidas}</i>` : ''}</button><button data-a="som" aria-pressed="${Musica.ligado()}">${Musica.ligado() ? 'Som ligado' : 'Som mudo'}</button><button data-a="placar">Placar</button><button data-a="regras">Regras</button><button data-a="sair">Sair</button></nav></header>`;
}
const falasHtml = () => e.chat.map(c => c.s ? `<p class="sis">${esc(c.m)}</p>` : `<p><b>${esc(c.n)}</b> ${esc(c.m)}</p>`).join('') || '<p class="sis">Provoque a mesa por aqui.</p>';
const chatHtml = () => `<div class="chat">${falasHtml()}</div><form class="fala"><input id="msg" maxlength="160" autocomplete="off" placeholder="Escreva para a mesa" aria-label="Mensagem"><button class="bt">Enviar</button></form>`;
function convite() {
  const l = linkSala(e.cod);
  return `<div class="convidar"><h2>Convide a turma</h2><p>Quem abrir o link escolhe o personagem e já senta à mesa. O código é <b class="grande">${esc(e.cod)}</b></p>
   <input readonly value="${esc(l)}" aria-label="Link da sala"><div class="linha"><a class="bt zap" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Bora jogar Cordel do Blefe? Entre na minha mesa: ' + l)}">Enviar no WhatsApp</a><button class="bt" data-a="copiar">Copiar link</button></div><div class="qr">${qr(l)}</div></div>`;
}
function qr(t) { try { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (x) { return ''; } }
const selNivel = (id, v) => `<select data-nivel="${id}" aria-label="Nível do bot">${Object.keys(Bots.NIVEIS).map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${Bots.NIVEIS[k].nome}</option>`).join('')}</select>`;
function listaJog() {
  return `<ul class="gente">${e.jog.map(j => `<li class="${j.on ? '' : 'off'}"><span class="rt">${rosto(j.id, j.av)}${voz(j.id)}</span><div><b>${esc(j.nome)}</b><small>${j.id === e.dono ? 'Anfitrião' : j.bot ? 'Bot' : j.on ? 'Na sala' : 'Fora do ar'}${j.id === e.eu ? ', você' : ''}</small></div>${j.bot ? (sala.souDono ? selNivel(j.id, j.nivel) : `<small>${Bots.NIVEIS[j.nivel].nome}</small>`) : ''}${sala.souDono && j.id !== e.eu ? `<button class="x" data-tirar="${j.id}" aria-label="Tirar ${esc(j.nome)}">Tirar</button>` : ''}</li>`).join('')}</ul>`;
}
function quemAbre() { const j = e.jog.find(x => x.id === e.prox); return j ? `${esc(j.nome)} venceu a última e abre a próxima partida.` : 'Quem abre a próxima partida será sorteado.'; }
function telaSala() {
  const d = sala.souDono, o = e.op;
  const chave = (k, t, s) => `<label class="op"><input type="checkbox" data-op="${k}" ${o[k] ? 'checked' : ''} ${d ? '' : 'disabled'}><span><b>${t}</b><small>${s}</small></span></label>`;
  return `<main class="sala"><section class="papel">${convite()}</section>
  <section class="papel"><h2>Na mesa <small>${e.jog.length} de ${o.modo === 'basico' ? 6 : 10}</small></h2>${listaJog()}<div class="linha">${midiaBt('cam', 1)}${midiaBt('mic', 1)}${cheiaBt('bt ch', 1)}</div><p class="dica">${quemAbre()}</p><p class="avrel ${e.jog.length >= 4 ? 'tem' : ''}">${e.jog.length >= 4 ? `${LADO.azul}${LADO.encarnado}<span><b>Com religião:</b> Azul contra Encarnado.</span>` : '<span><b>Sem religião:</b> com menos de 4 na mesa, todos se atacam. Inclua um bot para chegar a 4.</span>'}</p>
   ${d ? `<div class="linha bots"><span>Incluir bot</span>${Object.keys(Bots.NIVEIS).map(k => `<button class="bt" data-bot="${k}">${Bots.NIVEIS[k].nome}</button>`).join('')}</div>
   <button class="bt forte" data-a="comecar" ${e.jog.length < 2 ? 'disabled' : ''}>Começar partida</button>${e.jog.length < 2 ? '<p class="dica">Convide alguém ou inclua um bot para começar.</p>' : ''}` : '<p class="dica">O anfitrião começa a partida quando todos estiverem prontos.</p>'}</section>
  <section class="papel"><h2>Regras da mesa</h2>${modosHtml(o.modo, !d)}${mesasHtml(!d)}${o.modo === 'basico' ? '' : chave('mascarado', PAPEIS.mascarado.nome + ' no lugar d' + Textos.oa('poeta'), 'Pode espiar a carta de um adversário')}${chave('conversa', 'Bots conversam', 'Eles comentam as jogadas e respondem no chat')}
   <label class="op"><span><b>Tempo por decisão</b><small>Ao acabar, o jogo decide sozinho</small></span><select data-op="tempo" ${d ? '' : 'disabled'}>${[[20, '20 s'], [40, '40 s'], [90, '90 s'], [0, 'Sem limite']].map(x => `<option value="${x[0]}" ${o.tempo === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label>
   ${d ? `<button class="bt leve" data-a="ia">Fala dos bots com IA: ${sala.ia ? 'ligada' : 'desligada'}</button>` : ''}${avisoHtml()}</section>
  <section class="papel conversa"><h2>Conversa</h2>${chatHtml()}</section></main>`;
}

/* ---- mesa ---- */
function lugares(n) { // posições em volta da mesa, no sentido horário a partir da esquerda de quem joga
  const r = []; if (n === 1) return [[50, 0]];
  if (n >= 6) { // mesa cheia: dois de cada lado e o resto na cabeceira
    const t = n - 4; r.push([12.5, 100], [12.5, 54]);
    for (let i = 0; i < t; i++) r.push([n === 6 ? 30 + 40 * i : 11 + 78 * i / (t - 1), 0]);
    r.push([87.5, 54], [87.5, 100]);
    if (n === 7 || n === 6) { r[1][1] = r[r.length - 2][1] = 50; }
    return r;
  }
  const a0 = n <= 3 ? 168 : 146, a1 = n <= 3 ? 372 : 394;
  for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), q = .62; r.push([50 + 41 * Math.sign(c) * Math.pow(Math.abs(c), q), 50 + 36 * Math.sign(s) * Math.pow(Math.abs(s), q)]); }
  return r;
}
/* símbolo de cada lado, para reconhecer também sem depender da cor: lua no Azul, sol no Encarnado */
const LADO = { azul: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A9 9 0 1 1 10.5 3a7.2 7.2 0 0 0 9.5 11.5Z" fill="#fff"/></svg>', encarnado: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#fff"/><path d="M12 1.5v3.6M12 18.9v3.6M1.5 12h3.6M18.9 12h3.6M4.6 4.6l2.5 2.5M16.9 16.9l2.5 2.5M19.4 4.6l-2.5 2.5M7.1 16.9l-2.5 2.5" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/></svg>' };
const fita = c => `<em class="fita">${LADO[c]}<span>${NC[c]}</span></em>`;
const ladosHtml = g => { if (!g.op.reforma) return g.fase === 'fim' ? '' : '<p class="livre">Sem religião: todos se atacam</p>'; const v = g.jog.filter(j => j.vivo), q = c => v.filter(j => j.cordao === c).length, a = q('azul'), n = q('encarnado');
  return `<div class="lados" title="Jogadores vivos em cada lado"><span class="l-azul">${LADO.azul}<b>${a}</b><small>Azul</small></span><span class="l-encarnado">${LADO.encarnado}<b>${n}</b><small>Encarnado</small></span></div>${g.fase !== 'fim' && (!a || !n) ? '<p class="livre">Todos do mesmo lado: vale atacar qualquer um</p>' : ''}`; };
/* moedas de cada jogador, desenhadas uma a uma na mesa (até 12; o número mostra o total) */
const pilha = n => n ? `<span class="pilha" aria-hidden="true">${'<i></i>'.repeat(Math.min(n, 12))}</span>` : '';
const NC = { azul: 'Azul', encarnado: 'Encarnado' };
/* balão de quadrinho sobre quem escreveu; textos maiores ficam mais tempo */
const duraFala = t => 5000 + Math.min(5000, t.length * 60);
function balao(id) {
  const c = [...e.chat].reverse().find(x => x.j === id && c0[x.k]); if (!c) return '';
  const passou = Date.now() - c0[c.k], fim = c0[c.k] + duraFala(c.m);
  return Date.now() < fim ? `<q class="bal ${passou < 350 ? 'novo' : ''}" data-fim="${fim}"><span>${esc(c.m)}</span></q>` : '';
}
function selo(id, g) {
  const p = g.pend, d = g.fase === 'fim' ? null : disputas().reverse().find(x => x[0].j === id);
  if (d) return d[0].t === 'duvida' ? '<span class="selo duv">Duvidou</span>' : `<span class="selo bloq"><img src="${carta(d[0].p)}" alt="">Bloqueou</span>`;
  if (!p) return '';
  if (p.ator === id && p.papel && p.papel !== 'semrei') return `<span class="selo"><img src="${carta(p.papel)}" alt="">${PAPEIS[p.papel].titulo}?</span>`;
  if (p.alvo === id) return '<span class="selo alvo">Alvo</span>';
  return '';
}
function classes(j, g) {
  const m = e.jog.find(x => x.id === j.id);
  return [j.vivo ? '' : 'morto', g.vez === j.id && g.fase !== 'fim' ? 'vez' : '', g.espera.includes(j.id) ? 'pensa' : '', j.vivo && j.moedas >= 10 && g.fase !== 'fim' ? 'golpe' : '', j.cordao ? 'c-' + j.cordao : '', m && !m.on && !j.bot ? 'off' : '', j.id === g.vencedor ? 'venceu' : ''].join(' ');
}
const mini = (j) => j.cartas.map(c => `<img class="${c.fora ? 'fora' : ''}" src="${carta(c.p || 'verso')}" alt="${c.p ? PAPEIS[c.p].nome + (c.fora ? ' revelado' : '') : 'carta oculta'}">`).join('');
function telaMesa(g) {
  const i0 = g.jog.findIndex(j => j.id === e.eu), ord = i0 < 0 ? g.jog : g.jog.slice(i0 + 1).concat(g.jog.slice(0, i0)), pos = lugares(ord.length), eu = g.jog[i0];
  const alvos = ui.ac && g.acoes && g.acoes[ui.ac] && g.acoes[ui.ac].alvos || [];
  let k = g.jog.findIndex(j => j.id === g.vez), prox = null; for (let t = 1; t <= g.jog.length; t++) { const j = g.jog[(k + t) % g.jog.length]; if (j.vivo) { prox = j; break; } }
  const falta = g.espera.filter(x => x !== e.eu).map(x => g.jog.find(j => j.id === x).nome);
  return `<div class="jogo ${painel === 'lado' ? 'aberto' : ''} ${g.fase === 'fim' ? 'acabou' : g.fase === 'troca' && g.vez === e.eu ? 'trocando' : ''}">
  <main class="area">
   <div class="faixa so-cel"><button class="ultima" data-a="lado"><u>Jogadas</u> ${histAll.length ? Textos.hist(histAll[histAll.length - 1], g.jog) : ''}</button>${midiaBt('cam')}${midiaBt('mic')}${cheiaBt('mid')}</div>
   <div class="mesa n${ord.length}"><div class="pano"></div>
    ${e.fila ? filaHtml(g) : ''}<div class="centro"><div class="montes"><span class="monte" title="Cartas no monte"><img src="${carta('verso')}" alt="Monte"><b>${g.monte}</b></span>${g.op.reforma ? bau(g.cofre) : ''}</div>
     <div class="diz">${ladosHtml(g)}<p class="sit">${situacao(g)}</p>${g.fase === 'fim' ? '' : `<p class="sub">${falta.length ? 'Aguardando ' + esc(falta.length > 3 ? falta.length + ' jogadores' : falta.join(', ')) : 'Aguardando você'}<br>Próximo: ${esc(prox ? prox.nome : '')}</p>`}</div></div>
    ${ord.map((j, i) => `<button class="lugar ${pos[i][1] < 30 ? 'alto' : ''} ${pos[i][0] < 30 ? 'esq' : pos[i][0] > 70 ? 'dir' : ''} ${classes(j, g)} ${alvos.includes(j.id) ? 'mira' : ''}" style="--x:${pos[i][0].toFixed(1)}%;--y:${pos[i][1].toFixed(1)}%" ${alvos.includes(j.id) ? `data-alvo="${j.id}"` : 'tabindex="-1"'}>
      <span class="ret">${rosto(j.id, j.av)}${voz(j.id)}${j.cordao ? fita(j.cordao) : ''}</span><span class="info"><b>${esc(j.nome)}</b><span class="din">${moeda}<b>${j.moedas}</b></span></span><span class="maos">${mini(j)}${j.vivo ? pilha(j.moedas) : ''}</span>
      ${j.vivo && j.moedas >= 10 && g.fase !== 'fim' ? '<span class="obriga">Golpe obrigatório</span>' : ''}${selo(j.id, g)}${balao(j.id)}</button>`).join('')}
   </div>
   ${eu ? `<section class="eu ${classes(eu, g)}"><div class="ret">${rosto(eu.id, eu.av)}${voz(eu.id)}${balao(eu.id)}${eu.cordao ? fita(eu.cordao) : ''}</div>
     <div class="dados"><b>${esc(eu.nome)}</b><span class="din">${moeda}<b>${eu.moedas}</b></span>${eu.vivo ? pilha(eu.moedas) : ''}${eu.vivo && eu.moedas >= 10 && g.fase !== 'fim' ? '<span class="obriga">Golpe obrigatório</span>' : ''}${eu.vivo ? '' : '<small>Fora da partida</small>'}</div>
     <div class="mao">${eu.cartas.map((c, i) => { const cl = !c.fora && g.espera.includes(e.eu) && !ui.enviado && (g.fase === 'perde' || g.fase === 'mostra'), vb = !c.fora && viradas.includes(i);
       return `<div class="cx"><button class="crt ${c.fora ? 'fora' : ''} ${cl ? 'pede' : ''}" ${c.fora ? `data-ver="${c.p}"` : cl && !vb ? `data-carta="${i}"` : `data-vira="${i}" title="${vb ? 'Mostrar a carta' : 'Virar a carta para baixo'}"`}><img src="${carta(vb ? null : c.p)}" alt="${vb ? 'Carta virada para baixo' : PAPEIS[c.p].nome}">${c.fora ? '<i>Perdida</i>' : vb ? tampada : funcao(c.p)}</button>${vb ? '' : info(c.p)}</div>`; }).join('')}</div>${selo(eu.id, g)}</section>` : '<section class="eu"><p>Você está assistindo. No fim desta partida, escolha se joga a próxima.</p></section>'}
   <section class="doca"><div class="tempo"><i></i></div>${g.fase === 'fim' ? '' : feitoHtml(g)}${doca(g, eu)}</section>
  </main>
  <aside class="lado"><header><h2>Jogadas</h2><button class="bt so-cel" data-a="lado">Fechar</button></header>
   <ol class="hist">${histLista(g)}</ol><h2>Conversa</h2>${chatHtml()}</aside></div>`;
}
/* fila da nova partida: um boneco por pessoa, verde joga, vermelho não joga, branco ainda não respondeu */
const boneco = '<svg viewBox="0 0 60 78" aria-hidden="true"><path d="M30 34C12 34 7 47 7 62V73H53V62C53 47 48 34 30 34Z"/><circle cx="30" cy="19" r="14.5"/></svg>';
function filaHtml(g) {
  const r = e.fila.r, meu = r[e.eu], falta = e.jog.filter(j => r[j.id] === undefined).length, abre = e.jog.find(j => j.id === e.prox && r[j.id] !== false);
  return `<section class="fila" aria-label="Fila da nova partida"><h3>${situacao(g)}</h3>
   <p class="filaq">${e.fila.ok ? 'Todos responderam.' : `Jogar de novo? ${falta === 1 ? 'Falta 1 resposta' : `Faltam ${falta} respostas`}, <b class="filat"></b>`}</p>
   <div class="bons">${e.jog.map(j => { const v = r[j.id], c = v === true ? 'sim' : v === false ? 'nao' : 'nada'; return `<div class="bon ${c}">${boneco}<b>${esc(j.nome)}</b><small>${v === true ? (j.bot ? 'Bot, joga' : 'Joga') : v === false ? 'Não joga' : 'Esperando'}</small>${balao(j.id)}</div>`; }).join('')}</div>
   <div class="resp"><button class="bt f-sim ${meu === true ? 'escolhi' : ''}" data-denovo="1" aria-pressed="${meu === true}">Jogar de novo</button><button class="bt f-nao ${meu === false ? 'escolhi' : ''}" data-denovo="0" aria-pressed="${meu === false}">Não jogar</button></div>
   <p class="filad">${abre ? `${esc(abre.nome)} venceu e abre a próxima.` : 'Quem abre a próxima será sorteado.'} Quem não responder a tempo só assiste.</p></section>`;
}
function histLista(g) {
  let r = null, s = '';
  histAll.forEach(h => { if (h.r !== r) { r = h.r; s += `<li class="rod">Rodada ${r}</li>`; } s += `<li class="h-${h.t}">${h.p && PAPEIS[h.p] ? `<img src="${carta(h.p)}" alt="">` : ''}<span>${Textos.hist(h, g.jog)}</span></li>`; });
  return s;
}
/* baú do cofre: aberto, com uma moeda desenhada para cada moeda guardada (até 18; o número mostra o total) */
let cofreAntes = null;
function bau(n) {
  const subiu = cofreAntes !== null && n > cofreAntes, de = cofreAntes || 0; cofreAntes = n;
  const novo = subiu ? de : Infinity, filas = [[24, 7], [31, 6], [38, 5]], P = [];
  filas.forEach((f, l) => { for (let k = 0; k < f[1]; k++) P.push([f[0] + 12 * k, 50 - l * 8]); });
  // enche do meio para os lados, para o monte crescer como um montinho
  const ordem = P.map((p, k) => [p, (Math.abs(p[0] - 60) + (50 - p[1]) * 2.6), k]).sort((a, b) => a[1] - b[1]).map(x => x[0]).slice(0, Math.min(n, 18));
  const moedas = ordem.map((p, k) => ({ p, novo: k >= novo })).sort((a, b) => a.p[1] - b.p[1]).map(m => `<g transform="translate(${m.p[0]},${m.p[1]})"><g ${m.novo ? 'class="cai"' : ''}><circle r="8.4" fill="#f4c63f" stroke="#17131f" stroke-width="2.4"/><path d="M0-4.8L1.5-1.6 4.8-1.4 2.3.9 3.1 4.3 0 2.5-3.1 4.3-2.3.9-4.8-1.4-1.5-1.6Z" fill="#17131f"/></g></g>`).join('');
  return `<span class="bau ${n ? '' : 'vazio'}" title="Cofre: ${n} ${n === 1 ? 'moeda' : 'moedas'}"><svg viewBox="0 0 120 98" role="img" aria-label="Cofre com ${n} ${n === 1 ? 'moeda' : 'moedas'}">
   <path d="M14 46V24Q14 5 34 5H86Q106 5 106 24V46Z" fill="#7a3d1c" stroke="#17131f" stroke-width="4"/><path d="M22 46V27Q22 13 36 13H84Q98 13 98 27V46Z" fill="#3a1a12"/>
   <path d="M36 5V13M84 5V13" stroke="#f4c63f" stroke-width="6"/><path d="M12 44H108V60H12Z" fill="#241016"/>${moedas}
   <path d="M8 54H112L107 94H13Z" fill="#a65a28" stroke="#17131f" stroke-width="4" stroke-linejoin="round"/><path d="M11 67H109M13 81H107" stroke="#7a3d1c" stroke-width="2.6"/>
   <path d="M27 54L30 94H40L38 54ZM93 54L90 94H80L82 54Z" fill="#f4c63f" stroke="#17131f" stroke-width="2.6"/><path d="M48 58H72V76Q72 86 60 86T48 76Z" fill="#fff4dc" stroke="#17131f" stroke-width="3"/>
   <text x="60" y="78" text-anchor="middle" font-family="Rakkas,Georgia,serif" font-size="${n > 9 ? 19 : 22}" fill="#17131f">${n}</text></svg><small>Cofre</small></span>`;
}
function situacao(g) {
  const p = g.pend, N = id => esc((g.jog.find(j => j.id === id) || {}).nome);
  if (g.fase === 'fim') return `${N(g.vencedor)} venceu!`;
  if (g.fase === 'acao') return g.vez === e.eu ? 'Sua vez' : `Vez de ${N(g.vez)}`;
  const ac = ACOES[p.ac].nome + (p.alvo ? ' em ' + N(p.alvo) : '');
  switch (g.fase) {
    case 'duvida': return p.papel === 'semrei' ? `${N(p.ator)} diz ${pa('semrei')}: ${ac}` : `${N(p.ator)} diz ter ${pa(p.papel)}: ${ac}`;
    case 'bloqueio': return `${N(p.ator)}: ${ac}. Alguém bloqueia?`;
    case 'duvidaBloq': return `${N(p.bloq.j)} bloqueia com ${pa(p.bloq.p)}`;
    case 'perde': return `${N(p.perde.j)} vai perder um aliado`;
    case 'troca': return `${N(p.ator)} está trocando cartas`;
    case 'mostra': return `${N(p.alvo)} escolhe a carta para mostrar`;
    case 'espia': return `${N(p.ator)} está espiando uma carta`;
  }
  return '';
}
function doca(g, eu) {
  if (g.fase === 'fim') return `<h3>${g.vencedor === e.eu ? 'Você venceu!' : 'Fim de partida'}</h3>${placarHtml()}<div class="resp"><button class="bt" data-a="placar">Rank geral</button>${sala.souDono ? '<button class="bt" data-a="voltasala">Voltar à sala</button>' : ''}</div>`;
  if (!eu || !eu.vivo) return '<p class="dica">Acompanhe a mesa até a próxima partida.</p>';
  if (!g.espera.includes(e.eu)) return `<p class="dica">${g.fase === 'espia' && g.mostrei != null && !discreto() ? 'Você mostrou ' + pa(eu.cartas[g.mostrei].p) + '. Aguarde a decisão.' : 'Aguardando a mesa.'}</p>`;
  if (ui.enviado) return '<p class="dica">Jogada enviada.</p>';
  const tenho = p => eu.cartas.some(c => !c.fora && c.p === p), p = g.pend, N = id => esc(g.jog.find(j => j.id === id).nome);
  switch (g.fase) {
    case 'acao': {
      if (ui.ac) { const a = g.acoes[ui.ac]; return `<h3>${ACOES[ui.ac].nome}: escolha o alvo</h3><div class="resp">${a.alvos.map(id => { const j = g.jog.find(x => x.id === id); return `<button class="bt" data-alvo="${id}">${esc(j.nome)} ${moeda}${j.moedas}</button>`; }).join('')}<button class="bt leve" data-a="cancela">Voltar</button></div>`; }
      return `<h3>${eu.moedas >= 10 ? 'Você tem 10 moedas ou mais: dê o golpe' : 'Sua vez, escolha a jogada'}</h3><div class="acoes">${Object.keys(g.acoes).map(k => { const a = g.acoes[k], A = ACOES[k], r = A.papel && A.papel !== 'semrei' ? A.papel : null, meu = r ? tenho(r) : k === 'raspar' && !tenho('rei');
        return `<button class="acao ${r ? 'r-' + r : 'r-' + k} ${k === 'golpe' && eu.moedas >= 10 ? 'brilha' : ''}" data-ac="${k}" ${a.nao ? `disabled title="${esc(a.nao)}"` : ''}>${r ? `<img src="${carta(r)}" alt="">` : ''}<span><b>${A.nome}</b><small>${CURTO[k]}</small></span>${A.custo ? `<u>${A.custo}</u>` : ''}${A.papel && !discreto() ? `<i class="${meu ? 'sim' : 'nao'}">${meu ? 'Verdade' : 'Blefe'}</i>` : ''}</button>`; }).join('')}</div>`;
    }
    case 'duvida': case 'bloqueio': case 'duvidaBloq': {
      const bl = (g.posso || []).map(r => `<button class="bt bloq" data-bloq="${r}"><img src="${carta(r)}" alt="">Bloquear com ${PAPEIS[r].nome}${discreto() ? '' : `<small>${tenho(r) ? 'você tem' : 'blefe'}</small>`}</button>`).join('');
      return `<h3>${situacao(g)}</h3><div class="resp">${g.fase !== 'bloqueio' ? '<button class="bt perigo" data-r="duvidar">Duvidar</button>' : ''}${bl}<button class="bt" data-r="passar">Deixar passar</button></div>`;
    }
    case 'perde': return '<h3>Você perde um aliado. Toque na carta que vai revelar.</h3>';
    case 'mostra': return `<h3>${N(p.ator)} quer espiar. Toque na carta que vai mostrar.</h3>`;
    case 'espia': return `<h3>Carta de ${N(p.alvo)}</h3><div class="troca uma"><div class="cx">${discreto() && !ui.vistas.includes(0) ? `<button class="crt" data-espia-op="0"><img src="${carta(null)}" alt="Carta virada para baixo">${tampada}</button>` : `<span class="crt"><img src="${carta(g.vista)}" alt="${PAPEIS[g.vista].nome}">${funcao(g.vista)}</span>${info(g.vista)}`}</div></div><div class="resp"><button class="bt" data-esp="0">Deixar com ele</button><button class="bt perigo" data-esp="1">Mandar trocar</button></div>`;
    case 'troca': { const q = eu.cartas.filter(c => !c.fora).length;
      return `<h3>Escolha ${q === 1 ? 'a carta com que fica' : 'as 2 cartas com que fica'}</h3><div class="troca">${g.opcoes.map((c, i) => { const vb = discreto() && !ui.vistas.includes(i); return `<div class="cx"><button class="crt ${ui.sel.includes(i) ? 'sel' : ''}" ${vb ? `data-espia-op="${i}"` : `data-op-carta="${i}"`} aria-pressed="${ui.sel.includes(i)}"><img src="${carta(vb ? null : c)}" alt="${vb ? 'Carta virada para baixo' : PAPEIS[c].nome}">${vb ? tampada : funcao(c)}</button>${vb ? '' : info(c)}</div>`; }).join('')}</div><div class="resp"><button class="bt forte" data-a="trocar" ${ui.sel.length === q ? '' : 'disabled'}>Confirmar</button></div>`; }
  }
  return '';
}
function placarHtml() {
  const l = Object.values(e.rank).sort((a, b) => b.max - a.max || b.v - a.v || b.seq - a.seq);
  if (!l.length) return '<p class="dica">Nenhuma partida terminada nesta sala ainda.</p>';
  return `<table class="placar"><tr><th>Jogador</th><th>Vitórias</th><th>Seguidas agora</th><th>Recorde seguido</th></tr>${l.map(r => `<tr><td><img src="${av(r.av)}" alt="">${esc(r.nome)}</td><td>${r.v}</td><td>${r.seq}</td><td><b>${r.max}</b></td></tr>`).join('')}</table>`;
}
/* soma das vitórias de todas as salas */
function geralHtml() {
  const l = Rede.Geral.lista(); let pos = 0, ant = -1;
  if (!l.length) return '<p class="dica">O rank geral começa na primeira partida terminada.</p>';
  return `<table class="placar geral"><tr><th>Jogador</th><th>Vitórias</th><th>Partidas</th><th>Aproveitamento</th></tr>${l.slice(0, 50).map((r, i) => { if (r.v !== ant) { pos = i + 1; ant = r.v; } return `<tr class="${r.v && pos <= 3 ? 'p' + pos : ''}"><td><i>${pos}º</i><img src="${av(AV[r.av] ? r.av : Object.keys(AV)[0])}" alt="">${esc(r.nome)}</td><td><b>${r.v}</b></td><td>${r.p}</td><td>${Math.round(100 * r.v / r.p)}%</td></tr>`; }).join('')}</table>
   <p class="dica">Soma todas as salas, sem os bots. A soma é pelo nome, então use sempre o mesmo.</p>`;
}
const abrePlacar = () => abre('Placar', (sala && e ? `<h2>Nesta sala</h2>${placarHtml()}` : '') + `<h2>Rank geral</h2>${geralHtml()}`);
function relogio() {
  const ft = $('.filat'); if (ft) { const s = Math.max(0, Math.ceil((filaFim - Date.now()) / 1000)); ft.textContent = s + ' s'; ft.classList.toggle('fim', s <= 8); }
  const i = $('.tempo i'); if (!i || !e || !e.op.tempo) return;
  const r = prazoFim ? Math.max(0, prazoFim - Date.now()) / (e.op.tempo * 1000) : 0;
  i.style.transform = `scaleX(${Math.min(1, r)})`; i.classList.toggle('fim', r < .25);
}
setInterval(relogio, 250);

/* ================= janelas ================= */
function abre(t, h, f) { const d = $('#janela'); d.innerHTML = `<header><h2>${t}</h2><button class="bt" data-fecha>Fechar</button></header><div class="corpo">${h}</div>`; if (!d.open) d.showModal(); d.onclick = ev => { if (ev.target === d || ev.target.closest('[data-fecha]')) d.close(); else f && f(ev); }; }
const abreRegras = () => abre('Regras', `<div class="regras">${Textos.regras()}</div>`);
function abreIA() {
  const c = sala.ia || { prov: 'gemini', modelo: '', chave: '' };
  abre('Fala dos bots com IA', `<p>Sem IA, os bots usam falas prontas. Com uma chave de API sua, eles inventam as falas e respondem ao que a mesa escreve. A IA cuida só da conversa: as jogadas seguem o nível do bot.</p>
   <label class="campo">Provedor<select id="ia-p">${Object.keys(Bots.PROVEDORES).map(k => `<option value="${k}" ${c.prov === k ? 'selected' : ''}>${Bots.PROVEDORES[k].nome}</option>`).join('')}</select></label>
   <label class="campo">Modelo<input id="ia-m" value="${esc(c.modelo || Bots.PROVEDORES[c.prov].modelo)}"></label>
   <label class="campo">Chave de API<input id="ia-c" type="password" autocomplete="off" value="${esc(c.chave)}"></label>
   <p class="dica">A chave fica só neste navegador e vai direto ao provedor. Os outros jogadores não a recebem. O uso é cobrado na sua conta do provedor.</p>
   ${sala.iaErro && sala.iaErro !== 'ok' ? `<p class="recado">${esc(sala.iaErro)}</p>` : ''}
   <div class="linha"><button class="bt forte" data-ia="1">Salvar</button><button class="bt" data-ia="0">Desligar IA</button></div>`, ev => {
    const b = ev.target.closest('[data-ia]'); if (!b) return;
    const chave = $('#ia-c').value.trim(); if (b.dataset.ia === '1' && !chave) return aviso('Cole a chave de API.');
    sala.enviar({ t: 'ia', ia: b.dataset.ia === '1' ? { prov: $('#ia-p').value, modelo: $('#ia-m').value.trim() || Bots.PROVEDORES[$('#ia-p').value].modelo, chave } : null }); $('#janela').close();
  });
  $('#ia-p').onchange = ev => { $('#ia-m').value = Bots.PROVEDORES[ev.target.value].modelo; };
}
async function copiar() { const l = linkSala(e.cod); try { await navigator.clipboard.writeText(l); aviso('Link copiado.'); } catch (x) { const i = $('.convidar input'); if (i) { i.select(); try { document.execCommand('copy'); aviso('Link copiado.'); } catch (y) { aviso('Selecione o link e copie.'); } } } }
function sairSala() {
  const d = sala.souDono;
  abre('Sair da sala', `<p>${d ? 'Você é o anfitrião. Ao encerrar, a sala fecha para todos e o placar é apagado.' : e.jogo && e.jogo.fase !== 'fim' ? 'Um bot assume o seu lugar até o fim da partida.' : 'Você pode voltar depois pelo mesmo link.'}</p><div class="linha"><button class="bt perigo" data-ok>${d ? 'Encerrar sala' : 'Sair'}</button></div>`, async ev => {
    if (!ev.target.closest('[data-ok]')) return;
    $('#janela').close(); const s = sala; sala = null; if (s.souDono) s.encerra(); else await s.sair();
    try { sessionStorage.removeItem('cdb-dono'); } catch (x) { }
    history.replaceState(null, '', location.pathname + location.search); telaInicio();
  });
}
function joga(j) { ui.enviado = true; const g = e.jogo; sala.enviar({ t: 'jogada', w: g.janela, pt: e.partida, j }); if (sala && ui.enviado) desenha(); }

/* ================= eventos ================= */
document.addEventListener('click', ev => {
  if (!sala || !e) return;
  const b = ev.target.closest('button,a'); if (!b || b.disabled) return; const D = b.dataset, g = e.jogo;
  if (D.mid) { Midia.alterna(D.mid).then(m => { if (m) aviso(m); if (sala && e) desenha(); }); return; }
  if (D.ac) { const a = g.acoes[D.ac]; if (a.alvos) { if (a.alvos.length === 1) return joga({ t: 'acao', ac: D.ac, alvo: a.alvos[0] }); ui.ac = D.ac; return desenha(); } return joga({ t: 'acao', ac: D.ac }); }
  if (D.alvo && ui.ac) return joga({ t: 'acao', ac: ui.ac, alvo: D.alvo });
  if (D.r) return joga({ t: D.r });
  if (D.bloq) return joga({ t: 'bloquear', p: D.bloq });
  if (D.vira) return vira(+D.vira);
  if (D.espiaOp) { ui.vistas.push(+D.espiaOp); return desenha(); }
  if (D.carta) return joga({ t: g.fase === 'perde' ? 'perder' : 'mostrar', i: +D.carta });
  if (D.esp) return joga({ t: 'decidir', troca: D.esp === '1' });
  if (D.opCarta) { const i = +D.opCarta, q = g.jog.find(j => j.id === e.eu).cartas.filter(c => !c.fora).length; if (ui.sel.includes(i)) ui.sel = ui.sel.filter(x => x !== i); else { ui.sel.push(i); if (ui.sel.length > q) ui.sel.shift(); } return desenha(); }
  if (D.ver) return abre('Carta ' + PAPEIS[D.ver].nome, Textos.ficha(D.ver, g ? g.op : e.op));
  if (D.denovo) { const v = D.denovo === '1'; if (e.fila) e.fila.r[e.eu] = v; sala.enviar({ t: 'denovo', v, pt: e.partida }); return desenha(); }
  if (D.bot) return sala.enviar({ t: 'bot', nivel: D.bot });
  if (D.tirar) { sala.enviar({ t: 'tirar', id: D.tirar }); if ($('#janela').open) abreConvite(); return; }
  switch (D.a) {
    case 'cancela': ui.ac = null; return desenha();
    case 'trocar': return joga({ t: 'trocar', fica: ui.sel });
    case 'comecar': return sala.enviar({ t: 'comecar' });
    case 'voltasala': return sala.enviar({ t: 'sala' });
    case 'papo': return abrePapo(!papoOn);
    case 'lado': if (papoOn) { papoOn = false; papo.hidden = true; } painel = painel === 'lado' ? null : 'lado'; naoLidas = 0; return desenha();
    case 'som': Musica.alterna(); return desenha();
    case 'regras': return abreRegras();
    case 'placar': return abrePlacar();
    case 'convite': return abreConvite();
    case 'copiar': return copiar();
    case 'ia': return abreIA();
    case 'sair': return sairSala();
  }
});
const abreConvite = () => abre('Sala ' + esc(e.cod), convite() + avisoHtml() + '<h2>Na sala</h2>' + listaJog());
document.addEventListener('change', ev => {
  if (!sala) return; const t = ev.target;
  if ('aviso' in t.dataset) { trocaAviso().finally(marcaAviso); return; }
  if (t.dataset.op) sala.enviar({ t: 'op', op: { [t.dataset.op]: t.type === 'checkbox' ? t.checked : +t.value } });
  if (t.name === 'mesa' && e) sala.enviar({ t: 'op', op: { mesa: t.value } });
  if (t.name === 'modo' && e) { sala.enviar({ t: 'op', op: { modo: t.value } }); desenha(); }
  if (t.dataset.nivel) sala.enviar({ t: 'nivel', id: t.dataset.nivel, nivel: t.value });
});
document.addEventListener('submit', ev => { if (!ev.target.matches('.fala')) return; ev.preventDefault(); const i = ev.target.querySelector('input'), m = i.value.trim(); if (!m || !sala) return; i.value = ''; sala.enviar({ t: 'chat', m }); });
document.addEventListener('visibilitychange', async () => { if (!document.hidden) limpaNotif(); if (document.hidden || !sala) return; if (sala.canal) sala.acorda(); trava(); });
async function trava() { try { if (sala && navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (x) { } }
document.addEventListener('pointerup', () => { if (!trava.ok && sala) { trava.ok = 1; trava(); } });
window.addEventListener('beforeunload', ev => { if (sala && sala.souDono && sala.emJogo()) { ev.preventDefault(); ev.returnValue = ''; } });
window.addEventListener('hashchange', () => { if (!sala) telaInicio(); });
setInterval(() => $$('.bal').forEach(q => { if (Date.now() > +q.dataset.fim) q.remove(); }), 400);

/* recarregou a página: volta direto para o lugar de antes */
const pronto = new Promise(ok => { const s = document.createElement('script'); s.src = 'midia.js?v=1'; s.onload = s.onerror = ok; document.head.append(s); });
Promise.all([Cartas.prepara(), pronto]).finally(function () {
  Midia.aoMudar = () => { if (sala && e) desenha(); };
  const c = codUrl(), d = Rede.Anfitriao.salva(), hv = guarda.get('cdb-host-vivo'); let dono = null, meu = null;
  try { dono = sessionStorage.getItem('cdb-dono'); meu = c && sessionStorage.getItem('cdb-lugar-' + c); } catch (x) { }
  if (c && d && d.cod === c && (dono === c || !(hv && hv.cod === c && Date.now() - hv.t < 6000))) return retomar();
  if (c && meu && perfil.nome) return entrar(c);
  telaInicio();
});
})();
