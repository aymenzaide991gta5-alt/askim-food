import { MenuItem } from '../types/menu';
import { MascotFx, MascotMood } from './mascotPhrases';

export interface ReactionTemplate {
  text: string;
  anim: MascotMood;
  fx?: MascotFx;
  particles?: string[];
}

export type MascotEvent =
  | {
      type: 'random_pick';
      seq: number;
      mealNames: string[];
      drinkName?: string;
    }
  | {
      type: 'random_add';
      seq: number;
      itemNames: string[];
    }
  | {
      type: 'add_item';
      seq: number;
      item: MenuItem;
      categoryGroup?: string;
    }
  | {
      type: 'open_cart';
      seq: number;
      cartCount: number;
      sampleItemName?: string;
    }
  | {
      type: 'unavailable_item';
      seq: number;
      itemName: string;
      isOffer?: boolean;
    };

export const MASCOT_REACTIONS = {
  randomPick: [
    { text: 'رميتلك النرد! شوف واش خرجلك: {meal} 🎲', anim: 'sparkle', fx: 'confetti', particles: ['🎲', '✨', '🔥'] },
    { text: 'حظك اليوم يشعل! جرب {meal} وقولي رايك 😋', anim: 'wink', fx: 'sparkle', particles: ['🎲', '😋', '💛'] },
    { text: 'يا سلام على هاذ الزهر! {count} وجبات بنان + مشروب! 🥤', anim: 'laugh', fx: 'confetti', particles: ['🎲', '🥤', '🎉'] },
    { text: 'النرد اختارلك {meal}.. بصراحة ذوقو خير من ذوقي! 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '🎲', '✨'] },
    { text: 'مفاجأة الشيف: {meal} مع {drink}! 🔥', anim: 'zap', fx: 'zap', particles: ['🔥', '🥤', '⚡'] },
    { text: 'والله غير صدقت! {meal} يستاهل التجربة اليوم!', anim: 'love', fx: 'love' },
    { text: 'إذا ما عجبكش هاذ المزيج، زيد ارمي النرد يا بطل! 🎲', anim: 'wink', particles: ['🎲', '😉', '✨'] },
    { text: 'توليفة عالمية من كل قسم: {meal}! ✨', anim: 'sparkle', fx: 'sparkle', particles: ['✨', '🍽️', '⭐'] },
    { text: 'اليوم خلي الحظ يقرر كرشك واش تاكل: {meal}! 🤤', anim: 'melt', fx: 'melt-cheese', particles: ['🤤', '🎲'] },
    { text: 'واش رايك في هاذ الاقتراح العشوائي؟ {meal} روعة! 👌', anim: 'wink', particles: ['👌', '🔥'] },
    { text: 'درتلك خلطة ذواقين فيها {meal}! 🤩', anim: 'sparkle', fx: 'confetti', particles: ['🤩', '🎉', '🎲'] },
    { text: 'غمض عينيك واعتمد على النرد.. {meal} ما يخيبكش! 😎', anim: 'wink', particles: ['😎', '🎲', '💛'] },
    { text: 'أووه! حظك طاح على {meal}، صحة مسبقاً! ❤️', anim: 'love', fx: 'love' },
    { text: 'هاك اقتراح جديد يفتح الشهية: {meal} ومعاه {drink}! 🥤', anim: 'talk', particles: ['🥤', '😋', '✨'] },
    { text: 'جرب تضربها بـ {meal} اليوم، على ضمانة أشكيم فود! 👑', anim: 'sparkle', fx: 'sparkle', particles: ['👑', '✨', '🎲'] },
    { text: 'النرد يقولك: اليوم يوم {meal}! 🎲🔥', anim: 'zap', fx: 'zap', particles: ['🎲', '🔥', '⚡'] },
  ] as ReactionTemplate[],

  randomAdd: [
    { text: 'بصحتك الاختيار العشوائي! {meal} راهو في السلة 🛒🎉', anim: 'laugh', fx: 'confetti', particles: ['🎉', '🛒', '🎲'] },
    { text: 'يعطيك الصحة! حطيتلك {meal} وراح تشكرني عليها 😋', anim: 'love', fx: 'love' },
    { text: 'قرار شجاع! توليفة {meal} دخلت للسلة بالصحة! 🔥', anim: 'zap', fx: 'zap', particles: ['🔥', '⚡', '🛒'] },
    { text: 'هذا هو الذوق الصح! {meal} واجد للطلب 👌', anim: 'wink', particles: ['👌', '✨', '💛'] },
    { text: 'سلتك نورت بـ {meal} من اختيار النرد! 🎲✨', anim: 'sparkle', fx: 'sparkle', particles: ['🎲', '✨', '🛒'] },
    { text: 'ما تندمش أبداً على {meal}! كمل الطلبية وتوكل 😍', anim: 'love', fx: 'love' },
    { text: 'الشيف راهو يبتسم كي شاف {meal} في سلتك! 👨‍🍳', anim: 'laugh', fx: 'chef', particles: ['👨‍🍳', '😄', '✨'] },
    { text: 'هايل! جمعتلك {count} اختيارات عشوائية في السلة 🛒', anim: 'sparkle', fx: 'confetti', particles: ['🛒', '🎊', '🎲'] },
  ] as ReactionTemplate[],

  addByGroup: {
    tacos: [
      { text: 'يا سلام على {item}! الجبن السايح راهو يستناك 🧀🤤', anim: 'melt', fx: 'melt-cheese', particles: ['🧀', '🌮', '🤤'] },
      { text: 'اختيار أسطوري! {item} من أقوى الطاكوس عندنا! 🔥', anim: 'sparkle', fx: 'sparkle', particles: ['🌮', '🔥', '✨'] },
      { text: 'آآه على {item}! كي تاكلها تتبّسم وحدك 😍', anim: 'love', fx: 'love' },
      { text: 'ذوقك عالي! {item} سخون ومعمر بنة! 👌', anim: 'wink', particles: ['👌', '🌮'] },
      { text: '{item}؟ هذا هو الكلام الصح في أشكيم فود! 👑', anim: 'laugh', fx: 'laugh', particles: ['👑', '😄', '🌮'] },
      { text: 'زيد شوية صوص مع {item} وراح تدير حالة! 😋', anim: 'wink', particles: ['😋', '✨'] },
    ],
    burgers: [
      { text: '{item} في السلة! عضة وحدة وتنسى العالم! 🍔', anim: 'melt', fx: 'melt-cheese', particles: ['🍔', '🤤', '✨'] },
      { text: 'أهلاً بالذواق! {item} طري ومقرمش وبنين بزاف 🔥', anim: 'sparkle', fx: 'sparkle', particles: ['🍔', '🔥'] },
      { text: 'أووف! {item}؟ هذا ملك البرغر عندنا! 👑', anim: 'love', fx: 'love' },
      { text: 'استنى {item} يجيك سخون ودايب بالفرماج! 🧀', anim: 'melt', fx: 'melt-cheese', particles: ['🧀', '🍔'] },
      { text: 'ما خيرت غير الأفضل: {item}! صحة وهنا! 😋', anim: 'wink', particles: ['😋', '🍔'] },
      { text: '{item} دخل السلة.. راهي بدات تولّي جد! ⚡', anim: 'zap', fx: 'zap', particles: ['⚡', '🍔'] },
    ],
    pizzas: [
      { text: '{item} في السلة! عجينة خفيفة وجبن يمتد للمتر! 🍕', anim: 'melt', fx: 'melt-cheese', particles: ['🍕', '🧀', '🤤'] },
      { text: 'يا عيني على {item}! ريحة الفرن وصلت لعندي! 🔥', anim: 'love', fx: 'love' },
      { text: 'اختيار عائلي وفخم: {item}! بصحتك! 😍', anim: 'sparkle', fx: 'sparkle', particles: ['🍕', '✨'] },
      { text: '{item}؟ ما راح يبقى منها ولا طرف! 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '🍕'] },
      { text: 'ذوقك إيطالي أصيل مع {item}! 👌', anim: 'wink', particles: ['👌', '🍕'] },
      { text: 'تحب تشارك {item} ولا تاكلها وحدك؟ ما نقولش 😉', anim: 'wink', particles: ['😉', '🍕'] },
    ],
    crispy: [
      { text: 'قرمشة {item} تتسمع من بعيد! 🍗🔥', anim: 'zap', fx: 'zap', particles: ['🍗', '🔥', '✨'] },
      { text: 'يا سلام! {item} مقرمش من برا وطري من داخل! 🤤', anim: 'sparkle', fx: 'sparkle', particles: ['🍗', '🤩'] },
      { text: '{item} في السلة.. والبطاطا تطير من الفرحة! 🍟', anim: 'tickle', fx: 'drop-fries', particles: ['🍟', '😄'] },
      { text: 'إذا تحب القرمشة الصح، {item} هي الحل! 👌', anim: 'wink', particles: ['👌', '🍗'] },
      { text: 'اختيارك {item} يوجع القلب من البنة! ❤️', anim: 'love', fx: 'love' },
      { text: 'واش نقولك على {item}؟ حكاية وحدها! 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '✨'] },
    ],
    sandwiches: [
      { text: '{item} خفيف وبنين ويشبّع! اختيار موفق 🥖', anim: 'wink', particles: ['🥖', '👌'] },
      { text: 'ما تلقاش كيما {item} تاع أشكيم فود! 🔥', anim: 'sparkle', fx: 'sparkle', particles: ['🔥', '✨'] },
      { text: 'بصحتك {item}! مخدوم بحب وفي وقتو ❤️', anim: 'love', fx: 'love' },
      { text: '{item} في السلة! الجوع ما عندوش فرصة درك 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '✨'] },
      { text: 'اختيار سريع ولذيذ: {item}! 👑', anim: 'zap', fx: 'zap', particles: ['⚡', '😋'] },
      { text: 'تخيل {item} سخون ومعمر.. يا ربي! 🤤', anim: 'melt', fx: 'melt-cheese', particles: ['🤤', '🧀'] },
    ],
    offers: [
      { text: 'اقتناص ذكي! {item} هو أقوى عرض يشبّعك! 🔥', anim: 'laugh', fx: 'confetti', particles: ['🎉', '🔥', '💛'] },
      { text: 'ما تخسرش مع {item}! قيمة وبنة 100%! 👑', anim: 'sparkle', fx: 'sparkle', particles: ['👑', '✨'] },
      { text: 'بصحتك {item}! جبت الصفقة الرابحة اليوم! 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '🎉'] },
      { text: 'أحلى عرض دخل السلة: {item}! 😋', anim: 'love', fx: 'love' },
      { text: '{item} يجمع بين البنة والسعر الهبال! 👌', anim: 'wink', particles: ['👌', '🔥'] },
      { text: 'طلبية فخمة! {item} يكفي ويوفي! ❤️', anim: 'love', fx: 'love' },
    ],
    drinks: [
      { text: 'بردها بـ {item}! ما تتكملش الماكلة بلا مشروب بارد 🥤', anim: 'wave', fx: 'sparkle', particles: ['🥤', '❄️', '✨'] },
      { text: 'أووه! {item} بارد يروي العطش بعد القرمشة! 👌', anim: 'wink', particles: ['🥤', '👌'] },
      { text: 'إضافة في محلها: {item} يكمل القعدة! 😍', anim: 'love', fx: 'love' },
      { text: 'صحّ ليك! {item} واجد مع الوجبة! 🧊', anim: 'sparkle', fx: 'sparkle', particles: ['🧊', '🥤'] },
      { text: 'كلش بنين كي ترفقو بـ {item}! 😋', anim: 'laugh', fx: 'laugh', particles: ['😋', '🥤'] },
      { text: 'انتعاش مضمون مع {item}! ⚡', anim: 'zap', fx: 'zap', particles: ['⚡', '❄️'] },
    ],
    general: [
      { text: 'أضفت {item}! اختيار هايل وبنين بزاف ✨', anim: 'sparkle', fx: 'sparkle', particles: ['✨', '💛'] },
      { text: '{item} في السلة.. ذوقك ديما يعجبني! 😉', anim: 'wink', particles: ['😉', '👌'] },
      { text: 'بصحتك {item}! راهي دخلت للقائمة تاعك ❤️', anim: 'love', fx: 'love' },
      { text: 'الشيف عجبتو {item} كي شافك خيرتها! 👨‍🍳', anim: 'laugh', fx: 'chef', particles: ['👨‍🍳', '✨'] },
      { text: 'لمسة ذكية: {item} تزيد تحلي الطلبية! 🔥', anim: 'zap', fx: 'zap', particles: ['🔥', '✨'] },
      { text: 'يا سلام! {item} ما يتفوتش! 😋', anim: 'talk', particles: ['😋', '🍽️'] },
    ],
  } as Record<string, ReactionTemplate[]>,

  openCart: {
    empty: [
      { text: 'سلتك فارغة مسكينة! زيدلها وجبة ولا جرب زر النرد 🎲', anim: 'wink', fx: 'cart', particles: ['🛒', '🎲'] },
      { text: 'وين الماكلة؟ السلة راهي تبكي من الفراغ 😂', anim: 'laugh', fx: 'cart', particles: ['😂', '🛒'] },
      { text: 'محتار واش تحط في السلة؟ ارمي النرد وأنا نعاونك! 🎲', anim: 'talk', particles: ['🎲', '✨'] },
      { text: 'أهلاً بك في السلة! خيرلك برغر ولا طاكوس ونديروها حفلة 🍔', anim: 'wink', particles: ['🍔', '🌮'] },
      { text: 'السلة راهي تستنى أول طلبية بنينة منك! 👀', anim: 'talk', fx: 'eyes', particles: ['👀', '🛒'] },
      { text: 'اضغط على + بجانب أي وجبة وراح تتعمر السلة بالبنة! ❤️', anim: 'love', fx: 'love' },
    ],
    small: [
      { text: 'سلتك فيها {item}! نزيدولها مشروب بارد ولا تكفي؟ 🥤', anim: 'wink', fx: 'cart', particles: ['🛒', '🥤'] },
      { text: 'يا سلام على البداية! {item} راهي تستنى تأكيدك 🔥', anim: 'sparkle', fx: 'cart', particles: ['🛒', '✨'] },
      { text: 'عمرها بالخير! عندك {item} في السلة، بالصحة! 😍', anim: 'love', fx: 'love' },
      { text: 'باقي خطوة وحدة وتوصلك {item} سخونة لباب الدار! ⚡', anim: 'zap', fx: 'zap', particles: ['⚡', '🏠'] },
      { text: 'ذوقك نظيف! {item} واجدة، غير كمل بياناتك! 👌', anim: 'wink', particles: ['👌', '🛒'] },
      { text: 'واش رايك نزيدو صوص ولا فريت مع {item}؟ 🍟', anim: 'tickle', fx: 'drop-fries', particles: ['🍟', '😉'] },
    ],
    big: [
      { text: 'ما شاء الله! سلتك معمرة ({count} أصناف) على راسهم {item}! 🎉', anim: 'laugh', fx: 'confetti', particles: ['🎉', '🛒', '🔥'] },
      { text: 'يا سلام على القعدة! {item} ورفاقها واجدين للأكل! 👑', anim: 'sparkle', fx: 'sparkle', particles: ['👑', '✨', '🍽️'] },
      { text: 'هاذي طلبية ديال صح! {count} وجبات تشبّع وتفرح! ❤️', anim: 'love', fx: 'love' },
      { text: 'المطبخ راهو يستعد لطلبية {item} الكبيرة! 👨‍🍳🔥', anim: 'zap', fx: 'chef', particles: ['👨‍🍳', '🔥', '⚡'] },
      { text: 'أوه يا سلام! وليمة حقيقية في السلة فيها {item}! 😋', anim: 'melt', fx: 'melt-cheese', particles: ['😋', '🤤'] },
      { text: 'ما بقالك غير تضغط إرسال عبر واتساب وتستنى البنة! ⚡', anim: 'wink', particles: ['⚡', '✅'] },
    ],
  } as Record<'empty' | 'small' | 'big', ReactionTemplate[]>,

  unavailable: [
    { text: 'آآآه يا خسارة! انتهت وجبة {item} اليوم.. اعذرنا 😢💧', anim: 'cry', fx: 'cry', particles: ['😢', '💧', '💔'] },
    { text: 'اعذرنا بزاف! نفذت {item} من كثر الطلب عليها 😢', anim: 'cry', fx: 'cry', particles: ['😭', '💧'] },
    { text: 'والله غير غاضتني! {item} خلصت حالياً، خير وجبة أخرى 😢', anim: 'cry', fx: 'cry', particles: ['😢', '💧', '🥺'] },
    { text: 'سامحنا يا غالي.. {item} ما بقاتش اليوم 😢 إن شاء الله تتعوض!', anim: 'cry', fx: 'cry', particles: ['😭', '💔', '💧'] },
    { text: 'خلصت {item} كامل قبل ما توصلها.. قلبي تقطع معاك 😢', anim: 'cry', fx: 'cry', particles: ['💔', '😢', '💧'] },
    { text: 'عذراً لنفاذ {item} حالياً 😢 جرب وجبة ثانية ولا رمي النرد!', anim: 'cry', fx: 'cry', particles: ['😢', '💧', '🎲'] },
    { text: 'أووف! {item} طارت بالخف وخلصت.. اعذرنا يا بطل 😭', anim: 'cry', fx: 'cry', particles: ['😭', '💧'] },
    { text: 'للأسف {item} غير متوفرة درك 😢 قريباً ترجعلك سخونة!', anim: 'cry', fx: 'cry', particles: ['😢', '💧', '🙏'] },
  ] as ReactionTemplate[],
};

const reactionBags = new Map<string, number[]>();
const lastReactionIdx = new Map<string, number>();

function drawFromBag(bagKey: string, pool: ReactionTemplate[]): ReactionTemplate {
  if (pool.length <= 1) return pool[0];
  let bag = reactionBags.get(bagKey);
  if (!bag || bag.length === 0) {
    bag = pool.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    const prev = lastReactionIdx.get(bagKey);
    if (prev !== undefined && bag.length > 1 && bag[0] === prev) {
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    reactionBags.set(bagKey, bag);
  }
  const idx = bag.shift()!;
  lastReactionIdx.set(bagKey, idx);
  return pool[idx];
}

export function resetReactionBags(): void {
  reactionBags.clear();
  lastReactionIdx.clear();
}

function interpolate(text: string, vars: Record<string, string | number>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

export function buildMascotReaction(event: MascotEvent): ReactionTemplate {
  if (event.type === 'random_pick') {
    const primaryMeal = event.mealNames[0] ?? 'وجبة مفاجئة';
    const mealLabel =
      event.mealNames.length > 1
        ? `${primaryMeal} و${event.mealNames[1]}`
        : primaryMeal;
    const drinkLabel = event.drinkName ?? 'مشروب بارد';
    const tpl = drawFromBag('randomPick', MASCOT_REACTIONS.randomPick);
    return {
      ...tpl,
      text: interpolate(tpl.text, {
        meal: mealLabel,
        drink: drinkLabel,
        count: event.mealNames.length,
      }),
    };
  }

  if (event.type === 'random_add') {
    const mealLabel = event.itemNames[0] ?? 'اختيارك';
    const tpl = drawFromBag('randomAdd', MASCOT_REACTIONS.randomAdd);
    return {
      ...tpl,
      text: interpolate(tpl.text, {
        meal: mealLabel,
        count: event.itemNames.length,
      }),
    };
  }

  if (event.type === 'add_item') {
    const groupKey =
      event.categoryGroup && MASCOT_REACTIONS.addByGroup[event.categoryGroup]
        ? event.categoryGroup
        : 'general';
    const tpl = drawFromBag(`add_${groupKey}`, MASCOT_REACTIONS.addByGroup[groupKey]);
    return {
      ...tpl,
      text: interpolate(tpl.text, {
        item: event.item.ar,
      }),
    };
  }

  if (event.type === 'unavailable_item') {
    const tpl = drawFromBag('unavailable', MASCOT_REACTIONS.unavailable);
    return {
      ...tpl,
      text: interpolate(tpl.text, {
        item: event.itemName,
      }),
    };
  }

  // open_cart
  const bucket = event.cartCount <= 0 ? 'empty' : event.cartCount <= 2 ? 'small' : 'big';
  const tpl = drawFromBag(`cart_${bucket}`, MASCOT_REACTIONS.openCart[bucket]);
  return {
    ...tpl,
    text: interpolate(tpl.text, {
      count: event.cartCount,
      item: event.sampleItemName ?? 'وجبتك',
    }),
  };
}
