import type { MapPlace } from './types';

/** The illustration is a schematic scene. Its authored anchors are not a geographic projection. */
export const ILLUSTRATION = {
  version: 'illustrated-v8-1',
  image: 'assets/costa-rica-illustrated-v8.webp',
  width: 1536,
  height: 1024,
  frame: { left: 12, top: 94, width: 1056, height: 704 },
  stage: { width: 1080, height: 900 },
} as const;

export interface IllustrationAnchor {
  name: string;
  image: { x: number; y: number };
  label: MapPlace['label'];
}

function anchor(
  name: string,
  x: number,
  y: number,
  direction: MapPlace['label']['direction'],
  stemLength: number,
): IllustrationAnchor {
  return { name, image: { x, y }, label: { direction, stemLength } };
}

export const ILLUSTRATION_ANCHORS: Record<string, IllustrationAnchor> = {
  'rincon-de-la-vieja': anchor('Ринкон-де-ла-Вьеха', 325, 133, 'up', 34),
  arenal: anchor('Ареналь', 630, 160, 'up', 58),
  monteverde: anchor('Монтеверде', 580, 298, 'down', 40),
  irazu: anchor('Ирасу', 785, 292, 'up', 34),
  'san-jose': anchor('Сан-Хосе', 770, 394, 'down', 32),
  tortuguero: anchor('Тортугеро', 1125, 310, 'up', 48),
  cahuita: anchor('Кауита', 1280, 438, 'up', 40),
  'manuel-antonio': anchor('Мануэль-Антонио', 745, 575, 'down', 34),
  corcovado: anchor('Корковадо', 1175, 800, 'down', 35),
  tamarindo: anchor('Тамариндо', 230, 400, 'down', 33),
  bijagua: anchor('Бихагуа и Тенорио', 460, 175, 'down', 35),
  sarapiqui: anchor('Сарапики', 975, 175, 'up', 35),
  uvita: anchor('Увита', 935, 700, 'down', 32),
  turrialba: anchor('Турриальба', 991, 325, 'down', 30),
  dota: anchor('Дота', 935, 480, 'down', 28),
  liberia: anchor('Либерия', 213, 215, 'down', 45),
};

export function illustrationPin(id: string): { x: number; y: number } | undefined {
  const authored = ILLUSTRATION_ANCHORS[id];
  if (!authored) return undefined;
  return {
    x: ILLUSTRATION.frame.left + (authored.image.x / ILLUSTRATION.width) * ILLUSTRATION.frame.width,
    y:
      ILLUSTRATION.frame.top + (authored.image.y / ILLUSTRATION.height) * ILLUSTRATION.frame.height,
  };
}
