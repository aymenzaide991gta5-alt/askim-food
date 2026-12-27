export type MascotMood =
  | 'idle'
  | 'talk'
  | 'wink'
  | 'laugh'
  | 'sleep'
  | 'love'
  | 'tickle'
  | 'melt'
  | 'dizzy'
  | 'sparkle'
  | 'zap'
  | 'wave'
  | 'cry';

export type MascotFx =
  | 'drop-fries'
  | 'melt-cheese'
  | 'dizzy-stars'
  | 'love'
  | 'sparkle'
  | 'zap'
  | 'wave'
  | 'music'
  | 'confetti'
  | 'burger'
  | 'cart'
  | 'chef'
  | 'dessert'
  | 'battery'
  | 'yawn'
  | 'secret-recipe'
  | 'eyes'
  | 'laugh'
  | 'cry';

export interface MascotPhrase {
  text: string;
  anim: MascotMood;
  fx?: MascotFx;
  particles?: string[];
  /** Optional 2-step dialogue: displays setup first, punchline on the very next click */
  setupText?: string;
  punchlineText?: string;
}

export const SECRET_RECIPE_SETUP = 'كليك واحدة أخرى ونقولك سر الوصفة!';
export const SECRET_RECIPE_PUNCHLINE = '(أمزح، مستحيل 😉)';

export const MASCOT_PHRASES = {
  // Category A: On Click / Tap (20 exact phrases)
  onClick: [
    { text: 'أي! دغدغتني! 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '😆', '✨'] },
    { text: 'هوب! وش رايك في هاذ الحركة؟ 😉', anim: 'wink', fx: 'sparkle', particles: ['✨', '😉'] },
    { text: 'برفق عليا، راني معمر بالبنة!', anim: 'talk' },
    { text: 'زيد انقر، راني نسمع فيك!', anim: 'talk', particles: ['👂', '✨'] },
    { text: 'واش، جعت ولا راك غير تلعب معايا؟', anim: 'wink' },
    {
      text: 'كليك واحدة أخرى ونقولك سر الوصفة! (أمزح، مستحيل 😉)',
      anim: 'wink',
      fx: 'secret-recipe',
      setupText: SECRET_RECIPE_SETUP,
      punchlineText: SECRET_RECIPE_PUNCHLINE,
      particles: ['🤫', '😉'],
    },
    { text: 'حبس، دخت من كثر الضغط! 😵‍💫', anim: 'dizzy', fx: 'dizzy-stars', particles: ['😵‍💫', '⭐', '💫'] },
    { text: 'تحب الماكلة قد ما تحب تنقر عليا؟', anim: 'love', fx: 'love' },
    { text: 'أووبس! طيحتلي حبة بطاطا! 🍟', anim: 'tickle', fx: 'drop-fries', particles: ['🍟', '😅'] },
    { text: 'نزيدك وحدة؟ هاك غمازة! 😉', anim: 'wink', particles: ['😉', '💛'] },
    { text: 'يعطيك الصحة، صبعك خفيف!', anim: 'laugh', fx: 'laugh', particles: ['😄', '✨'] },
    { text: 'راك تجرب فيا ولا راك ناوي تطلب؟', anim: 'talk', particles: ['👀'] },
    { text: 'هههه، هاذي عجبتني!', anim: 'laugh', fx: 'laugh', particles: ['😂', '🎉'] },
    { text: 'استنى شوية، خليني نعدل روحي!', anim: 'tickle' },
    { text: 'كليك كليك.. والطلبية وقتاش؟ 👀', anim: 'talk', fx: 'eyes', particles: ['👀', '🍔'] },
    { text: 'راني هنا، ما تهربش!', anim: 'love', fx: 'love' },
    { text: 'طبطب عليا بشوية، راني حساس!', anim: 'tickle', particles: ['🥺', '💛'] },
    { text: 'واش، عجبك الديكور؟', anim: 'talk', particles: ['✨'] },
    { text: 'جرب تنقر على المنيو خير لك مني! 😋', anim: 'wink', particles: ['😋', '🍽️'] },
    { text: 'راك قريب تربح معايا.. ابتسامة! 😁', anim: 'laugh', fx: 'laugh', particles: ['😁', '✨'] },
  ] as MascotPhrase[],

  // Category B: On Idle / Sleepy (15 exact phrases)
  onIdle: [
    { text: 'زززز... 😴 (أوه، مازالك هنا؟)', anim: 'sleep' },
    { text: 'راني نعست وأنا نستنى فيك تختار!', anim: 'sleep' },
    { text: 'كرشك ما بداتش تغني؟ 🎶', anim: 'sleep', fx: 'music', particles: ['🎶', '🎵'] },
    { text: 'راني غفيت شوية، فيقني بطلبية!', anim: 'sleep' },
    { text: 'وين رحت؟ الماكلة راهي تبرد!', anim: 'sleep' },
    { text: 'السكات هذا وراه جوع كبير...', anim: 'sleep' },
    { text: 'نضرب غفوة خفيفة، كي تجوع عيطلي! 💤', anim: 'sleep' },
    { text: 'مازال ما قررتش؟ الكل بنين، غمض عينيك واختار!', anim: 'sleep' },
    { text: 'راني نتثاوب من الانتظار... 🥱', anim: 'sleep', fx: 'yawn', particles: ['🥱'] },
    { text: 'حتى أنا جعت وأنا نشوف فيك تتفرج!', anim: 'sleep' },
    { text: 'ألو؟ كاين واحد هنا؟ 👋', anim: 'wave', fx: 'wave', particles: ['👋'] },
    { text: 'الوقت يجري والجوع يكبر!', anim: 'sleep' },
    { text: 'راني نحلم ببرغر سخون... 🍔💭', anim: 'sleep', fx: 'burger', particles: ['🍔', '💭'] },
    { text: 'لا تخليني وحدي، انقر عليا!', anim: 'sleep' },
    { text: 'هدوووء... ما قبل عاصفة الطلبات!', anim: 'sleep' },
  ] as MascotPhrase[],

  // Category C: Welcome & Greeting (15 exact phrases)
  onLoad: [
    { text: 'مرحبا بيك في دار البنة! ✨', anim: 'love', fx: 'sparkle', particles: ['✨', '💛'] },
    { text: 'نورت الموقع، واش راه في خاطرك اليوم؟', anim: 'wink', particles: ['✨'] },
    { text: 'أهلاً! جيت في وقتك تماماً!', anim: 'love', fx: 'love' },
    { text: 'ريحة الماكلة جابتك لهنا، صح؟ 😉', anim: 'wink', particles: ['🤤', '✨'] },
    { text: 'تفضل، اعتبر روحك في دارك!', anim: 'love', fx: 'love' },
    { text: 'يومك سعيد، وراح يولي أسعد بعد ما تاكل!', anim: 'love', fx: 'love' },
    { text: 'شوف شوف شكون جانا! 😍', anim: 'sparkle', fx: 'love', particles: ['😍', '✨', '❤️'] },
    { text: 'مستعد لألذ تجربة اليوم؟', anim: 'wink', particles: ['🔥', '✨'] },
    { text: 'أهلاً بالذواقين! 👌', anim: 'wink', particles: ['👌', '✨'] },
    { text: 'جيت جيعان؟ راك في المكان الصح!', anim: 'wink', particles: ['🍔', '🌮'] },
    { text: 'سلام! أنا هنا باش نعاونك تخير.', anim: 'wave', fx: 'wave', particles: ['👋', '💛'] },
    { text: 'طلّتك علينا بالدنيا!', anim: 'love', fx: 'love' },
    { text: 'جاهز باش تدلل كرشك؟', anim: 'wink', particles: ['😋', '🍟'] },
    { text: 'مرحبا! اليوم عندنا حاجات تهبّل!', anim: 'love', fx: 'sparkle', particles: ['✨', '🔥'] },
    { text: 'ابتسم، راك في موقعنا! 😊', anim: 'love', fx: 'love', particles: ['😊', '💛'] },
  ] as MascotPhrase[],

  // Category D: Autonomous Random Talk & Food Teasing (50 exact phrases)
  randomTalk: [
    { text: 'تخيل الجبن السايح درك... 🧀🤤', anim: 'melt', fx: 'melt-cheese', particles: ['🧀', '🤤'] },
    { text: 'عندنا أطباق تخليك تنسى هموم الدنيا!', anim: 'talk', particles: ['✨'] },
    { text: 'الريحة برك تدوّخ، فما بالك بالذوق!', anim: 'dizzy', fx: 'dizzy-stars', particles: ['🤤', '💫'] },
    { text: 'لا تقاوم، الجوع كافر! 😂', anim: 'laugh', fx: 'laugh', particles: ['😂', '🍔'] },
    { text: 'جرب طبق اليوم، وعلى ضمانتي!', anim: 'wink', particles: ['👌', '✨'] },
    { text: 'الكرش كي تشبع، الراس يرتاح.', anim: 'talk' },
    { text: 'الصوص تاعنا وحدها حكاية!', anim: 'melt', fx: 'melt-cheese', particles: ['🤤', '✨'] },
    { text: 'ما تحرمش روحك، الدنيا فايتة!', anim: 'wink' },
    { text: 'شفت التصاور؟ في الواقع أبنّ بـ 100 مرة!', anim: 'sparkle', fx: 'sparkle', particles: ['🤩', '✨'] },
    { text: 'كل لقمة عندنا فيها سعادة! ✨', anim: 'love', fx: 'sparkle', particles: ['✨', '💛'] },
    { text: 'القرمشة راهي تنادي عليك!', anim: 'talk', particles: ['🍗', '🔥'] },
    { text: 'حار ولا حلو؟ عندنا اللي يرضيك!', anim: 'wink', particles: ['🌶️', '💛'] },
    { text: 'اليوم دير تشييت داي وانسى الريجيم! 😉', anim: 'wink', particles: ['😉', '🍔'] },
    { text: 'الماكلة السخونة راهي تستنى فيك!', anim: 'talk', particles: ['🔥', '🍽️'] },
    { text: 'غير شوف المنيو، عينيك راح يلمعو! 🤩', anim: 'sparkle', fx: 'sparkle', particles: ['🤩', '✨', '⭐'] },
    { text: 'السر في التتبيلة، والباقي خليه علينا!', anim: 'wink', particles: ['🤫', '✨'] },
    { text: 'جوع آخر الليل؟ حنا ديما واجدين!', anim: 'talk', particles: ['🌙', '🍔'] },
    { text: 'تدي وحدة، تطلب الثانية وحدك!', anim: 'laugh', fx: 'laugh', particles: ['😂', '🌮'] },
    { text: 'البنة عندنا ما عندهاش منافس!', anim: 'love', fx: 'love' },
    { text: 'شكون قال السعادة ما تتشراش؟ اطلب وشوف!', anim: 'wink', particles: ['✨', '💛'] },
    { text: 'زر اطلب الآن راه يغمزلك! 😉', anim: 'wink', particles: ['😉', '🛒'] },
    { text: 'خطوة وحدة تفصلك على السعادة!', anim: 'love', fx: 'love' },
    { text: 'ما تترددش، كرشك تستاهل!', anim: 'talk', particles: ['🍔', '✨'] },
    { text: 'التوصيل عندنا أسرع من البرق! ⚡', anim: 'zap', fx: 'zap', particles: ['⚡', '💨', '⚡'] },
    { text: 'اطلب درك قبل ما يسبقوك الناس!', anim: 'zap', fx: 'zap', particles: ['⚡', '🔥'] },
    { text: 'سلة المشتريات راهي فارغة وتستنى فيك! 🛒', anim: 'talk', fx: 'cart', particles: ['🛒', '👀'] },
    { text: 'محتار؟ جرب الأكثر طلباً عندنا!', anim: 'wink', particles: ['🔥', '⭐'] },
    { text: 'كمل طلبيتك، وخلينا نبداو نطيبو! 👨‍🍳', anim: 'talk', fx: 'chef', particles: ['👨‍🍳', '🔥', '✨'] },
    { text: 'الجوع ما يستناش، اطلب في ثواني!', anim: 'zap', fx: 'zap', particles: ['⚡', '⏱️'] },
    { text: 'ضغطة زر وتوصلك البنة لباب الدار!', anim: 'love', fx: 'love', particles: ['🏠', '💛'] },
    { text: 'بالمناسبة، ستايلك اليوم هايل! 😎', anim: 'wink', particles: ['😎', '✨'] },
    { text: 'أنا مجرد زر، بصح قلبي كبير! ❤️', anim: 'love', fx: 'love', particles: ['❤️', '💛', '🌹'] },
    { text: 'شفت الغمزة هاذيك؟ درتها على جالك! 😉', anim: 'wink', particles: ['😉', '💛'] },
    { text: 'نحبك كي تزورنا ديما!', anim: 'love', fx: 'love' },
    { text: 'عندك ذوق رفيع في اختيار المطاعم!', anim: 'sparkle', fx: 'love', particles: ['👑', '✨'] },
    { text: 'أنا المساعد السري للشيف! 🤫', anim: 'wink', particles: ['🤫', '👨‍🍳'] },
    { text: 'كل نقرة منك تعطيني طاقة! 🔋', anim: 'zap', fx: 'battery', particles: ['🔋', '⚡', '✨'] },
    { text: 'واش رايك فيا؟ راني كيوت صح؟ 🥺', anim: 'love', fx: 'love', particles: ['🥺', '💛'] },
    { text: 'ما تقولش لحد، بصح أنت زبوني المفضل!', anim: 'wink', particles: ['🤫', '💛'] },
    { text: 'راني نراقب فيك.. ما تخرجش بلا ما تاكل! 👀', anim: 'laugh', fx: 'eyes', particles: ['👀', '😂'] },
    { text: 'الحياة قصيرة، ابدا بالتحلية! 🍰', anim: 'wink', fx: 'dessert', particles: ['🍰', '✨'] },
    { text: 'نحس بيك، راك حاب حاجة بنينة بزاف!', anim: 'talk', particles: ['🤤', '✨'] },
    { text: 'اليوم الجو مليح، والماكلة تزيد تحليه!', anim: 'love', fx: 'love' },
    { text: 'راني فرحان لأنك هنا! 🎉', anim: 'laugh', fx: 'confetti', particles: ['🎉', '🎊', '✨'] },
    { text: 'حتى لو ما طلبتش، طلتك تفرحنا!', anim: 'love', fx: 'love' },
    { text: 'شوية موسيقى مع الماكلة؟ 🎵', anim: 'wave', fx: 'music', particles: ['🎵', '🎶', '🎵'] },
    { text: 'أنا هنا 24/24، ما نعياش!', anim: 'wink', particles: ['💪', '✨'] },
    { text: 'تقدر تعتبرني صديقك وقت الجوع! 🤝', anim: 'love', fx: 'love', particles: ['🤝', '💛'] },
    { text: 'عطيني رأيك في الموقع كي تكمل!', anim: 'talk', particles: ['⭐', '💬'] },
    { text: 'بالصحة والهناء مسبقاً! ❤️🍽️', anim: 'love', fx: 'love', particles: ['❤️', '🍽️', '🌹'] },
  ] as MascotPhrase[],
};

type PhraseCategory = keyof typeof MASCOT_PHRASES;

const shuffleBags: Record<PhraseCategory, number[]> = {
  onClick: [],
  onIdle: [],
  onLoad: [],
  randomTalk: [],
};

const lastDrawnText: Partial<Record<PhraseCategory, string>> = {};

function refillBag(category: PhraseCategory, avoidText?: string): number[] {
  const pool = MASCOT_PHRASES[category];
  const indices = pool.map((_, idx) => idx);
  // Fisher-Yates shuffle
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  // Prevent immediate back-to-back repeat across bag boundary
  if (avoidText && indices.length > 1 && pool[indices[0]].text === avoidText) {
    const swapIdx = indices.length - 1;
    [indices[0], indices[swapIdx]] = [indices[swapIdx], indices[0]];
  }
  return indices;
}

export function resetPhraseDecks(): void {
  shuffleBags.onClick = [];
  shuffleBags.onIdle = [];
  shuffleBags.onLoad = [];
  shuffleBags.randomTalk = [];
  delete lastDrawnText.onClick;
  delete lastDrawnText.onIdle;
  delete lastDrawnText.onLoad;
  delete lastDrawnText.randomTalk;
}

export function pickRandomPhrase(
  category: PhraseCategory,
  avoidText?: string,
  _cartCount?: number
): MascotPhrase {
  const pool = MASCOT_PHRASES[category];
  if (pool.length <= 1) return pool[0];

  const guard = avoidText ?? lastDrawnText[category];
  if (shuffleBags[category].length === 0) {
    shuffleBags[category] = refillBag(category, guard);
  }

  let nextIdx = shuffleBags[category].shift()!;
  if (guard && pool[nextIdx].text === guard && shuffleBags[category].length > 0) {
    // Move duplicate guard item to the back of the bag and take the next distinct phrase
    shuffleBags[category].push(nextIdx);
    nextIdx = shuffleBags[category].shift()!;
  }

  const chosen = pool[nextIdx];
  lastDrawnText[category] = chosen.text;
  return chosen;
}

export function getTotalPhraseCount(): number {
  return (
    MASCOT_PHRASES.onClick.length +
    MASCOT_PHRASES.onIdle.length +
    MASCOT_PHRASES.onLoad.length +
    MASCOT_PHRASES.randomTalk.length
  );
}
