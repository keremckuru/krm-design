export function validDesignDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(value)) return false;
  if (value.length < 10) return true;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === value;
}

export const designYear = value => validDesignDate(value) ? value.slice(0,4) : '';
export const designSort = value => value === 'design-newest' || value === 'design-oldest';

export function compareDesignDates(a, b, direction) {
  const year = designYear(a), otherYear = designYear(b);
  if (!year || !otherYear) return Number(Boolean(otherYear)) - Number(Boolean(year));
  if (year !== otherYear) return (Number(year)-Number(otherYear))*direction;
  // Less precise entries follow precise entries in their known year/month.
  for (const [start,end] of [[5,7],[8,10]]) {
    const left = a.slice(start,end), right = b.slice(start,end);
    if (!left || !right) return Number(Boolean(right)) - Number(Boolean(left));
    if (left !== right) return (Number(left)-Number(right))*direction;
  }
  return 0;
}

export function formatDesignDate(value, locale) {
  if (!validDesignDate(value)) return '';
  return new Intl.DateTimeFormat(locale, {
    year:'numeric', ...(value.length>=7 ? {month:'long'} : {}),
    ...(value.length===10 ? {day:'numeric'} : {}), timeZone:'UTC',
  }).format(new Date(value.padEnd(10, value.length===4 ? '-01-01' : '-01')+'T00:00:00Z'));
}
