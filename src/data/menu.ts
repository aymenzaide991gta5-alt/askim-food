import { BranchInfo, CategoryGroupId, MenuCategory, MenuItem } from '../types/menu';

export const IMAGES = {
  hero: '/src/assets/images/hero_askim_feast_1798240536140.jpg',
  offerTwo: '/src/assets/images/offer_crispy_box_two_1798244986413.jpg',
  offerFamily: '/src/assets/images/offer_family_crispy_box_1798244986712.jpg',
  tacos: '/assets/menu/tacos_classic.jpg',
  burger: '/assets/menu/burger.jpg',
  pizza: '/assets/menu/pizza_rouge.jpg',
  crispy: '/assets/menu/crespy_chicken.jpg',
  drinks: '/src/assets/images/cat_drinks_algerian_1798240537253.jpg',
  petit_pain: '/assets/menu/petit_pain.jpg',
  pain_maison: '/assets/menu/pain_maison.jpg',
  panini: '/assets/menu/panini.jpg',
  grec: '/assets/menu/grec.jpg',
  egyptien: '/assets/menu/egyptien.jpg',
  sous_marin: '/assets/menu/sous_marin.jpg',
  maxy_tacos: '/assets/menu/maxy_tacos.jpg',
  crunchy_tacos: '/assets/menu/crunchy_tacos.jpg',
  crespy_tacos: '/assets/menu/crespy_tacos.jpg',
  askim_tacos: '/assets/menu/askim_tacos.jpg',
  fajitas: '/assets/menu/fajitas.jpg',
  galette: '/assets/menu/galette.jpg',
  salade: '/assets/menu/salade.jpg',
  cheese_fries: '/assets/menu/cheese_fries.jpg',
  gratin: '/assets/menu/gratin.jpg',
  panuzzo: '/assets/menu/panuzzo.jpg',
  tasty_crousty: '/assets/menu/tasty_crousty.jpg',
  crespy_fromage: '/assets/menu/crespy_fromage.jpg',
  crespy_chicken: '/assets/menu/crespy_chicken.jpg',
  pizza_rouge: '/assets/menu/pizza_rouge.jpg',
  pizza_blanche: '/assets/menu/pizza_blanche.jpg',
  souffle: '/assets/menu/souffle.jpg',
  makloub: '/assets/menu/makloub.jpg',
  frites: '/assets/menu/frites.jpg',
} as const;

export const WHATSAPP_NUMBER = '213557005094';
export const WHATSAPP_DISPLAY = '0557005094';
export const INSTAGRAM_URL = 'https://www.instagram.com/askimfood/';
export const FACEBOOK_URL = 'https://www.facebook.com/askimfood23/';
export const DELIVERY_MIN_FEE = 100;
export const OPEN_HOUR = 11;
export const CLOSE_HOUR = 22;
export const DELIVERY_AREAS =
  'الحجار، سيدي عمار، البوني، الذرعان، شبيطة وغيرها من بلديات عنابة والمناطق المجاورة.';

export const BRANCHES: BranchInfo[] = [
  {
    id: 'elhadjar',
    wilayaId: 'annaba',
    name: 'الحجار (المقر الرئيسي)',
    address: 'الطريق الوطني N21، الحجار (QPXP+FW8)',
    phone: '0655717523',
    location: { lat: 36.798662, lng: 7.737328 },
  },
  {
    id: 'sidiammar',
    wilayaId: 'annaba',
    name: 'سيدي عمار (Askim Food+)',
    address: 'بلدية سيدي عمار، عنابة',
    phone: '0672944128',
    location: { lat: 36.8175, lng: 7.71778 },
  },
];

export const CATEGORY_GROUPS: { id: CategoryGroupId; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'offers', label: 'العروض' },
  { id: 'tacos', label: 'الطاكوس والغاليت' },
  { id: 'sandwiches', label: 'السندويتشات' },
  { id: 'burgers', label: 'البرغر' },
  { id: 'pizzas', label: 'البيتزا والسوفلي' },
  { id: 'crispy', label: 'الكريسبي والفريت' },
  { id: 'extras', label: 'الإضافات والصوصات' },
  { id: 'drinks', label: 'المشروبات والمياه' },
];

export const MENU_CATEGORIES: MenuCategory[] = [
  { id: 'offers', ar: 'العروض', fr: 'OFFRES SPÉCIALES', image: IMAGES.hero, group: 'offers' },
  { id: 'petit_pain', ar: 'خبز صغير (بوتي بان)', fr: 'PETIT PAIN', image: IMAGES.petit_pain, group: 'sandwiches' },
  { id: 'pain_maison', ar: 'خبز الدار (بان ميزون)', fr: 'PAIN MAISON', image: IMAGES.pain_maison, group: 'sandwiches' },
  { id: 'panini', ar: 'بانيني', fr: 'PANINI', image: IMAGES.panini, group: 'sandwiches' },
  { id: 'grec', ar: 'غريك', fr: 'GREC', image: IMAGES.grec, group: 'sandwiches' },
  { id: 'egyptien', ar: 'إيجيبسيان', fr: 'EGYPTIEN', image: IMAGES.egyptien, group: 'sandwiches' },
  { id: 'sous_marin', ar: 'سوماران', fr: 'SOUS-MARIN', image: IMAGES.sous_marin, group: 'sandwiches' },
  { id: 'burger', ar: 'برغر', fr: 'BURGER', image: IMAGES.burger, group: 'burgers' },
  { id: 'tacos_classic', ar: 'طاكوس كلاسيك', fr: 'TACOS CLASSIC', image: IMAGES.tacos, group: 'tacos' },
  { id: 'maxy_tacos', ar: 'ماكسي طاكوس', fr: 'MAXY TACOS', image: IMAGES.maxy_tacos, group: 'tacos' },
  { id: 'crunchy_tacos', ar: 'كرانشي طاكوس', fr: 'CRUNCHY TACOS', image: IMAGES.crunchy_tacos, group: 'tacos' },
  { id: 'crespy_tacos', ar: 'كريسبي طاكوس', fr: 'CRESPY TACOS', image: IMAGES.crespy_tacos, group: 'tacos' },
  { id: 'askim_tacos', ar: 'أشكيم طاكوس', fr: 'ASKIM TACOS', image: IMAGES.askim_tacos, group: 'tacos' },
  { id: 'fajitas', ar: 'فاهيتاس', fr: 'FAJITAS', image: IMAGES.fajitas, group: 'tacos' },
  { id: 'galette', ar: 'غاليت', fr: 'GALETTE', image: IMAGES.galette, group: 'tacos' },
  { id: 'salade', ar: 'سلطة', fr: 'SALADE', image: IMAGES.salade, group: 'extras' },
  { id: 'cheese_fries', ar: 'تشيز فرايز', fr: 'CHEESE FRIES', image: IMAGES.cheese_fries, group: 'crispy' },
  { id: 'gratin', ar: 'غراتان', fr: 'GRATIN', image: IMAGES.gratin, group: 'crispy' },
  { id: 'panuzzo', ar: 'بانوزو', fr: 'PANUZZO', image: IMAGES.panuzzo, group: 'pizzas' },
  { id: 'tasty_crousty', ar: 'تايستي كروستي', fr: 'TASTY CROUSTY', image: IMAGES.tasty_crousty, group: 'crispy' },
  { id: 'crespy_fromage', ar: 'كريسبي فروماج', fr: 'CRESPY FROMAGE', image: IMAGES.crespy_fromage, group: 'crispy' },
  { id: 'crespy_chicken', ar: 'كريسبي تشيكن', fr: 'CRESPY CHICKEN', image: IMAGES.crespy_chicken, group: 'crispy' },
  { id: 'pizza_rouge', ar: 'بيتزا صوص روج', fr: 'PIZZA SAUCE ROUGE', image: IMAGES.pizza_rouge, group: 'pizzas' },
  { id: 'pizza_blanche', ar: 'بيتزا صوص بلونش', fr: 'PIZZA SAUCE BLANCHE', image: IMAGES.pizza_blanche, group: 'pizzas' },
  { id: 'souffle', ar: 'سوفلي', fr: 'SOUFFLÉ', image: IMAGES.souffle, group: 'pizzas' },
  { id: 'makloub', ar: 'مقلوب', fr: 'MAKLOUB', image: IMAGES.makloub, group: 'sandwiches' },
  { id: 'frites', ar: 'فريت (بطاطا مقلية)', fr: 'FRITES', image: IMAGES.frites, group: 'crispy' },
  { id: 'supplements', ar: 'إضافات', fr: 'SUPPLÉMENTS', image: IMAGES.cheese_fries, group: 'extras' },
  { id: 'sauces', ar: 'صوصات', fr: 'SAUCES', image: IMAGES.frites, group: 'extras' },
  { id: 'drinks', ar: 'المشروبات الغازية والمياه', fr: 'BOISSONS & EAU (≤ 1L)', image: IMAGES.drinks, group: 'drinks' },
];

const FLAVOR_AR: Record<string, string> = {
  'POULET': 'دجاج',
  'VIANDE HACHÉE': 'لحم مفروم',
  'POULET HACHÉ': 'دجاج مفروم',
  'MERGUEZ (SPÉCIAL)': 'مرقاز (سباسيال)',
  'MERGUEZ(SPÉCIAL)': 'مرقاز (سباسيال)',
  'KEBDA': 'كبدة',
  'MEXICAIN': 'مكسيكان',
  'POULET MARINÉ': 'دجاج ماريني',
  'MIXTE VIANDE': 'ميكس لحوم',
  'MIXTE VIANDE 3': 'ميكس 3 لحوم',
  'TRIPLE MIXTE VIANDE': 'تريبل ميكس لحوم',
  '3 FROMAGES': '3 أجبان',
  '4 FROMAGES': '4 أجبان',
  '5 FROMAGES': '5 أجبان',
  '2 FROMAGES': 'جبنين',
  'SPÉCIAL': 'سباسيال',
  'THON': 'تونة',
  'POULET PANÉ': 'دجاج باني',
  'GRATINÉ GRUYÈRE': 'غراتيني غرويار',
  'SUPPLÉMENT GRUYÈRE': 'إضافة غرويار',
  'STICKS': 'ستيكس',
  'NUGGETS': 'ناغتس',
  'CORDON BLEU': 'كوردون بلو',
  'EXTRA (SPÉCIAL)': 'إكسترا سباسيال',
  'EXTRA': 'إكسترا',
  'CLASSIC': 'كلاسيك',
  'EXTRA CHEESE': 'إكسترا تشيز',
  'CRESPY': 'كريسبي',
  'GRUYÈRE': 'غرويار',
  'ROUGE': 'جبن أحمر',
  'GOUDA': 'غودا',
  'CAMEMBERT': 'كاممبير',
  'CHEDDAR': 'شيدر',
  'MIXTE FROMAGE': 'ميكس أجبان',
  'FROMAGE DE CHÈVRE': 'جبن الماعز',
  'MOZZARELLA': 'موتزاريلا',
  'ŒUF': 'بيضة',
  'MERGUEZ': 'مرقاز',
  'FROMAGE BLANC': 'جبن أبيض',
  'FRITES SÉPARÉES': 'فريت منفصلة',
};

let nextId = 1;
function makeItems(
  cat: MenuItem['cat'],
  _categoryImg: string,
  prefixAr: string,
  rows: Array<[fr: string, price: number, arOverride?: string, note?: string, volumeMl?: number]>
): MenuItem[] {
  return rows.map(([fr, price, arOverride, note, volumeMl]) => ({
    id: nextId++,
    cat,
    ar: arOverride ?? (prefixAr ? `${prefixAr} ${FLAVOR_AR[fr] ?? fr}` : (FLAVOR_AR[fr] ?? fr)),
    fr,
    price,
    img: '',
    note,
    volumeMl,
  }));
}

export const DEFAULT_MENU: MenuItem[] = [
  // العروض (Offers - preserved from original site + real box deals with distinct photos)
  {
    id: nextId++,
    cat: 'offers',
    ar: 'عرض 100 ألف يشبّعك',
    fr: 'Galette mexicaine + galette poulet + boisson 1L',
    price: 1000,
    img: IMAGES.hero,
    note: 'غاليت مكسيكان + غاليت دجاج + مشروب 1 لتر',
  },
  {
    id: nextId++,
    cat: 'offers',
    ar: 'كريسبي بوكس (شخصين)',
    fr: 'Crespy Box (2 Personnes)',
    price: 1500,
    img: IMAGES.offerTwo,
    note: 'تشكيلة كريسبي تشيكن مع فريت وصوصات لشخصين',
  },
  {
    id: nextId++,
    cat: 'offers',
    ar: 'سباسيال كريسبي بوكس عائلي (4 أشخاص)',
    fr: 'Spécial Crespy Box (Familial 4 Personnes)',
    price: 3000,
    img: IMAGES.offerFamily,
    note: 'بوكس عائلي مشكل يكفي 4 أشخاص',
  },

  // Slide 1: PETIT PAIN
  ...makeItems('petit_pain', IMAGES.burger, 'بوتي بان', [
    ['POULET', 300],
    ['VIANDE HACHÉE', 350],
    ['POULET HACHÉ', 300],
    ['MERGUEZ (SPÉCIAL)', 400],
    ['KEBDA', 350],
    ['MEXICAIN', 350],
    ['POULET MARINÉ', 350],
    ['MIXTE VIANDE 3', 500],
    ['3 FROMAGES', 600],
    ['SPÉCIAL', 450],
  ]),

  // Slide 1: PAIN MAISON
  ...makeItems('pain_maison', IMAGES.burger, 'بان ميزون', [
    ['POULET', 300],
    ['VIANDE HACHÉE', 350],
    ['MERGUEZ (SPÉCIAL)', 400],
    ['KEBDA', 350],
    ['MEXICAIN', 350],
    ['POULET MARINÉ', 350],
    ['MIXTE VIANDE', 350],
    ['3 FROMAGES', 600],
    ['SPÉCIAL', 450],
  ]),

  // Slide 1: PANINI
  ...makeItems('panini', IMAGES.burger, 'بانيني', [
    ['THON', 300],
    ['POULET', 250],
    ['VIANDE HACHÉE', 300],
    ['POULET HACHÉ', 250],
    ['MERGUEZ (SPÉCIAL)', 350],
    ['KEBDA', 300],
    ['POULET MARINÉ', 300],
    ['MEXICAIN', 300],
    ['3 FROMAGES', 450],
    ['5 FROMAGES', 550],
    ['SPÉCIAL', 400],
  ]),

  // Slide 2: GREC
  ...makeItems('grec', IMAGES.burger, 'غريك', [
    ['POULET', 450],
    ['VIANDE HACHÉE', 500],
    ['POULET HACHÉ', 450],
    ['MERGUEZ (SPÉCIAL)', 550],
    ['KEBDA', 500],
    ['MEXICAIN', 500],
    ['MIXTE VIANDE', 500],
    ['POULET MARINÉ', 500],
    ['3 FROMAGES', 700],
    ['5 FROMAGES', 900],
    ['SPÉCIAL', 650],
  ]),

  // Slide 2: EGYPTIEN
  ...makeItems('egyptien', IMAGES.burger, 'إيجيبسيان', [
    ['POULET', 400],
    ['VIANDE HACHÉE', 450],
    ['POULET HACHÉ', 400],
    ['MERGUEZ (SPÉCIAL)', 450],
    ['KEBDA', 450],
    ['MEXICAIN', 450],
    ['POULET MARINÉ', 450],
    ['MIXTE VIANDE', 450],
    ['3 FROMAGES', 600],
    ['5 FROMAGES', 750],
    ['SPÉCIAL', 650],
  ]),

  // Slide 2: SOUS-MARIN
  ...makeItems('sous_marin', IMAGES.burger, 'سوماران', [
    ['POULET', 450],
    ['VIANDE HACHÉE', 500],
    ['POULET HACHÉ', 450],
    ['MERGUEZ (SPÉCIAL)', 550],
    ['KEBDA', 500],
    ['MEXICAIN', 500],
    ['POULET MARINÉ', 450],
    ['MIXTE VIANDE', 450],
    ['3 FROMAGES', 750],
    ['5 FROMAGES', 900],
    ['SPÉCIAL', 650],
  ]),

  // Slide 3: BURGER
  ...makeItems('burger', IMAGES.burger, '', [
    ['CHEESE BURGER', 250, 'تشيز برغر'],
    ['CHICKEN BURGER', 200, 'تشيكن برغر'],
    ['DOUBLE CHEESE', 350, 'دبل تشيز برغر'],
    ['DOUBLE CHICKEN', 300, 'دبل تشيكن برغر'],
    ['BURGER ROYAL', 450, 'برغر رويال'],
    ['CRISPY BURGER', 400, 'كريسبي برغر'],
    ['BURGER MIXTE', 400, 'برغر ميكس'],
    ['BURGER BARBECUE', 450, 'برغر باربيكيو'],
    ['DOUBLE MIXTE', 550, 'دبل ميكس برغر'],
    ['BURGER PANACHÉ', 700, 'برغر باناشي'],
    ['ASKIM BURGER', 700, 'أشكيم برغر'],
    ['SMASH BURGER', 800, 'سماش برغر'],
    ['BURGER STICKS', 850, 'برغر ستيكس'],
    ['BIG MAC', 1100, 'بيغ ماك'],
    ['BURGER SPÉCIAL', 900, 'برغر سباسيال'],
  ]),

  // Slide 3: TACOS CLASSIC
  ...makeItems('tacos_classic', IMAGES.tacos, 'طاكوس كلاسيك', [
    ['POULET', 450],
    ['VIANDE HACHÉE', 500],
    ['POULET HACHÉ', 450],
    ['MERGUEZ (SPÉCIAL)', 500],
    ['KEBDA', 500],
    ['MEXICAIN', 500],
    ['POULET PANÉ', 450],
    ['POULET MARINÉ', 500],
    ['MIXTE VIANDE', 500],
    ['3 FROMAGES', 650],
    ['SPÉCIAL', 600],
    ['GRATINÉ GRUYÈRE', 650],
    ['STICKS', 600],
    ['NUGGETS', 700],
    ['CORDON BLEU', 750],
  ]),

  // Slide 3: MAXY TACOS
  ...makeItems('maxy_tacos', IMAGES.tacos, 'ماكسي طاكوس', [
    ['POULET', 800],
    ['POULET PANÉ', 850],
    ['VIANDE HACHÉE', 850],
    ['POULET HACHÉ', 800],
    ['MERGUEZ (SPÉCIAL)', 1000],
    ['KEBDA', 850],
    ['MEXICAIN', 850],
    ['POULET MARINÉ', 900],
    ['MIXTE VIANDE', 900],
    ['TRIPLE MIXTE VIANDE', 1000],
    ['3 FROMAGES', 1200],
    ['5 FROMAGES', 1400],
    ['SPÉCIAL', 1100],
    ['GRATINÉ GRUYÈRE', 1500],
    ['CORDON BLEU', 1400],
    ['NUGGETS', 1300],
  ]),

  // Slide 4: CRUNCHY TACOS
  ...makeItems('crunchy_tacos', IMAGES.tacos, 'كرانشي طاكوس', [
    ['POULET', 750],
    ['POULET PANÉ', 800],
    ['VIANDE HACHÉE', 800],
    ['POULET HACHÉ', 750],
    ['MERGUEZ (SPÉCIAL)', 900],
    ['KEBDA', 800],
    ['MEXICAIN', 800],
    ['POULET MARINÉ', 800],
    ['MIXTE VIANDE', 800],
    ['3 FROMAGES', 1000],
    ['5 FROMAGES', 1200],
    ['SPÉCIAL', 1100],
    ['GRATINÉ GRUYÈRE', 1250],
    ['CORDON BLEU', 1300],
    ['NUGGETS', 1200],
  ]),

  // Slide 4: CRESPY TACOS
  ...makeItems('crespy_tacos', IMAGES.tacos, 'كريسبي طاكوس', [
    ['POULET', 600],
    ['POULET PANÉ', 650],
    ['VIANDE HACHÉE', 650],
    ['POULET HACHÉ', 600],
    ['MERGUEZ (SPÉCIAL)', 700],
    ['KEBDA', 650],
    ['MEXICAIN', 650],
    ['POULET MARINÉ', 650],
    ['MIXTE VIANDE', 650],
    ['SUPPLÉMENT GRUYÈRE', 750],
    ['3 FROMAGES', 900],
    ['5 FROMAGES', 1100],
    ['SPÉCIAL', 750],
    ['EXTRA (SPÉCIAL)', 900],
    ['GRATINÉ GRUYÈRE', 850],
  ]),

  // Slide 4: ASKIM TACOS
  ...makeItems('askim_tacos', IMAGES.tacos, 'أشكيم طاكوس', [
    ['CLASSIC', 600],
    ['SPÉCIAL', 800],
    ['3 FROMAGES', 1000],
  ]),

  // Slide 5: FAJITAS
  ...makeItems('fajitas', IMAGES.tacos, 'فاهيتاس', [
    ['POULET', 600],
    ['VIANDE HACHÉE', 650],
    ['POULET HACHÉ', 600],
    ['MERGUEZ (SPÉCIAL)', 750],
    ['KEBDA', 650],
    ['MEXICAIN', 650],
    ['POULET MARINÉ', 650],
    ['MIXTE VIANDE', 650],
    ['3 FROMAGES', 850],
    ['5 FROMAGES', 1150],
    ['EXTRA', 1250],
  ]),

  // Slide 5: GALETTE
  ...makeItems('galette', IMAGES.tacos, 'غاليت', [
    ['POULET', 350],
    ['VIANDE HACHÉE', 400],
    ['KEBDA', 400],
    ['MERGUEZ (SPÉCIAL)', 450],
    ['MIXTE VIANDE', 400],
    ['POULET MARINÉ', 400],
    ['MEXICAIN', 400],
    ['SPÉCIAL', 500],
  ]),

  // Slide 5: SALADE
  ...makeItems('salade', IMAGES.crispy, '', [
    ['SALADE FRAÎCHE', 250, 'سلطة طازجة'],
    ['CHICKEN SALAD', 350, 'سلطة دجاج'],
    ['SALADE DE THON', 400, 'سلطة تونة'],
    ['SALADE CÉSAR', 500, 'سلطة سيزار'],
  ]),

  // Slide 6: CHEESE FRIES
  ...makeItems('cheese_fries', IMAGES.crispy, 'تشيز فرايز', [
    ['CLASSIC', 400],
    ['GRUYÈRE', 600],
    ['ROUGE', 600],
    ['GOUDA', 600],
    ['CAMEMBERT', 500],
    ['MIXTE FROMAGE', 650],
    ['3 FROMAGES', 900],
    ['5 FROMAGES', 1100],
    ['SPÉCIAL', 750],
  ]),

  // Slide 6: GRATIN
  ...makeItems('gratin', IMAGES.crispy, 'غراتان', [
    ['POULET', 600],
    ['VIANDE HACHÉE', 650],
    ['POULET HACHÉ', 650],
    ['MERGUEZ (SPÉCIAL)', 700],
    ['KEBDA', 700],
    ['POULET MARINÉ', 650],
    ['3 FROMAGES', 900],
    ['CRESPY', 650],
    ['CORDON BLEU', 850],
    ['NUGGETS', 800],
    ['5 FROMAGES', 1200],
    ['SPÉCIAL', 900],
    ['MIXTE VIANDE', 700],
  ]),

  // Slide 6: PANUZZO
  ...makeItems('panuzzo', IMAGES.pizza, 'بانوزو', [
    ['POULET', 600],
    ['VIANDE HACHÉE', 650],
    ['MERGUEZ (SPÉCIAL)', 650],
    ['POULET MARINÉ', 650],
    ['MIXTE VIANDE', 650],
    ['3 FROMAGES', 800],
    ['5 FROMAGES', 1100],
    ['EXTRA CHEESE', 1300],
    ['PANUZZO DU CHEF', 1500, 'بانوزو الشاف'],
  ]),

  // Slide 7: TASTY CROUSTY
  ...makeItems('tasty_crousty', IMAGES.crispy, 'تايستي كروستي', [
    ['SWEET SAUCE', 650, 'تايستي كروستي سويت صوص'],
    ['SPICY SAUCE', 650, 'تايستي كروستي سبايسي صوص'],
    ['MIXTE SAUCE', 750, 'تايستي كروستي ميكس صوص'],
    ['SPÉCIAL', 900],
  ]),

  // Slide 7: CRESPY FROMAGE
  ...makeItems('crespy_fromage', IMAGES.crispy, '', [
    ['CRESPY GRUYÈRE ×4', 650, 'كريسبي غرويار (4 قطع)'],
    ['CRESPY CAMEMBERT ×4', 600, 'كريسبي كاممبير (4 قطع)'],
    ['CRESPY GOUDA ×4', 650, 'كريسبي غودا (4 قطع)'],
    ['CRESPY ROUGE ×4', 650, 'كريسبي جبن أحمر (4 قطع)'],
    ['CRESPY CHEDDAR ×4', 600, 'كريسبي شيدر (4 قطع)'],
    ['CRESPY MIXTE CHEESE ×6', 850, 'كريسبي ميكس أجبان (6 قطع)'],
    ['CRESPY DOUBLE MIXTE ×10', 1000, 'كريسبي دبل ميكس (10 قطع)'],
  ]),

  // Slide 7: CRESPY CHICKEN
  ...makeItems('crespy_chicken', IMAGES.crispy, '', [
    ['CHICKEN TENDERS', 600, 'تشيكن تندرز'],
    ['CHICKEN LEGS', 700, 'أفخاذ دجاج كريسبي'],
    ['CHICKEN WINGS', 700, 'أجنحة دجاج كريسبي'],
    ['NUGGETS DE POULET', 750, 'ناغتس دجاج'],
    ['CORDON BLEU', 850, 'كوردون بلو'],
    ['CRESPY BOX (2 PERSONNES)', 1500, 'كريسبي بوكس (شخصين)'],
    ['SPÉCIAL CRESPY BOX (FAMILIAL 4 PERSONNES)', 3000, 'سباسيال كريسبي بوكس عائلي (4 أشخاص)'],
  ]),

  // Slide 8: PIZZA SAUCE ROUGE
  ...makeItems('pizza_rouge', IMAGES.pizza, 'بيتزا صوص روج', [
    ['MARGUERITE', 350, 'بيتزا مارغريتا'],
    ['POULET', 500],
    ['VIANDE HACHÉE', 600],
    ['MERGUEZ (SPÉCIAL)', 600],
    ['VÉGÉTARIENNE', 500, 'بيتزا خضار'],
    ['NAPOLITAINE', 550, 'بيتزا نابوليتان'],
    ['THON', 500],
    ['2 FROMAGES', 750],
    ['5 FROMAGES', 950],
    ['4 SAISONS', 1000, 'بيتزا 4 فصول'],
    ['FRUIT DE MER', 1300, 'بيتزا فواكه البحر'],
    ['PIZZA DU CHEF', 1200, 'بيتزا الشاف'],
  ]),

  // Slide 8: PIZZA SAUCE BLANCHE
  ...makeItems('pizza_blanche', IMAGES.pizza, 'بيتزا صوص بلونش', [
    ['POULET', 600],
    ['VIANDE HACHÉE', 650],
    ['MERGUEZ (SPÉCIAL)', 600],
    ['VÉGÉTARIENNE', 500, 'بيتزا بيضاء خضار'],
    ['3 FROMAGES', 800],
    ['4 FROMAGES', 1050],
    ['5 FROMAGES', 1250],
    ['4 SAISONS', 1150, 'بيتزا بيضاء 4 فصول'],
    ['FRUIT DE MER', 1350, 'بيتزا بيضاء فواكه البحر'],
    ['PIZZA DU CHEF', 1050, 'بيتزا بيضاء الشاف'],
    ['CHAMPIGNONS', 650, 'بيتزا بيضاء بالفطر'],
  ]),

  // Slide 8: SOUFFLÉ
  ...makeItems('souffle', IMAGES.pizza, 'سوفلي', [
    ['POULET', 500],
    ['VIANDE HACHÉE', 550],
    ['MERGUEZ (SPÉCIAL)', 600],
    ['KEBDA', 600],
    ['POULET MARINÉ', 600],
    ['MIXTE VIANDE', 600],
    ['3 FROMAGES', 750],
    ['5 FROMAGES', 1000],
    ['EXTRA CHEESE', 1200],
  ]),

  // Slide 9: MAKLOUB
  ...makeItems('makloub', IMAGES.tacos, 'مقلوب', [
    ['POULET', 400],
    ['VIANDE HACHÉE', 450],
    ['MERGUEZ (SPÉCIAL)', 550],
    ['KEBDA', 450],
    ['MEXICAIN', 450],
    ['MIXTE VIANDE', 500],
    ['3 FROMAGES', 750],
    ['5 FROMAGES', 900],
    ['SPÉCIAL', 1000],
  ]),

  // Slide 9: FRITES
  ...makeItems('frites', IMAGES.crispy, '', [
    ['BARQUETTE (S)', 100, 'صحن فريت صغير (S)'],
    ['BARQUETTE (M)', 150, 'صحن فريت متوسط (M)'],
    ['BARQUETTE (G)', 200, 'صحن فريت كبير (G)'],
    ['ASKIM BARQUETTE', 350, 'صحن أشكيم فريت'],
    ['SPÉCIAL BARQUETTE', 450, 'صحن فريت سباسيال'],
  ]),

  // Slide 9: SUPPLÉMENTS
  ...makeItems('supplements', IMAGES.crispy, 'إضافة', [
    ['GRUYÈRE', 200],
    ['GOUDA', 200],
    ['ROUGE', 200],
    ['CAMEMBERT', 200],
    ['CHEDDAR', 200],
    ['FROMAGE DE CHÈVRE', 250],
    ['MOZZARELLA', 150],
    ['ŒUF', 50],
    ['POULET', 200],
    ['VIANDE HACHÉE', 250],
    ['MERGUEZ', 250],
    ['KEBDA', 250],
    ['FROMAGE BLANC', 50],
    ['FRITES SÉPARÉES', 50, 'فريت منفصلة'],
  ]),

  // Slide 9: SAUCES
  ...makeItems('sauces', IMAGES.crispy, '', [
    ['SAUCE ALGÉRIENNE', 100, 'صوص جزائرية'],
    ['SAUCE PRÉSIDENT', 100, 'صوص بريزيدون'],
    ['SAUCE OIGNONS', 100, 'صوص بصل'],
    ['SAUCE BURGER', 100, 'صوص برغر'],
    ['SAUCE BARBECUE', 100, 'صوص باربيكيو'],
    ['SAUCE FROMAGÈRE', 100, 'صوص فروماجار'],
    ['SAUCE CHEDDAR', 100, 'صوص شيدر'],
    ['SAUCE CAMEMBERT', 150, 'صوص كاممبير'],
    ['SAUCE GOUDA', 150, 'صوص غودا'],
    ['SAUCE FRAÎCHE', 100, 'صوص طازجة'],
    ['ASKIM SAUCE', 200, 'أشكيم صوص'],
    ['SAUCE GRUYÈRE', 150, 'صوص غرويار'],
  ]),

  // المشروبات الغازية والمياه (STRICTLY ≤ 1L ONLY)
  ...makeItems('drinks', IMAGES.drinks, '', [
    ['Coca-Cola Canette 33cl', 100, 'كوكا كولا علبة 33cl', 'حجم صغير 33cl بارد', 330],
    ['Coca-Cola Bouteille 1L', 180, 'كوكا كولا قارورة 1L', 'حجم 1 لتر فقط', 1000],
    ['Hamoud Boualem Selecto 33cl', 100, 'حمود بوعلام سيلكتو علبة 33cl', 'حجم صغير 33cl بارد', 330],
    ['Hamoud Boualem Selecto 1L', 150, 'حمود بوعلام سيلكتو قارورة 1L', 'حجم 1 لتر فقط', 1000],
    ['Hamoud Boualem Blanche 33cl', 100, 'حمود بوعلام أبيض علبة 33cl', 'حجم صغير 33cl بارد', 330],
    ['Hamoud Boualem Blanche 1L', 150, 'حمود بوعلام أبيض قارورة 1L', 'حجم 1 لتر فقط', 1000],
    ['Sprite Canette 33cl', 100, 'سبرايت علبة 33cl', 'حجم صغير 33cl بارد', 330],
    ['Sprite Bouteille 1L', 180, 'سبرايت قارورة 1L', 'حجم 1 لتر فقط', 1000],
    ['Eau Minérale Ifri 0.5L', 50, 'ماء معدني إيفري 0.5L', 'قارورة صغيرة نصف لتر', 500],
    ['Eau Minérale Ifri 1L', 80, 'ماء معدني إيفري 1L', 'قارورة 1 لتر', 1000],
  ]),
];
