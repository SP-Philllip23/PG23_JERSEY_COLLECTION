export type Photo = { id: number; url: string };

export type User = {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'member';
  avatarUrl: string | null;
  pendingEmail: string | null;
  handle: string | null;
  isPublic: boolean;
  bio: string | null;
  createdAt: string;
};

export type Jersey = {
  id: number;
  userId: number | null;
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
  /** What the owner thinks it's worth now. Like the price, only the owner sees it. */
  estimatedValue: number | null;
  notes: string | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  photos: Photo[];
  likes: number;
  likedByMe: boolean;
};

export type JerseyInput = Omit<
  Jersey,
  'id' | 'userId' | 'isSample' | 'createdAt' | 'updatedAt' | 'photos' | 'likes' | 'likedByMe'
>;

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

export const PRIORITIES = ['Must have', 'Want', 'Nice to have'] as const;
export type Priority = (typeof PRIORITIES)[number];

/** A shirt the user wants but doesn't own yet. Private to them. */
export type Wish = {
  id: number;
  club: string;
  season: string | null;
  kitType: string;
  playerName: string | null;
  playerNumber: string | null;
  version: string;
  size: string | null;
  priority: Priority;
  budget: number | null;
  link: string | null;
  notes: string | null;
  primaryColor: string;
  secondaryColor: string;
  createdAt: string;
  updatedAt: string;
};

export type WishInput = Omit<Wish, 'id' | 'createdAt' | 'updatedAt'>;

export type RestoreResult = {
  jerseysAdded: number;
  jerseysSkipped: number;
  wishesAdded: number;
  wishesSkipped: number;
  photosAdded: number;
  avatarRestored: boolean;
  problems: string[];
};

export type ImportResult = {
  added: number;
  skipped: number;
  errors: { row: number; message: string }[];
};

/** A member who chose to share their collection publicly. */
export type PublicMember = {
  name: string;
  handle: string;
  bio: string | null;
  avatarUrl: string | null;
  memberSince: string;
  jerseyCount: number;
  likeCount: number;
};

/** A much-liked shirt from someone's public collection. */
export type PopularJersey = { jersey: Jersey; owner: { name: string; handle: string } };

/** Whole-site automatic backups (site owner only). */
export type AutoBackupStatus = {
  everyDays: number;
  keep: number;
  folder: string;
  backups: { name: string; size: number; createdAt: string }[];
};

export type PublicCollection = PublicMember & { jerseys: Jersey[] };
