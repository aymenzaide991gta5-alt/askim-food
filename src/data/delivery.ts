import { DeliveryZone, Wilaya } from '../types/menu';

export const DEFAULT_WILAYA_ID = 'annaba';

export const DEFAULT_WILAYAS: Wilaya[] = [
  {
    id: 'annaba',
    name: 'عنابة',
    openTime: '11:00',
    closeTime: '22:00',
    whatsappNumber: '213557005094',
    minDeliveryFee: 100,
  },
];

export interface AnnabaZoneSeed {
  slug: string;
  name: string;
  elhadjarPrice: number;
  sidiammarPrice: number;
}

export const ANNABA_ZONE_SEEDS: AnnabaZoneSeed[] = [
  { slug: 'elhadjar', name: 'الحجار', elhadjarPrice: 100, sidiammarPrice: 200 },
  { slug: 'sidiammar', name: 'سيدي عمار', elhadjarPrice: 200, sidiammarPrice: 100 },
  { slug: 'chabia', name: 'الشعيبة', elhadjarPrice: 150, sidiammarPrice: 100 },
  { slug: 'elbouni', name: 'البوني', elhadjarPrice: 150, sidiammarPrice: 200 },
  { slug: 'boukhadra', name: 'بوخضرة', elhadjarPrice: 150, sidiammarPrice: 200 },
  { slug: 'annaba_centre', name: 'عنابة وسط', elhadjarPrice: 250, sidiammarPrice: 300 },
  { slug: 'sidisalem', name: 'سيدي سالم', elhadjarPrice: 200, sidiammarPrice: 250 },
  { slug: 'chabou', name: 'شابو', elhadjarPrice: 250, sidiammarPrice: 300 },
  { slug: 'sidiachour', name: 'سيدي عاشور', elhadjarPrice: 200, sidiammarPrice: 150 },
  { slug: 'berrhal', name: 'برحال', elhadjarPrice: 350, sidiammarPrice: 350 },
  { slug: 'ainelberda', name: 'عين الباردة', elhadjarPrice: 300, sidiammarPrice: 350 },
  { slug: 'elhadjar_centre', name: 'الحجار مركز', elhadjarPrice: 100, sidiammarPrice: 200 },
  { slug: 'ouedelaneb', name: 'واد العنب', elhadjarPrice: 350, sidiammarPrice: 300 },
  { slug: 'treat', name: 'تريعات', elhadjarPrice: 400, sidiammarPrice: 400 },
  { slug: 'chetaibi', name: 'شطايبي', elhadjarPrice: 600, sidiammarPrice: 600 },
  { slug: 'seraidi', name: 'سرايدي', elhadjarPrice: 450, sidiammarPrice: 450 },
  { slug: 'other_annaba', name: 'مناطق أخرى في عنابة', elhadjarPrice: 300, sidiammarPrice: 300 },
];

export const DEFAULT_DELIVERY_ZONES: DeliveryZone[] = [
  ...ANNABA_ZONE_SEEDS.map((z) => ({
    id: `elhadjar__${z.slug}`,
    wilayaId: DEFAULT_WILAYA_ID,
    branchId: 'elhadjar',
    name: z.name,
    price: z.elhadjarPrice,
  })),
  ...ANNABA_ZONE_SEEDS.map((z) => ({
    id: `sidiammar__${z.slug}`,
    wilayaId: DEFAULT_WILAYA_ID,
    branchId: 'sidiammar',
    name: z.name,
    price: z.sidiammarPrice,
  })),
];
