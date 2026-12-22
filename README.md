# Cordel do Blefe

Jogo de cartas online de blefe para 2 a 10 pessoas, no celular e no computador. O jogo, os personagens, os textos e as ilustrações são originais, com tema de xilogravura de cordel e gente do Nordeste: Rei, Lampião, Vaqueiro, Poeta, Rendeira e Mascarado.

## Publicar no GitHub Pages

1. Crie um repositório público no GitHub.
2. Envie **todo o conteúdo desta pasta** para a raiz do repositório (o `index.html` precisa ficar na raiz).
3. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
4. Depois de um ou dois minutos, o jogo abre em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Não há etapa de compilação nem servidor para instalar.

## Como jogar com a turma

1. Escreva o nome, escolha o personagem e o tipo de jogo, e toque em **Criar sala**.
   - **Básico:** 2 a 6 jogadores, 5 aliados.
   - **Completo:** 2 a 10 jogadores, com as expansões (cordões, cofre e Mascarado).
2. Envie o convite por WhatsApp, link, código ou QR code.
3. Inclua bots (fácil, médio ou difícil), se quiser, e comece a partida.

O aparelho de quem cria a sala conduz a partida. **O anfitrião precisa manter o jogo aberto na tela.** Se ele recarregar a página, a sala volta de onde parou.

A música de fundo começa no primeiro toque na tela e muda para suspense na vez de quem é obrigado a dar golpe. O botão **Som** liga e desliga.

A sala continua aberta depois de cada partida. O último vencedor abre a seguinte; se ele tiver saído, há sorteio. O botão (i) de cada carta mostra a regra completa dela.

## Bots e IA

- O nível define as jogadas. Os bots enxergam só o que um jogador comum veria.
- A conversa usa falas prontas. Com uma chave de API do Google Gemini ou da Anthropic (Regras da mesa > Fala dos bots com IA), as falas passam a ser criadas por IA.
- A chave fica no navegador do anfitrião. **Nunca coloque a chave nos arquivos do repositório.**

## Rede e sigilo

- As mensagens passam por servidores MQTT públicos e gratuitos, definidos em `js/config.js`. O jogo usa os três ao mesmo tempo e basta um funcionar. Por serem públicos, não têm garantia de disponibilidade.
- Cada jogador recebe só as próprias cartas, em mensagens cifradas (ECDH P-256 e AES-GCM).
- O anfitrião conduz a partida, então alguém com conhecimento técnico poderia inspecionar o próprio navegador. É um jogo para amigos.

## Arquivos

| Caminho | Conteúdo |
|---|---|
| `js/motor.js` | Regras da partida |
| `js/bots.js` | Decisões, falas e IA dos bots |
| `js/rede.js` | Sala, convite, reconexão e cifra |
| `js/app.js`, `js/textos.js` | Interface, histórico e regras |
| `js/musica.js` | Trilha original, sintetizada no navegador |
| `assets/` | Ilustrações e fontes |
| `lib/` | MQTT.js e qrcode-generator (licença MIT) |

Fontes: Rakkas e Alegreya Sans (SIL Open Font License).
