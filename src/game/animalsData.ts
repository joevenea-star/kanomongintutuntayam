export type AnimalId =
  | 'tingau'
  | 'tasu'
  | 'tombolog'
  | 'sada'
  | 'labit'
  | 'godingan'
  | 'mondou'
  | 'kara'
  | 'sapi'
  | 'manuk';

export interface AnimalDef {
  id: AnimalId;
  kadazan: string;
  english: string;
  malay: string;
  phonetic: string;
  soundCue: string;
  hintKadazan: string;
  hintEnglish: string;
  accentColor: string;
  /** Spawn coordinates in the 3D meadow */
  position: { x: number; z: number };
  /** Facing yaw in radians toward the meadow center */
  rotationY: number;
}

export const ANIMALS: AnimalDef[] = [
  {
    id: 'tingau',
    kadazan: 'Tingau',
    english: 'Cat',
    malay: 'Kucing',
    phonetic: 'ti-ngau',
    soundCue: 'Meow!',
    hintKadazan: 'Oruol o talingo om ki-misai, koubasan mingiau.',
    hintEnglish: 'Orange striped friend with whiskers that says meow.',
    accentColor: '#EA580C',
    position: { x: -10, z: -8 },
    rotationY: 0.65,
  },
  {
    id: 'tasu',
    kadazan: 'Tasu',
    english: 'Dog',
    malay: 'Anjing',
    phonetic: 'ta-su',
    soundCue: 'Woof!',
    hintKadazan: 'Ki-kalung aragang om gongon amas, manangkus id padang.',
    hintEnglish: 'Loyal puppy with floppy ears and a red collar.',
    accentColor: '#B45309',
    position: { x: 10, z: -8 },
    rotationY: -0.65,
  },
  {
    id: 'tombolog',
    kadazan: 'Tombolog',
    english: 'Bird',
    malay: 'Burung',
    phonetic: 'tom-bo-log',
    soundCue: 'Tweet!',
    hintKadazan: 'Obulou o wulu om tumulud id sawat.',
    hintEnglish: 'Cheerful blue flyer perched by the tree.',
    accentColor: '#0284C7',
    position: { x: -16, z: 2 },
    rotationY: 1.35,
  },
  {
    id: 'sada',
    kadazan: "Sada'",
    english: 'Fish',
    malay: 'Ikan',
    phonetic: 'sa-da',
    soundCue: 'Bloop!',
    hintKadazan: 'Poimpasi id waig om ki-guris opurak om oren.',
    hintEnglish: 'Striped swimmer splashing in the sparkling pond.',
    accentColor: '#F97316',
    position: { x: 16, z: 2 },
    rotationY: -1.35,
  },
  {
    id: 'labit',
    kadazan: 'Labit',
    english: 'Rabbit',
    malay: 'Arnab',
    phonetic: 'la-bit',
    soundCue: 'Hop!',
    hintKadazan: 'Opurak o wulu om anaru o talingo.',
    hintEnglish: 'Snowy white hopper with long pink-lined ears.',
    accentColor: '#EC4899',
    position: { x: -7, z: -18 },
    rotationY: 0.35,
  },
  {
    id: 'godingan',
    kadazan: 'Godingan',
    english: 'Elephant',
    malay: 'Gajah',
    phonetic: 'go-di-ngan',
    soundCue: 'Pawoo!',
    hintKadazan: 'Agayo kopio o tinan om anaru o todung.',
    hintEnglish: 'Gentle giant with big ears and a long trunk.',
    accentColor: '#64748B',
    position: { x: 7, z: -18 },
    rotationY: -0.35,
  },
  {
    id: 'mondou',
    kadazan: 'Mondou',
    english: 'Lion',
    malay: 'Singa',
    phonetic: 'mon-dou',
    soundCue: 'Roar!',
    hintKadazan: 'Raja id talun di ki-tobuk agayo id tulu.',
    hintEnglish: 'Golden king of the meadow with a fluffy brown mane.',
    accentColor: '#D97706',
    position: { x: -13, z: 12 },
    rotationY: 2.25,
  },
  {
    id: 'kara',
    kadazan: "Kara'",
    english: 'Monkey',
    malay: 'Monyet',
    phonetic: 'ka-ra',
    soundCue: 'Ooh-ooh!',
    hintKadazan: 'Koubasan tumindak id guas kayu om anaru o iku.',
    hintEnglish: 'Playful climber with a curly tail waving hello.',
    accentColor: '#92400E',
    position: { x: 13, z: 12 },
    rotationY: -2.25,
  },
  {
    id: 'sapi',
    kadazan: 'Sapi',
    english: 'Cow',
    malay: 'Lembu',
    phonetic: 'sa-pi',
    soundCue: 'Moo!',
    hintKadazan: 'Ki-belang oitom om opurak, mangakan do sakot.',
    hintEnglish: 'Spotted black-and-white grazer with a golden bell.',
    accentColor: '#1E293B',
    position: { x: -5, z: 19 },
    rotationY: 2.85,
  },
  {
    id: 'manuk',
    kadazan: 'Manuk',
    english: 'Chicken',
    malay: 'Ayam',
    phonetic: 'ma-nuk',
    soundCue: 'Cluck!',
    hintKadazan: 'Opurak o wulu om ki-jambul aragang id tulu.',
    hintEnglish: 'White farmyard hen with a bright red comb.',
    accentColor: '#DC2626',
    position: { x: 5, z: 19 },
    rotationY: -2.85,
  },
];

export const ANIMAL_BY_ID: Record<AnimalId, AnimalDef> = ANIMALS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AnimalId, AnimalDef>,
);
