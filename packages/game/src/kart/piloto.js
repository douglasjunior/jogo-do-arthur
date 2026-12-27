// Escolhe quem monta o corpo e a cabeça de cada personagem.
import { pilotoDeBlocos } from './piloto-blocos.js';
import { pilotoRedondo } from './piloto-redondo.js';
import { pilotoDino } from './piloto-dino.js';
import { pilotoRaptor } from './piloto-raptor.js';
import { pilotoPtero } from './piloto-ptero.js';
import { pilotoNoel } from './piloto-noel.js';
import { pilotoSpino } from './piloto-spino.js';
import { pilotoShihTzu } from './piloto-shihtzu.js';
import { pilotoJudoca } from './piloto-judoca.js';
import { pilotoRoqueiro } from './piloto-roqueiro.js';

export function montarPiloto(p, cabeca, h) {
  const montar = h.roqueiro ? pilotoRoqueiro : h.judoca ? pilotoJudoca : h.shihtzu ? pilotoShihTzu : h.noel ? pilotoNoel : h.spino ? pilotoSpino : h.ptero ? pilotoPtero : h.raptor ? pilotoRaptor : h.dino ? pilotoDino : h.redondo ? pilotoRedondo : pilotoDeBlocos;
  montar(p, cabeca, h);
}
