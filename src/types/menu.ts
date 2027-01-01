export type DefaultCategoryId =
  | 'offers'
  | 'petit_pain'
  | 'pain_maison'
  | 'panini'
  | 'grec'
  | 'egyptien'
  | 'sous_marin'
  | 'burger'
  | 'tacos_classic'
  | 'maxy_tacos'
  | 'crunchy_tacos'
  | 'crespy_tacos'
  | 'askim_tacos'
  | 'fajitas'
  | 'galette'
  | 'salade'
  | 'cheese_fries'
  | 'gratin'
  | 'panuzzo'
  | 'tasty_crousty'
  | 'crespy_fromage'
  | 'crespy_chicken'
  | 'pizza_rouge'
  | 'pizza_blanche'
  | 'souffle'
  | 'makloub'
  | 'frites'
  | 'supplements'
  | 'sauces'
  | 'drinks';

export type CategoryId = string;

export type CategoryGroupId =
  | 'all'
  | 'offers'
  | 'tacos'
  | 'sandwiches'
  | 'burgers'
  | 'pizzas'
  | 'crispy'
  | 'extras'
  | 'drinks';

export interface MenuCategory {
  id: CategoryId;
  ar: string;
  fr: string;
  image: string;
  group: Exclude<CategoryGroupId, 'all'>;
}

export interface MenuItem {
  id: number;
  cat: CategoryId;
  ar: string;
  fr: string;
  price: number;
  img: string;
  note?: string;
  volumeMl?: number;
  ingredients?: string;
  available?: boolean;
  branchAvailability?: Record<string, boolean>;
}

export type CartMap = Record<number, number>;

export interface CartLine extends MenuItem {
  qty: number;
}

export interface RandomCartBatchItem {
  id: number;
  qty: number;
}

export interface RandomCartBatch {
  batchId: string;
  number: number;
  createdAt: string;
  items: RandomCartBatchItem[];
}

export interface RandomCartBatchView {
  batchId: string;
  number: number;
  createdAt: string;
  lines: CartLine[];
  subtotal: number;
}

export interface Wilaya {
  id: string;
  name: string;
  openTime?: string;
  closeTime?: string;
  whatsappNumber?: string;
  minDeliveryFee?: number;
}

export interface DeliveryZone {
  id: string;
  wilayaId: string;
  branchId: string;
  name: string;
  price: number;
}

export interface BranchInfo {
  id: string;
  wilayaId?: string;
  name: string;
  address: string;
  phone: string;
  phones?: string[];
  location?: CustomerLocation | null;
  googleMapsUrl?: string;
}

export interface CustomerLocation {
  lat: number;
  lng: number;
}

export type SaucePreference = 'both' | 'spicy' | 'mayo' | 'none';

export interface OrderFormState {
  wilayaId?: string;
  wilayaName?: string;
  branch: string;
  zoneId?: string;
  zoneName?: string;
  name: string;
  phone: string;
  address: string;
  saucePreference?: SaucePreference;
  location?: CustomerLocation | null;
}

export interface OrderValidationResult {
  valid: boolean;
  error?: string;
}

export interface OrderLineSnapshot {
  id: number;
  ar: string;
  fr: string;
  price: number;
  qty: number;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  wilayaName?: string;
  zoneName?: string;
  branchId: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  address: string;
  saucePreference?: SaucePreference;
  items: OrderLineSnapshot[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export interface ItemLikesState {
  count: number;
  likedByMe: boolean;
}

export type LikesMap = Record<number, ItemLikesState>;

export interface CommentReply {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
  isOwner: boolean;
  hearts: number;
  heartedByMe: boolean;
  ownerHearted: boolean;
}

export interface ItemComment {
  id: string;
  itemId: number;
  authorName: string;
  text: string;
  createdAt: string;
  hearts: number;
  heartedByMe: boolean;
  ownerHearted: boolean;
  replies: CommentReply[];
  wilayaId?: string;
  wilayaName?: string;
}

export type CommentsMap = Record<number, ItemComment[]>;

export type StatsPeriod = 'all' | 'today' | 'week' | 'month';

export type StoreStatusMode = 'auto' | 'open' | 'closed';

export interface BranchStatusOverride {
  mode: StoreStatusMode;
  reason: string;
}

export interface StoreSettings {
  openTime: string;
  closeTime: string;
  mode: StoreStatusMode;
  reason: string;
  whatsappNumber?: string;
  deliveryFee?: number;
  adminPassword?: string;
  branchOverrides?: Record<string, BranchStatusOverride>;
}

export interface EvaluatedStoreStatus {
  isOpen: boolean;
  label: string;
  reason: string;
  hoursLabel: string;
  mode: StoreStatusMode;
}

export interface EvaluatedBranchStatus extends EvaluatedStoreStatus {
  branchId: string;
  branchName: string;
  source: 'global' | 'wilaya' | 'branch' | 'schedule';
}

