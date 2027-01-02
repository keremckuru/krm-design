// The first edition ran during the Istanbul week of 28 December 2026.
// Use the calendar day supplied by the homepage API, independent of the viewer's time zone.
const firstMonday = Date.UTC(2026, 11, 28);
export function issueNumber(day) {
  const date = Date.parse(day);
  const weeks = Number.isFinite(date) ? Math.floor((date - firstMonday) / 604800000) : 0;
  return String(Math.max(1, weeks + 1)).padStart(3, '0');
}

const labels = {
  'tr': ["Editörün Seçkisi","Sayı {issue}"],
  'es': ["La selección","N.º {issue}"],
  'de': ["Die Auswahl","Ausgabe {issue}"],
  'fr': ["La sélection","N° {issue}"],
  'nb': ["Utvalget","Nr. {issue}"],
  'it': ["La selezione","N. {issue}"],
  'pt': ["A seleção","N.º {issue}"],
  'nl': ["De selectie","Nr. {issue}"],
  'hr': ["Urednički izbor","Br. {issue}"],
  'sv': ["Urvalet","Nr {issue}"],
  'da': ["Udvalget","Nr. {issue}"],
  'pl': ["Wybór redakcji","Nr {issue}"],
  'ja': ["今週のセレクト","第{issue}号"],
  'ko': ["에디터의 선택","제{issue}호"],
  'pt-BR': ["A seleção","Nº {issue}"],
  'ar': ["اختيارات المحرر","العدد {issue}"],
  'zh-Hans': ["编辑精选","第{issue}期"],
  'id': ["Pilihan Editor","Edisi {issue}"],
  'ru': ["Выбор редакции","Выпуск {issue}"],
  'es-419': ["La selección","N.º {issue}"],
  'el': ["Η επιλογή μας","Τεύχος {issue}"],
  'bg': ["Избор на редакцията","Бр. {issue}"],
  'uk': ["Вибір редакції","Випуск {issue}"],
  'th': ["คัดสรรโดยบรรณาธิการ","ฉบับที่ {issue}"],
};

export function weeklyEditCopy(source, locale) {
  if (source === 'The Edit') return labels[locale]?.[0];
  if (source === 'Vol. {issue}') return labels[locale]?.[1];
}
