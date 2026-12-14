export const heroTimeZone = 'Europe/Istanbul';
const dayFormatter = new Intl.DateTimeFormat('en-CA', {timeZone:heroTimeZone,year:'numeric',month:'2-digit',day:'2-digit'});
export function heroDay(now=new Date()) {
  const parts=Object.fromEntries(dayFormatter.formatToParts(now).map(p=>[p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
