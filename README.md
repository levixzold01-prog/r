# Grau Brasil

Jogo 3D de moto e grau no navegador: mundo aberto brasileiro, 15 motos, garagem, desafios, competição e multiplayer.

## Rodar

Requer Node.js 18 ou mais novo e um navegador com WebGL 2.

```
npm install
npm start
```

Abra http://localhost:8080. Para jogar com amigos na mesma rede, eles abrem `http://IP-DO-SEU-PC:8080` e entram na mesma sala em **Multiplayer online**. Troque a porta com `PORT=3000 npm start`. Fora da rede local, hospede o `server.mjs` em qualquer servidor Node.

## Controles padrão

| Ação | Teclado |
|---|---|
| Acelerar / freio dianteiro / freio traseiro | W / S / Espaço |
| Virar | A e D |
| **Grau** | Shift |
| Corpo para frente / trás | ↑ / ↓ |
| Molejo, giro, estilo do grau | X, B, G |
| Embreagem, subir e reduzir marcha | C, E, Q |
| Buzina, farol, partida | H, L, I |
| Descer da moto, usar lugar | F |
| Câmera, mapa, foto, resgatar | V, M, P, R |
| Pausa | Esc |

Tudo pode ser trocado em Configurações → Controles, inclusive os botões do controle Bluetooth e a posição dos botões no celular.

Como fazer o grau: a uns 25 km/h, segure Shift. Com a frente no alto, o freio traseiro abaixa e o corpo para trás levanta até raspar. Em Configurações → Pilotagem, diminua a ajuda de equilíbrio até 0% para segurar tudo sozinho.

## Estrutura

- `src/physics.js`: física da moto a 240 Hz (centro de gravidade, suspensões, embreagem, câmbio, pneus, freios)
- `src/bikes.js`: ficha das 15 motos e catálogo de peças
- `src/world.js`, `src/chunks.js`, `src/sky.js`: mapa, carregamento por blocos com LOD, clima e dia/noite
- `src/bikeModel.js`, `src/rider.js`, `src/moto.js`: modelos, piloto e estilos de grau
- `src/traffic.js`, `src/modes.js`: trânsito, pedestres, desafios, competição e encontro
- `src/audio.js`, `src/input.js`, `src/camera.js`, `src/ui.js`, `src/net.js`: som, controles, câmeras, interface e online
- `src/main.js`: laço principal; `server.mjs`: arquivos e salas online
- `vendor/three`: three.js 0.180 (licença MIT)

`npm test` confere a física de cada moto e o mapa.

## Limites conhecidos

- Modelos, texturas e sons são gerados por código, sem arquivos escaneados ou gravados. O resultado é estilizado, não fotorrealista.
- As fichas são aproximações das motos reais; os nomes pertencem aos fabricantes e o projeto não tem vínculo com eles.
- O progresso fica no navegador usado. O servidor online só retransmite posições e não valida pontuação.
