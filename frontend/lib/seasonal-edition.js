const calendar = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    month: 'numeric',
    day: 'numeric'
});

export function seasonalEdition(date = new Date(), mode = 'auto') {
    if (mode === 'off') return '';
    if (mode === 'christmas' || mode === 'newyear') return mode;

    const parts = Object.fromEntries(
        calendar.formatToParts(date).map(p => [p.type, p.value])
    );

    const month = Number(parts.month);
    const day = Number(parts.day);

    if (month === 12 && day >= 20 && day <= 30)
        return 'christmas';

    if ((month === 12 && day === 31) || (month === 1 && day === 1))
        return 'newyear';

    return '';
}