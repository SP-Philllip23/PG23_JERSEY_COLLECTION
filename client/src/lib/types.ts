export type Photo = { id: number; url: string };

export type Jersey = {
  id: number;
  club: string;
  season: string;
  kitType: string;
  playerName: string | null;
  playerNumber: string | null;
  league: string | null;
  competition: string | null;
  brand: string | null;
  sponsor: string | null;
  size: string | null;
  condition: string;
  version: string;
  signed: boolean;
  favorite: boolean;
  primaryColor: string;
  secondaryColor: string;
  acquiredOn: string | null;
  pricePaid: number | null;
  notes: string | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  photos: Photo[];
};

export type JerseyInput = Omit<Jersey, 'id' | 'isSample' | 'createdAt' | 'updatedAt' | 'photos'>;

// Choices offered in the form and filters. Edit these lists to suit your collection.
export const KIT_TYPES = [
  'Home',
  'Away',
  'Third',
  'Fourth',
  'Goalkeeper',
  'Special edition',
  'Retro',
  'Training',
];

export const CONDITIONS = ['Brand new with tags', 'Mint', 'Excellent', 'Good', 'Fair', 'Worn'];

export const VERSIONS = ['Replica', 'Authentic', 'Player issue', 'Match worn'];

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Kids'];
