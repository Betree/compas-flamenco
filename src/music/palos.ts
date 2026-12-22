import type { Lang } from '../i18n'

/**
 * Notation des motifs : un caractère par subdivision, un groupe par temps
 * (les espaces ne servent qu'à la lecture).
 *
 *   X  accent        x  normal       o  doux        .  silence
 *   ?  frappe improvisée, jouée selon le réglage « Improvisation »
 *   D  redoble : deux frappes dans la même subdivision
 *   Cajón : B/b grave fort/doux, S/s claqué fort/doux, t effleuré
 *
 * Un motif peut durer plusieurs compás (tangos : une phrase de deux).
 */
export type Pattern = string

export type Variant = {
  id: string
  label: string
  accents: Pattern
  palmas: Pattern
  contras: Pattern
  cajon: Pattern
  /** Remplace les motifs de base au dernier compás d'une phrase. */
  fill?: Partial<Record<'palmas' | 'contras' | 'cajon', Pattern>>
}

export type Palette = {
  bg: string
  petal: string
  ink: string
  accent: string
}

export type Family = 'doce' | 'ternario' | 'binario'

export type Palo = {
  id: string
  name: string
  family: Family
  /** Ce qu'on compte à voix haute, temps par temps. Vide = « y ». */
  labels: string[]
  /** Subdivisions par temps. */
  sub: 2 | 3
  /** Position du premier temps sur l'horloge, en temps après midi. */
  origin: number
  /** Temps comptés par minute : bornes du réglage, zone habituelle, départ. */
  tempo: { min: number; low: number; start: number; high: number; max: number }
  /** Retard des contretemps, en fraction de subdivision (0 = binaire strict). */
  swing: number
  palmas: 'clara' | 'sorda'
  palette: Palette
  about: Record<Lang, string>
  variants: Variant[]
}

const FROM_12 = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']
const FROM_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']
const count = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1))

// Accents communs à la famille de la soleá, comptés depuis 12.
const TRADICIONAL = 'X. .. .. X. .. .. X. .. X. .. X. ..'
const MODERNA = 'X. .. .. X. .. .. .. X. X. .. X. ..'

const cantina: Variant[] = [
  {
    id: 'tradicional',
    label: '12 · 3 · 6 · 8 · 10',
    accents: TRADICIONAL,
    palmas: 'x. o. o. X. o. o. X. o. X. o. X. ..',
    contras: '.. .o .? .. .o .? .. .x .. .x .. .o',
    cajon: 'b. .? t. S. .. .t B. .t S. .t S. .?',
    fill: {
      contras: '.. .o .x .. .o .x .. .x .o .x .. ..',
      cajon: 'b. .t t. S. .t .t B. ts S. ts S. ..',
    },
  },
  {
    id: 'moderna',
    label: '12 · 3 · 7 · 8 · 10',
    accents: MODERNA,
    palmas: 'x. o. o. X. .. o. .. X. X. .. X. ..',
    contras: '.. .o .? .. .o .x .. .o .x .x .? .o',
    cajon: 'b. .? t. S. .. .t .. B. S. .t S. .?',
    fill: {
      contras: '.. .o .x .. .o .x .o .o .x .x .. ..',
      cajon: 'b. .t t. S. .t .t .b B. S. ts S. ..',
    },
  },
]

export const PALOS: Palo[] = [
  {
    id: 'solea',
    name: 'Soleá',
    family: 'doce',
    labels: FROM_1,
    sub: 2,
    origin: 1,
    tempo: { min: 40, low: 70, start: 92, high: 115, max: 170 },
    swing: 0.08,
    palmas: 'sorda',
    palette: { bg: '#45101f', petal: '#6b1b31', ink: '#ffe8e0', accent: '#ff8d78' },
    about: {
      fr: 'Grave et ample. On compte depuis 1, la résolution tombe sur 10.',
      es: 'Grave y amplia. Se cuenta desde el 1 y se resuelve en el 10.',
      en: 'Solemn and broad. Counted from 1, resolving on 10.',
    },
    variants: [
      {
        id: 'tradicional',
        label: '3 · 6 · 8 · 10 · 12',
        accents: '.. .. X. .. .. X. .. X. .. X. .. X.',
        palmas: 'o. o. X. .. .. X. o. X. o. X. .. x.',
        contras: '.. .? .. .. .? .. .o .. .o .. .? ..',
        cajon: 'b. .. S. .. t. S. .b S. .b S. .. b.',
        fill: {
          palmas: 'o. o. X. .. .. X. o. X. o. X. .o D.',
          contras: '.. .o .. .. .o .. .o .o .o .. .. .x',
        },
      },
      {
        id: 'moderna',
        label: '3 · 7 · 8 · 10 · 12',
        accents: '.. .. X. .. .. .. X. X. .. X. .. X.',
        palmas: 'o. o. X. .. .. .. X. X. o. X. .. x.',
        contras: '.. .? .. .. .? .x .. .o .o .. .? ..',
        cajon: 'b. .. S. .. t. .. B. S. .b S. .. b.',
        fill: {
          palmas: 'o. o. X. .. .. .. X. X. o. X. .o D.',
          contras: '.. .o .. .. .o .x .. .o .o .. .. .x',
        },
      },
    ],
  },
  {
    id: 'solea-por-buleria',
    name: 'Soleá por bulería',
    family: 'doce',
    labels: FROM_12,
    sub: 2,
    origin: 0,
    tempo: { min: 80, low: 125, start: 150, high: 180, max: 230 },
    swing: 0.08,
    palmas: 'clara',
    palette: { bg: '#7a0f3a', petal: '#a02253', ink: '#ffe9ee', accent: '#ffb199' },
    about: {
      fr: 'Le poids de la soleá, l’élan de la bulería. Le 12 est très appuyé.',
      es: 'El peso de la soleá con el impulso de la bulería. El 12 pesa mucho.',
      en: 'The weight of soleá with the drive of bulería. The 12 lands hard.',
    },
    variants: cantina.map((v) => ({ ...v, palmas: v.palmas.replace('x.', 'X.'), cajon: v.cajon.replace('b.', 'B.') })),
  },
  {
    id: 'bulerias',
    name: 'Bulerías',
    family: 'doce',
    labels: FROM_12,
    sub: 2,
    origin: 0,
    tempo: { min: 100, low: 190, start: 210, high: 240, max: 300 },
    swing: 0.1,
    palmas: 'clara',
    palette: { bg: '#bd0f2c', petal: '#d93247', ink: '#fff4ee', accent: '#ffd9c2' },
    about: {
      fr: 'La fête. On entre sur 12, les contretemps font tout le soniquete.',
      es: 'La fiesta. Se entra en el 12 y el contratiempo pone el soniquete.',
      en: 'The party. It starts on 12, and the offbeats make the groove.',
    },
    variants: [
      {
        id: 'tradicional',
        label: '12 · 3 · 6 · 8 · 10',
        accents: TRADICIONAL,
        palmas: 'X. o. o. X. o. o. X. o. X. o. X. ..',
        contras: '.o .x .o .o .x .o .o .x .o .x .? .o',
        cajon: 'B. .? s. S. .b .? B. .t S. .t S. .?',
        fill: {
          palmas: 'X. o. o. X. o. o. X. D. X. D. X. ..',
          contras: '.o .x .x .o .x .x .o .x .x .x .. ..',
          cajon: 'B. .t s. S. .b .t B. ts S. ts S. ..',
        },
      },
      {
        id: 'moderna',
        label: '12 · 3 · 7 · 8 · 10',
        accents: MODERNA,
        palmas: 'X. .. o. X. .. o. .. X. X. .. X. ..',
        contras: '.o .x .o .o .x .x .? .o .x .x .? .x',
        cajon: 'B. .t .s S. .t .b .. B. S. .t S. .?',
        fill: {
          palmas: 'X. .. o. X. .. D. .. X. X. D. X. ..',
          contras: '.o .x .x .o .x .x .o .o .x .x .. ..',
          cajon: 'B. .t .s S. .t bb .t B. S. ts S. ..',
        },
      },
    ],
  },
  {
    id: 'alegrias',
    name: 'Alegrías',
    family: 'doce',
    labels: FROM_12,
    sub: 2,
    origin: 0,
    tempo: { min: 70, low: 115, start: 140, high: 170, max: 220 },
    swing: 0.06,
    palmas: 'clara',
    palette: { bg: '#0c599f', petal: '#2a77bb', ink: '#f6fbff', accent: '#ffe48a' },
    about: {
      fr: 'Cadix, lumineuse et dansante. Même compás que la soleá, plus vif.',
      es: 'Cádiz, luminosa y bailable. El compás de la soleá, más vivo.',
      en: 'Cádiz, bright and made for dancing. The soleá compás, livelier.',
    },
    variants: cantina,
  },
  {
    id: 'seguiriya',
    name: 'Seguiriya',
    family: 'doce',
    labels: ['1', '', '2', '', '3', '', '', '4', '', '', '5', ''],
    sub: 2,
    origin: 8,
    tempo: { min: 60, low: 105, start: 132, high: 165, max: 240 },
    swing: 0,
    palmas: 'sorda',
    palette: { bg: '#1f1530', petal: '#3b2958', ink: '#f1e9ff', accent: '#c6a1ff' },
    about: {
      fr: 'Cinq appuis inégaux : 2, 2, 3, 3, 2. La même roue, prise depuis le 8.',
      es: 'Cinco apoyos desiguales: 2, 2, 3, 3, 2. La misma rueda, desde el 8.',
      en: 'Five uneven beats: 2, 2, 3, 3, 2. The same wheel, entered at 8.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 2 · 3 · · 4 · · 5',
        accents: 'X. .. X. .. X. .. .. X. .. .. X. ..',
        palmas: 'X. .. X. .. X. .. o. X. .. o. X. ..',
        contras: '.. o. .. o. .. o? .. .. o? .. .. o.',
        cajon: 'B. .. B. .. S. .. t. S. .. t. B. ..',
        fill: {
          contras: '.. o. .. o. .. oo .. .. oo .. .. ..',
          cajon: 'B. .. B. .t S. .. tt S. .. tt B. ..',
        },
      },
    ],
  },
  {
    id: 'guajira',
    name: 'Guajira',
    family: 'doce',
    labels: FROM_12,
    sub: 2,
    origin: 0,
    tempo: { min: 80, low: 125, start: 152, high: 185, max: 240 },
    swing: 0.04,
    palmas: 'sorda',
    palette: { bg: '#f2785c', petal: '#ff9c80', ink: '#3b0d17', accent: '#9c0f3c' },
    about: {
      fr: 'Un souvenir de Cuba. Deux mesures à trois temps, puis trois à deux.',
      es: 'Un recuerdo de Cuba. Dos compases de tres y luego tres de dos.',
      en: 'A memory of Cuba. Two bars of three, then three bars of two.',
    },
    variants: [
      {
        id: 'base',
        label: '12 · 3 · 6 · 8 · 10',
        accents: TRADICIONAL,
        palmas: 'X. o. o. X. o. o. X. .. X. .. X. ..',
        contras: '.. .. .? .. .. .? .. .o .. .o .. .o',
        cajon: 'B. .. t. s. .. t. B. .. S. .. S. ..',
        fill: { cajon: 'B. .t t. s. .t t. B. .t S. .t S. ..' },
      },
    ],
  },
  {
    id: 'petenera',
    name: 'Petenera',
    family: 'doce',
    labels: FROM_12,
    sub: 2,
    origin: 0,
    tempo: { min: 60, low: 95, start: 116, high: 140, max: 200 },
    swing: 0.04,
    palmas: 'sorda',
    palette: { bg: '#2e2f6e', petal: '#4a4b99', ink: '#eeeeff', accent: '#ff9fb2' },
    about: {
      fr: 'Lente et légendaire, sur le balancement 3, 3, 2, 2, 2.',
      es: 'Lenta y legendaria, con el vaivén 3, 3, 2, 2, 2.',
      en: 'Slow and legendary, swaying 3, 3, 2, 2, 2.',
    },
    variants: [
      {
        id: 'base',
        label: '12 · 3 · 6 · 8 · 10',
        accents: TRADICIONAL,
        palmas: 'X. .. o. X. .. o. X. .. X. .. X. ..',
        contras: '.. .o .. .. .o .. .. .o .. .o .. .?',
        cajon: 'B. .. t. S. .. t. B. .. S. .. S. ..',
        fill: { contras: '.. .o .o .. .o .o .. .o .. .o .o ..' },
      },
    ],
  },
  {
    id: 'fandangos-huelva',
    name: 'Fandangos de Huelva',
    family: 'ternario',
    labels: [...count(6), ...count(6)],
    sub: 2,
    origin: 0,
    tempo: { min: 80, low: 130, start: 156, high: 190, max: 250 },
    swing: 0.04,
    palmas: 'clara',
    palette: { bg: '#115546', petal: '#207562', ink: '#effff8', accent: '#ffc9b0' },
    about: {
      fr: 'Deux fois six temps. Accents sur 3 et 5, ou à trois temps, pied sur 1.',
      es: 'Dos veces seis tiempos. Acentos en 3 y 5, o a tres con el pie en el 1.',
      en: 'Twice six beats. Accents on 3 and 5, or in three with the foot on 1.',
    },
    variants: [
      {
        id: 'seis',
        label: '1 · 3 · 5',
        accents: 'x. .. X. .. X. .. x. .. X. .. X. ..',
        palmas: 'o. .. X. .. X. .. o. .. X. .. X. ..',
        contras: '.? .o .. .o .. .x .? .o .. .o .. .x',
        cajon: 'B. .t S. .t S. .. B. .t S. .t S. .?',
        fill: { contras: '.o .o .. .o .. .x .o .x .o .x .. ..' },
      },
      {
        id: 'tres',
        label: '1 · 4',
        accents: 'X. o. o. X. o. o. X. o. o. X. o. o.',
        palmas: '.. X. x. .. X. x. .. X. x. .. X. x.',
        contras: '.o .. .x .o .. .x .o .. .x .o .. .x',
        cajon: 'B. s. s. B. s. st B. s. s. B. s. s?',
        fill: { palmas: '.. X. x. .. X. x. .. D. x. .. X. ..' },
      },
    ],
  },
  {
    id: 'sevillanas',
    name: 'Sevillanas',
    family: 'ternario',
    labels: count(6),
    sub: 2,
    origin: 0,
    tempo: { min: 80, low: 135, start: 162, high: 190, max: 240 },
    swing: 0.04,
    palmas: 'clara',
    palette: { bg: '#f7c6cd', petal: '#fbdde0', ink: '#8a0f2d', accent: '#e01e46' },
    about: {
      fr: 'La feria. Trois temps, le pied sur 1 et les mains sur 2 et 3.',
      es: 'La feria. Tres tiempos, el pie en el 1 y las palmas en 2 y 3.',
      en: 'The feria. In three, foot on 1 and hands on 2 and 3.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 4',
        accents: 'X. o. o. X. o. o.',
        palmas: '.. X. x. .. X. x.',
        contras: '.o .. .x .o .? .x',
        cajon: 'B. s. s. B. s. st',
        fill: { palmas: '.. X. x. .. D. x.', contras: '.o .o .x .o .o ..' },
      },
    ],
  },
  {
    id: 'verdiales',
    name: 'Verdiales',
    family: 'ternario',
    labels: ['1', '2', '3', '1', '2', '3'],
    sub: 2,
    origin: 0,
    tempo: { min: 90, low: 160, start: 186, high: 220, max: 280 },
    swing: 0,
    palmas: 'clara',
    palette: { bg: '#f6c62f', petal: '#ffda66', ink: '#1c2f78', accent: '#d3203c' },
    about: {
      fr: 'Le fandango de Málaga. Un, DEUX, trois : l’appui est sur le 2.',
      es: 'El fandango de Málaga. Un, DOS, tres: el peso está en el 2.',
      en: 'The fandango of Málaga. One, TWO, three: the weight is on 2.',
    },
    variants: [
      {
        id: 'base',
        label: '2 · 2',
        accents: 'o. X. x. o. X. x.',
        palmas: 'o. X. x. o. X. x.',
        contras: '.. .o .o .. .o .x',
        cajon: 'b. S. s. b. S. st',
        fill: { cajon: 'b. S. st bt S. ..' },
      },
    ],
  },
  {
    id: 'tangos',
    name: 'Tangos',
    family: 'binario',
    labels: count(4),
    sub: 2,
    origin: 0,
    tempo: { min: 70, low: 125, start: 148, high: 175, max: 240 },
    swing: 0.08,
    palmas: 'clara',
    palette: { bg: '#e2951c', petal: '#f3b246', ink: '#35120a', accent: '#a8101f' },
    about: {
      fr: 'Quatre temps terriens. Le 1 se tait ou se marque du pied.',
      es: 'Cuatro tiempos con tierra. El 1 se calla o se marca con el pie.',
      en: 'Four earthy beats. The 1 stays silent or goes to the foot.',
    },
    variants: [
      {
        id: 'base',
        label: '2 · 3 · 4',
        accents: 'o. X. x. X.',
        palmas: '.. X. x. X. .. Xx .. X.',
        contras: '.x .. .o .x .x .. .x .o',
        cajon: 'B. .t S. .b .b .t S. .?',
        fill: { palmas: '.. X. x. X. .. Xx D. X.', cajon: 'B. .t S. .b sb .t S. ..' },
      },
    ],
  },
  {
    id: 'tientos',
    name: 'Tientos',
    family: 'binario',
    labels: count(4),
    sub: 2,
    origin: 0,
    tempo: { min: 40, low: 60, start: 74, high: 92, max: 130 },
    swing: 0.3,
    palmas: 'sorda',
    palette: { bg: '#6a2f14', petal: '#8e4621', ink: '#ffeedd', accent: '#ffbf7a' },
    about: {
      fr: 'Des tangos au ralenti, solennels. Appui sur 1, suspension après 2.',
      es: 'Tangos al ralentí, solemnes. Peso en el 1, suspensión tras el 2.',
      en: 'Tangos slowed to a procession. Weight on 1, a lilt after 2.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 2 y · 4',
        accents: 'X. .x .. x.',
        palmas: 'X. xX .. x. X. xX x. x.',
        contras: '.? .. .o .o .. .o .. .o',
        cajon: 'B. .S .b S. B. .S tb S.',
        fill: { contras: '.? .. .o .o .o .. .x xx' },
      },
    ],
  },
  {
    id: 'tanguillos',
    name: 'Tanguillos',
    family: 'binario',
    labels: count(4),
    sub: 3,
    origin: 0,
    tempo: { min: 60, low: 92, start: 108, high: 130, max: 170 },
    swing: 0,
    palmas: 'clara',
    palette: { bg: '#066f70', petal: '#168e8b', ink: '#f0fffd', accent: '#ffdf6b' },
    about: {
      fr: 'Le carnaval de Cadix. Chaque temps se divise en trois et galope.',
      es: 'El carnaval de Cádiz. Cada tiempo se parte en tres y galopa.',
      en: 'The carnival of Cádiz. Each beat splits in three and gallops.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 2 · 3 · 4',
        accents: 'X.. x.. X.. x..',
        palmas: 'X.o x.o X.o xox',
        contras: '..o .o. ..x .o.',
        cajon: 'B.t S.t b.b S.t',
        fill: { palmas: 'X.o x.o Xoo x..', cajon: 'B.t S.t bst S..' },
      },
    ],
  },
  {
    id: 'rumba',
    name: 'Rumba',
    family: 'binario',
    labels: count(4),
    sub: 2,
    origin: 0,
    tempo: { min: 100, low: 175, start: 204, high: 235, max: 290 },
    swing: 0.05,
    palmas: 'clara',
    palette: { bg: '#b8125d', petal: '#d63a7d', ink: '#fff0f6', accent: '#ffe07a' },
    about: {
      fr: 'Trois, trois, deux. Les palmas des tangos, à toute allure.',
      es: 'Tres, tres, dos. Las palmas de los tangos, a toda marcha.',
      en: 'Three, three, two. Tangos palmas at full speed.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 2 y · 4',
        accents: 'X. .x .. x.',
        palmas: '.. X. x. X. .. Xx .. X.',
        contras: '.x .o .x .o .x .. .x .o',
        cajon: 'B. tS .b S. B. tS .b St',
        fill: { cajon: 'B. tS .b S. B. tS tb SS' },
      },
    ],
  },
  {
    id: 'garrotin',
    name: 'Garrotín',
    family: 'binario',
    labels: count(4),
    sub: 2,
    origin: 0,
    tempo: { min: 60, low: 100, start: 122, high: 145, max: 200 },
    swing: 0.1,
    palmas: 'clara',
    palette: { bg: '#525e19', petal: '#6f7c2b', ink: '#fbffe6', accent: '#ffd0c2' },
    about: {
      fr: 'Léger et malicieux, en compás de tangos.',
      es: 'Ligero y pícaro, a compás de tangos.',
      en: 'Light and playful, in the tangos compás.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 2 · 3 · 4',
        accents: 'x. X. x. X.',
        palmas: 'o. X. o. X. o. X. xo X.',
        contras: '.. .o .? .. .. .o .. .x',
        cajon: 'B. s. .b s. B. s. .b s?',
        fill: { cajon: 'B. s. .b s. B. st sb S.' },
      },
    ],
  },
  {
    id: 'farruca',
    name: 'Farruca',
    family: 'binario',
    labels: count(8),
    sub: 2,
    origin: 0,
    tempo: { min: 50, low: 90, start: 118, high: 150, max: 220 },
    swing: 0,
    palmas: 'sorda',
    palette: { bg: '#262a31', petal: '#414751', ink: '#f4f6fa', accent: '#ff6b5e' },
    about: {
      fr: 'Sobre et tendue. Huit temps, un appui net sur 1 et sur 5.',
      es: 'Sobria y tensa. Ocho tiempos, apoyo claro en el 1 y el 5.',
      en: 'Austere and taut. Eight beats, a clean weight on 1 and 5.',
    },
    variants: [
      {
        id: 'base',
        label: '1 · 3 · 5 · 7',
        accents: 'X. .. x. .. X. .. x. ..',
        palmas: 'X. oo x. o. X. oo x. o.',
        contras: '.. .. .? .. .. .. .o .o',
        cajon: 'B. .t s. t. B. .t s. .?',
        fill: { palmas: 'X. oo x. o. X. oo X. ..', cajon: 'B. .t s. t. B. tt S. ..' },
      },
    ],
  },
]

export const FAMILIES: Family[] = ['doce', 'ternario', 'binario']

export const getPalo = (id: string): Palo => PALOS.find((p) => p.id === id) ?? PALOS[0]

export const getVariant = (palo: Palo, id: string | undefined): Variant =>
  palo.variants.find((v) => v.id === id) ?? palo.variants[0]
