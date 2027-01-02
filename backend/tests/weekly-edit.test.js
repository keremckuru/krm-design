import test from 'node:test';
import assert from 'node:assert/strict';
import {locales, translate} from '../../frontend/lib/translations.js';
import {issueNumber} from '../../frontend/lib/weekly-edit.js';
import {heroDay} from '../src/hero-calendar.js';

test('weekly issues advance on Istanbul Mondays and continue over New Year',()=>{
  assert.equal(issueNumber(heroDay(new Date('2027-01-03T20:59:59Z'))),'001');
  assert.equal(issueNumber(heroDay(new Date('2027-01-03T21:00:00Z'))),'002');
  assert.equal(issueNumber('2028-01-03'),'054');
  assert.equal(issueNumber(undefined),'001');
});

test('each gallery locale has its own title and a zero-padded issue label',()=>{
  for (const [locale] of locales) {
    const title=translate('The Edit',locale);
    const label=translate('Vol. {issue}',locale,{issue:'007'});
    assert.ok(title && label.includes('007'),locale);
    if(locale!=='en'){
      assert.notEqual(title,'The Edit',locale);
      assert.notEqual(label,'Vol. 007',locale);
    }
  }
  assert.equal(translate('The Edit','tr'),'Editörün Seçkisi');
  assert.equal(translate('Vol. {issue}','tr',{issue:'001'}),'Sayı 001');
});
