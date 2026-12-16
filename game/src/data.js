// The case file: six sets of forged model towns, eight kinds of slip,
// and six suspects whose habits leak into the copies they made.

export const SLIP_TYPES = [
  'OMITTED', 'TINTED', 'TURNED', 'COUNTED',
  'MIRRORED', 'NUMERAL', 'MOVED', 'DARKENED',
];

export const TYPE_BLURB = {
  OMITTED: 'a thing simply is not there',
  TINTED: 'a colour repainted wrong',
  TURNED: 'a sign or flag rotated',
  COUNTED: 'one too many, or one too few',
  MIRRORED: 'left and right swapped',
  NUMERAL: 'a number quietly altered',
  MOVED: 'shifted from its true spot',
  DARKENED: 'a light that should burn',
};

// Each set is a shelf in the workshop: one theme, four towns, and a
// rising ladder of slips (9, 10, 12, 13 = 44 per set, 264 in all).
export const SETS = [
  {
    id: 'harbour', name: 'SET I · THE HARBOUR SHELF', short: 'Harbour',
    towns: ['Gullwharf', 'Saltmarsh Quay', 'Lantern Pier', 'The Drowned Bell'],
    ground: ['#7fb069', '#74a35e'], path: '#e8d8a8', water: '#3d8fa8',
    walls: ['#fdf3d8', '#f6dfae', '#f9e7c3', '#eaf2f8', '#fdebd0'],
    roofs: ['#c0392b', '#2874a6', '#b9770e', '#7d3c98', '#148f77', '#ca6f1e'],
    tree: 'round', treeCol: ['#2e7d32', '#43a047', '#66bb6a'],
    landmark: 'lighthouse', landmarkName: 'the lighthouse',
    sky: ['#bfe3f0', '#eaf7fb'], signWords: ['FISH', 'PIER 9', 'TEA', 'BOATS', 'SALT', 'INN'],
  },
  {
    id: 'shrine', name: 'SET II · THE SHRINE HILLS', short: 'Shrine Hills',
    towns: ['Pinegate', 'Moss Stair', 'Bellflower Shrine', 'The Thousand Steps'],
    ground: ['#8fbc7a', '#82ad6b'], path: '#efe3c0', water: '#7fb3c8',
    walls: ['#fff8e7', '#f7ead1', '#fdf0ec', '#f3e5d8', '#eef6e9'],
    roofs: ['#922b21', '#6c3483', '#1a5276', '#935116', '#145a32', '#7e5109'],
    tree: 'pine', treeCol: ['#1e5631', '#2e7d4f', '#e58bb1'],
    landmark: 'pagoda', landmarkName: 'the five-storey pagoda',
    sky: ['#f6d9c8', '#fdf3e3'], signWords: ['SHRINE', 'TEA 5', 'BELLS', 'PINE', 'MOCHI', 'GATE'],
  },
  {
    id: 'oasis', name: 'SET III · THE OASIS MARKET', short: 'Oasis Market',
    towns: ['Amber Wells', 'Saffron Row', 'The Mirage Arcade', 'Dune-End Market'],
    ground: ['#ecd28f', '#e2c37c'], path: '#f7ecc8', water: '#35a7b8',
    walls: ['#fff3d6', '#fde8c0', '#f9dcc4', '#fdf6e3', '#f5e0b8'],
    roofs: ['#ca6f1e', '#a93226', '#117a65', '#6c3483', '#b7950b', '#1f618d'],
    tree: 'palm', treeCol: ['#229954', '#27ae60', '#82e0aa'],
    landmark: 'dome', landmarkName: 'the gilded dome',
    sky: ['#fde9c8', '#fff7e0'], signWords: ['SPICE', 'SILK 7', 'DATES', 'GOLD', 'OASIS', 'RUGS'],
  },
  {
    id: 'arctic', name: 'SET IV · THE ARCTIC STATION', short: 'Arctic Station',
    towns: ['First Snow Camp', 'Aurora Relay', 'The Long Night Depot', 'Poleward Nine'],
    ground: ['#eef4f8', '#dde9f2'], path: '#c9d8e4', water: '#5b8db8',
    walls: ['#ffffff', '#f2f6fa', '#fdecea', '#eaf2f8', '#fef9e7'],
    roofs: ['#c0392b', '#2471a3', '#148f77', '#7d3c98', '#d35400', '#2e4053'],
    tree: 'pine', treeCol: ['#145a32', '#1e8449', '#a9cce3'],
    landmark: 'radar', landmarkName: 'the radar tower',
    sky: ['#cfe0f4', '#eef4fb'], signWords: ['RADIO', 'FUEL 3', 'DOGS', 'LAB', 'POST', 'ICE'],
  },
  {
    id: 'sky', name: 'SET V · THE SKY GARDENS', short: 'Sky Gardens',
    towns: ['Cloudterrace', 'The Kite Roofs', 'Hanging Orchards', 'Windmill Height'],
    ground: ['#a8d08d', '#97bf7c'], path: '#f3e5c3', water: '#6fc3df',
    walls: ['#fffbe6', '#fdebd0', '#e8f8f5', '#fdedec', '#fef5e7'],
    roofs: ['#e67e22', '#8e44ad', '#16a085', '#c0392b', '#2e86c1', '#b7950b'],
    tree: 'round', treeCol: ['#27ae60', '#f39c9c', '#f7dc6f'],
    landmark: 'windmill', landmarkName: 'the great windmill',
    sky: ['#d6eaf8', '#fef9e7'], signWords: ['KITES', 'HONEY', 'SEEDS 4', 'CAFE', 'VINES', 'TOP'],
  },
  {
    id: 'festival', name: 'SET VI · THE FESTIVAL TOWN', short: 'Festival Town',
    towns: ['Paper Lantern Lane', 'Drumbridge', 'The Midsummer Fair', 'Firework Square'],
    ground: ['#92c47d', '#84b26e'], path: '#f6e7bd', water: '#4a90b8',
    walls: ['#fff8e1', '#fce4ec', '#e3f2fd', '#fff3e0', '#f1f8e9'],
    roofs: ['#d32f2f', '#7b1fa2', '#0288d1', '#f57c00', '#388e3c', '#c2185b'],
    tree: 'round', treeCol: ['#2e7d32', '#ef9a9a', '#a5d6a7'],
    landmark: 'stage', landmarkName: 'the festival stage',
    sky: ['#f8d7da', '#fff3e0'], signWords: ['FAIR', 'CAKES', 'RINGS 6', 'DARTS', 'SONGS', 'PRIZES'],
  },
];

export const SLIPS_PER_TOWN = [9, 10, 12, 13]; // x6 sets = 264 slips
export const TOWN_COUNT = 24;
export const TOTAL_SLIPS = 264;
export const TIMES_OF_DAY = ['dawn', 'midday', 'golden hour', 'dusk'];

// Six people had a key to the workshop. Each leaves a signature pair of
// slip types; the true forger's pair turns up far more often than chance.
export const SUSPECTS = [
  { name: 'Odile Marchand', role: 'restorer of clocks', hat: '#7d3c98', coat: '#5b2c6f', skin: '#f2c9a0', types: ['NUMERAL', 'TURNED'], tell: 'cannot leave a number alone' },
  { name: 'Bram Kettler', role: 'harbour carpenter', hat: '#2874a6', coat: '#1a5276', skin: '#e0ac82', types: ['COUNTED', 'OMITTED'], tell: 'counts crates, loses them anyway' },
  { name: 'Sister Anselma', role: 'shrine gardener', hat: '#b7950b', coat: '#7e5109', skin: '#f6d7b0', types: ['OMITTED', 'MOVED'], tell: 'prunes first, asks later' },
  { name: 'Yusuf al-Rami', role: 'dye merchant', hat: '#ca6f1e', coat: '#935116', skin: '#c68642', types: ['TINTED', 'MIRRORED'], tell: 'sees every roof as a canvas' },
  { name: 'Petra Lindqvist', role: 'lamp-lighter', hat: '#148f77', coat: '#0e6655', skin: '#fbe3c5', types: ['DARKENED', 'TINTED'], tell: 'forgets which lamps she lit' },
  { name: 'Casper Vane', role: 'sign-painter', hat: '#c0392b', coat: '#922b21', skin: '#eec39a', types: ['MIRRORED', 'NUMERAL'], tell: 'paints letters backwards for fun' },
];

// The forger, fixed by the case: Petra the lamp-lighter. Her DARKENED and
// TINTED slips are seeded at triple weight in every town, so a player who
// reads the evidence ledger can name her before the last shelf is cleared.
export const CULPRIT = 4;

export function evidenceScores(foundTypes) {
  const scores = SUSPECTS.map(() => 0);
  for (const t of foundTypes) {
    SUSPECTS.forEach((s, i) => { if (s.types.includes(t)) scores[i] += 1; });
  }
  return scores;
}

// Guild rank: the examiner's title climbs as shelves are cleared.
export const VERIFIER_RANKS = [
  [24, 'Chief Examiner of the Guild'],
  [18, 'Grand Master Verifier'],
  [12, 'Master Verifier'],
  [8, 'Adept Verifier'],
  [4, 'Journeyman Verifier'],
  [0, 'Apprentice Verifier'],
];

export function verifierRank(clearedCount) {
  for (const [need, title] of VERIFIER_RANKS) {
    if (clearedCount >= need) return title;
  }
  return VERIFIER_RANKS[VERIFIER_RANKS.length - 1][1];
}
