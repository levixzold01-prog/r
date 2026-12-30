// Ficha técnica das 15 motos. Valores aproximados das versões de rua, usados pela física.
// mass: kg em ordem de marcha | cv/nm nos rpm indicados | L: entre-eixos | cgH: altura do CG com piloto
// fire: ângulos de ignição (graus, ciclo de 720°) — definem o ronco de cada motor.
const G5 = [2.786, 1.789, 1.35, 1.12, 0.926];
const G5T = [2.769, 1.882, 1.4, 1.13, 0.96];
const G6 = [2.846, 1.95, 1.5, 1.22, 1.04, 0.91];
const G6S = [2.75, 1.94, 1.55, 1.33, 1.16, 1.04];

const base = {
  gears: G5, L: 1.31, Rf: 0.3, Rr: 0.3, wf: 0.08, wr: 0.1, bz: 0.6, cgH: 0.72, seatH: 0.79,
  travelF: 0.12, travelR: 0.1, sagF: 0.035, sagR: 0.034, zeta: 0.42, brakeF: 0.95, brakeR: 0.6, idle: 1400,
  tank: 16, kml: 40, fire: [0], cooling: 'ar', maxLean: 46,
};
const mk = (o) => ({ ...base, ...o, look: { ...o.look } });

export const BIKES = [
  mk({ id: 'cg125', name: 'Honda CG 125 Fan', short: 'CG 125', mass: 116, cv: 11.6, nm: 10.4, rpmP: 8250, rpmT: 6000, red: 9200, vmax: 105,
    price: 0, brakeF: 0.7, brakeR: 0.55, kml: 45, tank: 14.6, tone: { body: 150, bite: 0.35, rasp: 0.25, vol: 0.8 },
    look: { cat: 'street', head: 'cg', wheel: 'raiado', front: 'drum', rear: 'drum', shock: 'dual', tank: [0.2, 0.5, 0.145], color: '#111418', color2: '#c3161c', decal: 'FAN', dash: 'analog', fins: true, tail: 0 } }),
  mk({ id: 'cg150', name: 'Honda CG 150 Titan', short: 'CG 150', mass: 120, cv: 14.2, nm: 12.9, rpmP: 8000, rpmT: 6500, red: 9300, vmax: 115,
    price: 4200, brakeF: 0.85, tank: 16.1, tone: { body: 140, bite: 0.42, rasp: 0.28, vol: 0.85 },
    look: { cat: 'street', head: 'cg', wheel: 'raiado', front: 'disc', rear: 'drum', shock: 'dual', tank: [0.21, 0.52, 0.15], color: '#b30f18', color2: '#1a1a1c', decal: 'TITAN', dash: 'analog', fins: true, tail: 0.02 } }),
  mk({ id: 'cg160start', name: 'Honda CG 160 Start', short: '160 Start', mass: 117, cv: 14.9, nm: 13.7, rpmP: 8000, rpmT: 7000, red: 9400, vmax: 117,
    price: 5600, brakeF: 0.78, tank: 16.1, tone: { body: 132, bite: 0.44, rasp: 0.26, vol: 0.85 },
    look: { cat: 'street', head: 'cg2', wheel: 'raiado', front: 'drum', rear: 'drum', shock: 'dual', tank: [0.22, 0.53, 0.16], shroud: 0.6, color: '#1b1d22', color2: '#7d8288', decal: 'START', dash: 'digital', fins: true, tail: 0.04 } }),
  mk({ id: 'cg160fan', name: 'Honda CG 160 Fan', short: '160 Fan', mass: 117, cv: 14.7, nm: 14.0, rpmP: 8500, rpmT: 6750, red: 9400, vmax: 118,
    price: 6900, tank: 14, tone: { body: 130, bite: 0.46, rasp: 0.27, vol: 0.88 },
    look: { cat: 'street', body: 'cg160', head: 'cgled', wheel: 'ligaCG', front: 'disc', rear: 'drum', shock: 'dual', tank: [0.22, 0.53, 0.135], color: '#a80d16', color2: '#15171a', decal: 'FAN', dash: 'digital', fins: true, tail: 0.04 } }),
  mk({ id: 'cg160titan', name: 'Honda CG 160 Titan', short: '160 Titan', mass: 121, cv: 15.1, nm: 14.0, rpmP: 8000, rpmT: 7000, red: 9500, vmax: 120,
    price: 8300, brakeF: 1.0, tank: 16.1, wr: 0.11, tone: { body: 128, bite: 0.5, rasp: 0.3, vol: 0.9 },
    look: { cat: 'street', head: 'cg2', wheel: 'liga6', front: 'disc', rear: 'disc', shock: 'dual', tank: [0.23, 0.54, 0.17], shroud: 1, color: '#c8101a', color2: '#1b1c20', decal: 'TITAN 160', dash: 'digital', fins: true, tail: 0.06 } }),
  mk({ id: 'fazer250', name: 'Yamaha Fazer 250', short: 'Fazer 250', mass: 149, cv: 21.5, nm: 20.6, rpmP: 8000, rpmT: 6500, red: 9500, vmax: 138, gears: G5T,
    price: 14500, L: 1.36, bz: 0.63, wf: 0.1, wr: 0.14, brakeF: 1.05, brakeR: 0.7, tank: 14, kml: 32, tone: { body: 112, bite: 0.55, rasp: 0.34, vol: 0.95 },
    look: { cat: 'naked', head: 'led', wheel: 'liga5', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.24, 0.56, 0.18], shroud: 1.1, color: '#14204f', color2: '#22252b', decal: 'FAZER', dash: 'digital', fins: true, tail: 0.1 } }),
  mk({ id: 'lander250', name: 'Yamaha Lander 250', short: 'Lander 250', mass: 152, cv: 20.9, nm: 20.6, rpmP: 8000, rpmT: 6500, red: 9500, vmax: 130, gears: G5T,
    price: 17200, L: 1.385, bz: 0.63, cgH: 0.82, seatH: 0.875, Rf: 0.345, Rr: 0.32, wf: 0.09, wr: 0.12, travelF: 0.22, travelR: 0.2, sagF: 0.06, sagR: 0.06, tank: 13.6, kml: 30, brakeF: 0.95, dirt: 1.2, tone: { body: 108, bite: 0.55, rasp: 0.38, vol: 0.95 },
    look: { cat: 'trail', head: 'trail', wheel: 'raiado', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.2, 0.46, 0.16], shroud: 1.2, color: '#1a3fa8', color2: '#16181c', decal: 'LANDER', dash: 'digital', fins: true, tail: 0.1 } }),
  mk({ id: 'xre300', name: 'Honda XRE 300', short: 'XRE 300', mass: 158, cv: 25.6, nm: 27.1, rpmP: 7500, rpmT: 6000, red: 8800, vmax: 137, gears: G5T,
    price: 19800, L: 1.417, bz: 0.65, cgH: 0.82, seatH: 0.86, Rf: 0.345, Rr: 0.32, wf: 0.09, wr: 0.12, travelF: 0.24, travelR: 0.22, sagF: 0.06, sagR: 0.06, tank: 13.8, kml: 27, dirt: 1.2, tone: { body: 100, bite: 0.6, rasp: 0.36, vol: 1 },
    look: { cat: 'trail', head: 'beak', wheel: 'raiado', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.22, 0.48, 0.17], shroud: 1.4, color: '#b4141b', color2: '#17181b', decal: 'XRE 300', dash: 'digital', fins: true, tail: 0.09 } }),
  mk({ id: 'twister300', name: 'Honda CB 300F Twister', short: 'CB 300F', mass: 149, cv: 24.5, nm: 25.8, rpmP: 7500, rpmT: 5750, red: 9000, vmax: 145, gears: G6,
    price: 21500, L: 1.39, bz: 0.64, wf: 0.11, wr: 0.15, brakeF: 1.08, brakeR: 0.72, tank: 14.1, kml: 31, tone: { body: 104, bite: 0.6, rasp: 0.36, vol: 1 },
    look: { cat: 'naked', head: 'led', wheel: 'ligaY', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.25, 0.55, 0.19], shroud: 1.4, color: '#c9a30b', color2: '#17191d', decal: 'TWISTER', dash: 'digital', fins: true, usd: true, tail: 0.14 } }),
  mk({ id: 'sahara300', name: 'Honda Sahara 300', short: 'Sahara 300', mass: 160, cv: 25.2, nm: 27.0, rpmP: 7500, rpmT: 5750, red: 8900, vmax: 138, gears: G6,
    price: 23500, L: 1.427, bz: 0.65, cgH: 0.82, seatH: 0.859, Rf: 0.345, Rr: 0.32, wf: 0.09, wr: 0.12, travelF: 0.24, travelR: 0.22, sagF: 0.06, sagR: 0.06, tank: 13.8, kml: 30, dirt: 1.25, tone: { body: 98, bite: 0.62, rasp: 0.36, vol: 1 },
    look: { cat: 'trail', head: 'sahara', wheel: 'raiado', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.23, 0.48, 0.18], shroud: 1.5, color: '#d8d5cc', color2: '#a0121b', decal: 'SAHARA', dash: 'digital', fins: true, tail: 0.1 } }),
  mk({ id: 'mt03', name: 'Yamaha MT-03', short: 'MT-03', mass: 169, cv: 42, nm: 30.2, rpmP: 10750, rpmT: 9000, red: 12500, vmax: 180, gears: G6S, idle: 1350,
    price: 32000, L: 1.38, bz: 0.65, wf: 0.11, wr: 0.15, travelF: 0.13, brakeF: 1.1, brakeR: 0.72, tank: 14, kml: 25, fire: [0, 180], cooling: 'liq', maxLean: 50, tone: { body: 170, bite: 0.62, rasp: 0.4, vol: 1.05 },
    look: { cat: 'naked', head: 'mt', wheel: 'liga5', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.27, 0.52, 0.2], shroud: 1.4, color: '#2b2f36', color2: '#18e0d0', decal: 'MT-03', dash: 'digital', usd: true, tail: 0.18 } }),
  mk({ id: 'xt660', name: 'Yamaha XT 660', short: 'XT 660', mass: 181, cv: 48, nm: 59.5, rpmP: 6000, rpmT: 5250, red: 7600, vmax: 165, gears: G5T, idle: 1350,
    price: 36500, L: 1.505, bz: 0.69, cgH: 0.84, seatH: 0.865, Rf: 0.345, Rr: 0.325, wf: 0.09, wr: 0.13, travelF: 0.22, travelR: 0.2, sagF: 0.055, sagR: 0.055, tank: 15, kml: 19, cooling: 'liq', dirt: 1.15, brakeF: 1.02, tone: { body: 78, bite: 0.85, rasp: 0.42, vol: 1.15 },
    look: { cat: 'trail', head: 'trail', wheel: 'raiado', front: 'disc', rear: 'disc', shock: 'mono', tank: [0.24, 0.5, 0.18], shroud: 1.2, color: '#123a9c', color2: '#1b1c20', decal: 'XT 660', dash: 'digital', dualEx: true, tail: 0.1 } }),
  mk({ id: 'hornet600', name: 'Honda Hornet 600', short: 'Hornet 600', mass: 198, cv: 102, nm: 64.8, rpmP: 12000, rpmT: 10500, red: 13200, vmax: 232, gears: G6S, idle: 1300,
    price: 48000, L: 1.435, bz: 0.68, wf: 0.12, wr: 0.18, travelF: 0.12, travelR: 0.128, brakeF: 1.18, brakeR: 0.75, tank: 19, kml: 17, fire: [0, 180, 360, 540], cooling: 'liq', maxLean: 53, tone: { body: 240, bite: 0.6, rasp: 0.55, vol: 1.1 },
    look: { cat: 'naked', head: 'hornet', wheel: 'liga5', front: 'disc2', rear: 'disc', shock: 'mono', tank: [0.27, 0.56, 0.2], shroud: 0.5, color: '#1c1e22', color2: '#d98a00', decal: 'HORNET', dash: 'digital', usd: true, inline: 4, tail: 0.17 } }),
  mk({ id: 'mt07', name: 'Yamaha MT-07', short: 'MT-07', mass: 184, cv: 74.8, nm: 69.3, rpmP: 9000, rpmT: 6500, red: 10300, vmax: 210, gears: G6, idle: 1300,
    price: 52000, L: 1.4, bz: 0.665, wf: 0.12, wr: 0.18, travelF: 0.13, travelR: 0.13, brakeF: 1.16, brakeR: 0.75, tank: 14, kml: 23, fire: [0, 270], cooling: 'liq', maxLean: 52, tone: { body: 120, bite: 0.8, rasp: 0.45, vol: 1.12 },
    look: { cat: 'naked', head: 'mt', wheel: 'ligaY', front: 'disc2', rear: 'disc', shock: 'mono', tank: [0.28, 0.5, 0.21], shroud: 1.5, color: '#12307f', color2: '#1a1c20', decal: 'MT-07', dash: 'digital', inline: 2, tail: 0.18 } }),
  mk({ id: 'cb1000r', name: 'Honda CB 1000R', short: 'CB 1000R', mass: 212, cv: 141, nm: 104, rpmP: 10500, rpmT: 8250, red: 11700, vmax: 240, gears: G6S, idle: 1200,
    price: 89000, L: 1.455, bz: 0.69, wf: 0.12, wr: 0.19, travelF: 0.12, travelR: 0.13, brakeF: 1.22, brakeR: 0.78, tank: 16.2, kml: 16, fire: [0, 180, 360, 540], cooling: 'liq', maxLean: 54, tone: { body: 185, bite: 0.7, rasp: 0.5, vol: 1.2 },
    look: { cat: 'naked', head: 'neo', wheel: 'liga7', front: 'disc2', rear: 'disc', shock: 'mono', tank: [0.27, 0.55, 0.2], shroud: 0.3, color: '#5d0b10', color2: '#b9bdc2', decal: 'CB1000R', dash: 'digital', usd: true, inline: 4, single: true, tail: 0.16 } }),
];
export const bikeById = (id) => BIKES.find((b) => b.id === id) || BIKES[0];

export const DEFAULT_CUSTOM = (spec) => ({
  color: spec.look.color, color2: spec.look.color2, finish: 'metalico', sticker: 'original', stickerColor: '#ffffff',
  exhaust: 'original', wheel: spec.look.wheel, wheelColor: spec.look.wheel === 'raiado' ? '#b9bcc0' : '#17181a', tire: 'rua',
  mirror: 'original', bar: 'original', seat: 'original', headlight: spec.look.head === 'cgled' ? 'led' : 'halogena', fairing: 'original',
  antenna: false, crashbar: false, handguard: false, topbox: false, neon: 'off', plate: 'GRA1U25',
  preload: 0.5, stiffF: 0.5, stiffR: 0.5, damping: 0.5,
});

// Opções da oficina: [id, nome, preço]
export const PARTS = {
  exhaust: [['original', 'Original', 0], ['esportivo', 'Esportivo curto', 450], ['reta', 'Reta (direto)', 280], ['oval', 'Oval carbono', 890], ['alto', 'Alto trail', 620]],
  wheel: [['raiado', 'Raiada', 380], ['liga5', 'Liga 5 pontas', 640], ['ligaCG', 'Liga original CG 160', 560], ['liga6', 'Liga 6 pontas', 690], ['ligaY', 'Liga em Y', 820], ['liga7', 'Liga 7 pontas', 990], ['disco', 'Disco fechado', 750]],
  tire: [['rua', 'Rua', 0], ['esportivo', 'Esportivo macio', 520], ['trail', 'Misto trail', 480]],
  mirror: [['original', 'Original', 0], ['esportivo', 'Esportivo', 120], ['redondo', 'Mini redondo', 90], ['sem', 'Sem retrovisor', 0]],
  bar: [['original', 'Original', 0], ['alto', 'Alto', 180], ['baixo', 'Baixo (tomazeli)', 210], ['fatbar', 'Fatbar', 340]],
  seat: [['original', 'Original', 0], ['baixo', 'Rebaixado', 220], ['esportivo', 'Esportivo bicolor', 310], ['reto', 'Reto cross', 260]],
  headlight: [['halogena', 'Halógena', 0], ['led', 'LED branca', 160], ['xenon', 'Xenon azulada', 240], ['amarela', 'Amarela milha', 90]],
  fairing: [['original', 'Original', 0], ['bolha', 'Bolha fumê', 260], ['bikini', 'Bikini com quilha', 580], ['pelada', 'Pelada (sem laterais)', 0]],
  finish: [['solido', 'Sólida', 0], ['metalico', 'Metálica', 150], ['fosco', 'Fosca', 200], ['perolizado', 'Perolizada', 390], ['cromado', 'Cromada', 900]],
  sticker: [['original', 'Original', 0], ['faixa', 'Faixas de corrida', 60], ['raio', 'Raios', 80], ['chama', 'Chamas', 80], ['brasil', 'Brasil', 70], ['grau', '#GRAU', 50], ['nenhum', 'Sem adesivo', 0]],
  neon: [['off', 'Desligado', 0], ['#00e5ff', 'Ciano', 220], ['#ff2bd6', 'Magenta', 220], ['#38ff4e', 'Verde', 220], ['#ff3b1f', 'Vermelho', 220]],
};
export const TOGGLES = [['antenna', 'Antena corta-pipa', 25], ['crashbar', 'Mata-cachorro', 190], ['handguard', 'Protetor de mão', 140], ['topbox', 'Bauleto', 260]];
