const lead = /^(?:подскажи(?:те)?|скажи(?:те)?|покажи|please|show me|tell me|bitte|zeig(?:e)? mir)[, ]+|^请(?:问|告诉我)?[，, ]*/iu;
const self = [
  ['ru', /^(?:(?:какие|какой|покажи) )?(?:цвета?|цветовые коды|коды цветов)(?: (?:тела и ног|тела|ног|скина))?(?: (?:используются|стоят|выбраны))? у меня(?: (?:используются|стоят|выбраны))?(?: (?:в|на) (?:скине|теле|ногах))?$|^(?:(?:какие|какой) )?(?:цвета?|цветовые коды) (?:у )?моего (?:скина|тела)(?: и ног)?$|^(?:какие|какой) у меня цвета?(?: скина| тела и ног)?$|^мои цвета(?: скина| тела и ног)?$/iu],
  ['en', /^(?:(?:what (?:are|is)|what(?:'s| is) the) )?my (?:skin|body and feet|body|feet)(?: colou?rs?(?: codes?)?)$|^what colou?rs? (?:are )?(?:my (?:skin|body and feet|body|feet)|(?:am i )?using (?:on|for) my skin)$|^what colou?rs? do i use (?:on|for) my skin$/iu],
  ['de', /^(?:welche farben (?:hat mein skin|hat mein körper|haben mein körper und meine füße|benutze ich(?: für meinen skin)?)|welche farbe hat mein skin|meine (?:skinfarben|farben für körper und füße)|was sind meine skinfarben)$/iu],
  ['zh', /^(?:我(?:的)?(?:皮肤|身体和脚|身体|脚)(?:的)?颜色(?:代码)?(?:是(?:什么|哪些)|是什么颜色|有哪些)?|我的皮肤(?:是(?:什么|哪种)颜色|用了哪些颜色)|我用的是什么皮肤颜色)$/u],
];
const named = [
  ['ru', /^(?:какие|какой)(?: сейчас)? у (.+?) цвета?(?: (?:скина|тела и ног|тела|ног))?[?？!！。]*$/iu],
  ['ru', /^(?:цвета? скина|цветовые коды скина|цвета? тела и ног) (?:игрока )?(.+)$/iu],
  ['ru', /^(?:(?:а|так) )?(?:какие цвета|какой цвет|цвета?) (?:у скина|скина(?: у)?|тела и ног у|тела у|ног у|у) (.+)$/iu],
  ['ru', /^какие цвета (?:использует|выбрал[аи]?) (.+?) (?:в|на) скине[?？!！。]*$/iu],
  ['en', /^(?:skin colou?rs? of|what (?:are|is) (?:the )?(?:skin|body and feet) colou?rs? of) (.+)$/iu],
  ['en', /^what (?:are|is) (.+?)[’']s (?:body and feet|body|feet) colou?rs?[?？!！。]*$/iu],
  ['en', /^what(?:'s| is) (?:the )?colou?r of (.+?)[’']s skin[?？!！。]*$|^what colou?rs? (?:is|does) (.+?) (?:using|use)(?: (?:on|for) (?:their|his|her) skin)?[?？!！。]*$|^what colou?r is (.+?)[’']s skin[?？!！。]*$|^what(?:'s| are| is) (.+?)[’']s skin colou?rs?[?？!！。]*$/iu],
  ['de', /^(?:skinfarben von|welche farben hat der skin von|welche farbe hat der skin von) (.+)$/iu],
  ['zh', /^(.+?)\s*(?:的)?(?:皮肤|身体和脚)(?:的)?颜色(?:是什么|有哪些|是什么颜色)?[?？!！。]*$/u],
];

export function skinColorRequest(question) {
  const text = question.trim().replace(/\s+/gu, ' ').replace(lead, '')
    .replace(/[, ]+(?:пожалуйста|please|bitte)([?!.]*)$/iu, '$1');
  const q = text.replace(/[?？!！.。]+$/u, '');
  // Select a skin-color intent before generic profile or skin-name lookups.
  for (const [lang, pattern] of self) {
    if (pattern.test(q)) return { lang, own: true, name: '' };
  }
  for (const [lang, pattern] of named) {
    const name = pattern.exec(text)?.slice(1).find(Boolean)?.trim();
    if (!name || /^(?:the )?(?:rainbow|sky|красного|неба|天空)$/iu.test(name)) continue;
    const exact = name.match(/^(?:"(.+)"|«(.+)»|“(.+)”|「(.+)」)\s*[?？!！.。]*$/u)?.slice(1).find(Boolean);
    const explicit = /(?:скин|тела|ног|skin|皮肤|身体|körper)/iu.test(text.replace(name, ''));
    const loose = lang === 'ru' && !explicit && !exact;
    if (exact || !/[\p{L}\p{N}]\s+[\p{L}\p{N}]/u.test(name) || explicit) {
      return { lang, own: false, name: exact || name, exact: Boolean(exact), loose };
    }
  }
  return null;
}
