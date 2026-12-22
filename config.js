/* Servidores públicos de mensagens. O jogo usa todos ao mesmo tempo: basta um funcionar.
   As mensagens trafegam cifradas; para usar um servidor próprio, troque os endereços. */
window.CONFIG = {
  servidores: [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ],
  prefixo: 'cordel-do-blefe/v2/'
};
