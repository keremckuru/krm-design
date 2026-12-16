// Keep legacy ordering stable: existing seven-column dictionaries depend on it.
export const locales = [['en','English'],['tr','Türkçe'],['es','Español'],['de','Deutsch'],['fr','Français'],['nb','Norsk'],['it','Italiano'],['pt','Português'],['nl','Nederlands'],['hr','Hrvatski'],['sv','Svenska'],['da','Dansk'],['pl','Polski'],['ja','日本語'],['ko','한국어'],['pt-BR','Português (Brasil)'],['ar','العربية'],['zh-Hans','简体中文'],['id','Bahasa Indonesia'],['ru','Русский'],['es-419','Español (Latinoamérica)'],['el','Ελληνικά'],['bg','Български'],['uk','Українська'],['th','ไทย']];
export const legacyLocales = ['tr','es','de','fr','nb','it','pt'];
export const isLocale = value => locales.some(([code])=>code===value);
export const textDirection = locale => locale==='ar'?'rtl':'ltr';
