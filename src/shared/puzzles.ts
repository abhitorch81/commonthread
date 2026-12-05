import type { Group } from './engine.js';

// Seed puzzles, ordered so group 0 = easiest (Amber) ... group 3 = trickiest (Orchid).
// Several puzzles include deliberate red herrings; each has exactly one valid solution.
type Seed = { groups: Group[] };

const g = (thread: string, ...items: string[]): Group => ({ thread, items });

export const SEED_PUZZLES: Seed[] = [
  {
    groups: [
      g('Pasta shapes', 'PENNE', 'ORZO', 'FUSILLI', 'ZITI'),
      g('Ways to cook an egg', 'POACH', 'SCRAMBLE', 'BOIL', 'FRY'),
      g('Reddit lingo', 'KARMA', 'FLAIR', 'LURKER', 'MOD'),
      g('Hidden body parts', 'PEARL', 'SHIPS', 'CHINA', 'CHARM'),
    ],
  },
  {
    groups: [
      g('Card games', 'POKER', 'BRIDGE', 'RUMMY', 'HEARTS'),
      g('Greek letters', 'ALPHA', 'DELTA', 'OMEGA', 'SIGMA'),
      g('Dog breeds', 'BEAGLE', 'BOXER', 'POODLE', 'HUSKY'),
      g('Chess pieces', 'ROOK', 'BISHOP', 'KNIGHT', 'PAWN'),
    ],
  },
  {
    groups: [
      g('Planets', 'VENUS', 'SATURN', 'NEPTUNE', 'MERCURY'),
      g('Chocolate bars', 'MARS', 'TWIX', 'SNICKERS', 'GALAXY'),
      g('Shakespeare plays', 'HAMLET', 'OTHELLO', 'MACBETH', 'TEMPEST'),
      g('Currencies', 'POUND', 'YEN', 'EURO', 'RUPEE'),
    ],
  },
  {
    groups: [
      g('Coffee order slang', 'LATTE', 'MOCHA', 'ESPRESSO', 'JAVA'),
      g('Programming languages', 'PYTHON', 'SWIFT', 'RUST', 'RUBY'),
      g('Gemstones', 'OPAL', 'JADE', 'TOPAZ', 'ONYX'),
      g('Sound like letters', 'BEE', 'SEA', 'TEA', 'PEA'),
    ],
  },
  {
    groups: [
      g('Toolbox', 'HAMMER', 'WRENCH', 'PLIERS', 'CHISEL'),
      g('Board games', 'CLUE', 'RISK', 'SORRY', 'CHESS'),
      g('Words for throwing', 'TOSS', 'HURL', 'FLING', 'PITCH'),
      g('___ MAN', 'BAT', 'SPIDER', 'SUPER', 'IRON'),
    ],
  },
  {
    groups: [
      g('Cheeses', 'BRIE', 'GOUDA', 'FETA', 'CHEDDAR'),
      g('Colours', 'TEAL', 'MAROON', 'INDIGO', 'CORAL'),
      g('Trees', 'OAK', 'MAPLE', 'BIRCH', 'ELM'),
      g('Hidden numbers', 'STONE', 'WEIGHT', 'TENNIS', 'FOURTH'),
    ],
  },
  {
    groups: [
      g('Fruits', 'BANANA', 'CHERRY', 'MANGO', 'PEACH'),
      g('Cloud types', 'CIRRUS', 'CUMULUS', 'STRATUS', 'NIMBUS'),
      g('Tech companies', 'APPLE', 'ORACLE', 'META', 'TESLA'),
      g('Famous Bobs', 'MARLEY', 'DYLAN', 'ROSS', 'HOPE'),
    ],
  },
  {
    groups: [
      g('Playing card ranks', 'ACE', 'KING', 'QUEEN', 'JACK'),
      g('Metals', 'IRON', 'TIN', 'ZINC', 'COPPER'),
      g('Ballroom dances', 'WALTZ', 'SALSA', 'TANGO', 'SAMBA'),
      g('Things you can break', 'RECORD', 'SILENCE', 'ICE', 'NEWS'),
    ],
  },
  {
    groups: [
      g('Haircuts', 'BANGS', 'BOB', 'MULLET', 'PIXIE'),
      g('Disney films', 'FROZEN', 'MOANA', 'ENCANTO', 'BRAVE'),
      g('Weather', 'HAIL', 'SLEET', 'DRIZZLE', 'GALE'),
      g('Space things', 'ORBIT', 'COMET', 'NEBULA', 'QUASAR'),
    ],
  },
  {
    groups: [
      g('Fish', 'SALMON', 'TROUT', 'COD', 'BASS'),
      g('Orchestra instruments', 'DRUM', 'FLUTE', 'HARP', 'OBOE'),
      g('Insects', 'ANT', 'WASP', 'MOTH', 'BEETLE'),
      g('Chinese zodiac', 'RAT', 'OX', 'TIGER', 'DRAGON'),
    ],
  },
  {
    groups: [
      g('Kitchen utensils', 'WHISK', 'LADLE', 'SPATULA', 'TONGS'),
      g('Exercises', 'SQUAT', 'LUNGE', 'PLANK', 'CRUNCH'),
      g('Tennis terms', 'ACE', 'DEUCE', 'LOVE', 'VOLLEY'),
      g('Clue characters', 'MUSTARD', 'PLUM', 'PEACOCK', 'SCARLET'),
    ],
  },
  {
    groups: [
      g('Capital cities', 'PARIS', 'ROME', 'LIMA', 'OSLO'),
      g('Hats', 'BERET', 'FEDORA', 'BEANIE', 'TURBAN'),
      g('Knots', 'REEF', 'BOWLINE', 'GRANNY', 'HITCH'),
      g('Palindromes', 'LEVEL', 'RADAR', 'CIVIC', 'KAYAK'),
    ],
  },
  {
    groups: [
      g('Shades of blue', 'NAVY', 'AZURE', 'CYAN', 'COBALT'),
      g('Breads', 'RYE', 'NAAN', 'BAGEL', 'SOURDOUGH'),
      g('Things with teeth', 'COMB', 'SAW', 'ZIPPER', 'GEAR'),
      g('Silent first letter', 'KNIFE', 'WRITE', 'GNOME', 'PSALM'),
    ],
  },
  {
    groups: [
      g('Currencies', 'PESO', 'RAND', 'WON', 'DINAR'),
      g('Birds', 'ROBIN', 'FINCH', 'HERON', 'RAVEN'),
      g('Baby animals', 'CUB', 'KID', 'CALF', 'JOEY'),
      g('Famous scientists', 'CURIE', 'NEWTON', 'DARWIN', 'HAWKING'),
    ],
  },
];
