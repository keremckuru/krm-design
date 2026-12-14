'use client';
import {usePreferences} from './preferences';
import {formatDesignDate} from '../lib/design-date';

export function DesignDate({value}) {
  const {locale,t} = usePreferences();
  const formatted = formatDesignDate(value,locale);
  return formatted ? <span>{t('Original design date')}: <time dateTime={value}>{formatted}</time></span> : null;
}
