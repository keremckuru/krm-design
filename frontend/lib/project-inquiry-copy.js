const labels = {
    en: ['Inspired by this project?', 'Design reference', 'Remove reference'],
    tr: ['Bu projeden ilham aldın mı?', 'Tasarım referansı', 'Referansı kaldır'],
    es: ['¿Te inspira este proyecto?', 'Referencia de diseño', 'Quitar referencia'],
    de: ['Inspiriert dich dieses Projekt?', 'Designvorlage', 'Referenz entfernen'],
    fr: ['Ce projet vous inspire-t-il ?', 'Modèle de référence', 'Retirer la référence'],
    nb: ['Blir du inspirert av dette prosjektet?', 'Designreferanse', 'Fjern referanse'],
    it: ['Questo progetto ti ispira?', 'Design di riferimento', 'Rimuovi riferimento'],
    pt: ['Este projeto inspira-te?', 'Referência de design', 'Remover referência'],
    nl: ['Inspireert dit project je?', 'Ontwerpreferentie', 'Referentie verwijderen'],
    hr: ['Inspirira li vas ovaj projekt?', 'Referentni dizajn', 'Ukloni referencu'],
    sv: ['Inspireras du av det här projektet?', 'Designreferens', 'Ta bort referens'],
    da: ['Bliver du inspireret af dette projekt?', 'Designreference', 'Fjern reference'],
    pl: ['Inspiruje Cię ten projekt?', 'Wzór odniesienia', 'Usuń odniesienie'],
    ja: ['この作品から着想を得ましたか？', '参考デザイン', '参考デザインを削除'],
    ko: ['이 프로젝트에서 영감을 받으셨나요?', '참고 디자인', '참고 디자인 삭제'],
    'pt-BR': ['Este projeto inspira você?', 'Referência de design', 'Remover referência'],
    ar: ['هل ألهمك هذا المشروع؟', 'التصميم المرجعي', 'إزالة المرجع'],
    'zh-Hans': ['这个项目给了你灵感吗？', '参考设计', '移除参考设计'],
    id: ['Terinspirasi oleh proyek ini?', 'Referensi desain', 'Hapus referensi'],
    ru: ['Вас вдохновил этот проект?', 'Образец дизайна', 'Убрать образец'],
    'es-419': ['¿Te inspira este proyecto?', 'Referencia de diseño', 'Quitar referencia'],
    el: ['Σας εμπνέει αυτό το έργο;', 'Σχέδιο αναφοράς', 'Αφαίρεση αναφοράς'],
    bg: ['Този проект вдъхновява ли ви?', 'Примерен дизайн', 'Премахване на примера'],
    uk: ['Вас надихнув цей проєкт?', 'Зразок дизайну', 'Прибрати зразок'],
    th: ['ได้แรงบันดาลใจจากโปรเจกต์นี้ไหม', 'แบบอ้างอิง', 'ลบแบบอ้างอิง']
};
export function projectInquiryCopy(key, locale) {
    const index = labels.en.indexOf(key);
    return index < 0 ? undefined : labels[locale]?.[index];
}
