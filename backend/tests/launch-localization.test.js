import {test} from 'node:test';
import assert from 'node:assert/strict';
import {countryIdentifier} from '../../frontend/lib/country-localization.js';
import {countryIso} from '../../frontend/lib/country-data.js';
import {locales,translate,translationFor} from '../../frontend/lib/translations.js';
import {launchCopy} from '../../frontend/lib/launch-copy.js';
import {readPortfolioState,filterPortfolio,sortLabels} from '../../frontend/lib/portfolio-discovery.js';

test('country aliases and ISO codes localize without merging football identities',()=>{
    assert.equal(countryIdentifier('United States of America'),'us');
    assert.equal(countryIdentifier('USA'),'us');
    assert.equal(countryIdentifier('England'),'gb-eng');
    assert.equal(countryIdentifier('Scotland'),'gb-sct');
    assert.equal(countryIdentifier('Czech Republic'),'cz');
    assert.equal(translate('Unmapped Archive Location','pl'),'Unmapped Archive Location');
    assert.equal(translate('United States of America','pl'),'Stany Zjednoczone');
    assert.equal(translate('Türkiye','tr'),'Türkiye');
    for(const [locale] of locales) {
        assert.equal(translate('United States of America',locale),translate('US',locale));
        assert.notEqual(translate('England',locale),translate('Scotland',locale));
        assert.notEqual(translate('Scotland',locale),translate('United Kingdom',locale));
        for(const country of Object.keys(countryIso))assert.ok(translationFor(country,locale),`${locale}: ${country}`);
    }
});

test('launch labels and dynamic counts resolve for every supported locale',()=>{
    for(const [locale] of locales) {
        for(const key of [...Object.keys(launchCopy),'Random Project','Previous project','Next project','Previous image','Next image','Search projects','Filter by country','Loading world map…','No projects match these filters.','Clear filters ✕','Toggle menu']) {
            assert.ok(translationFor(key,locale),`${locale}: ${key}`);
        }
        for(const count of [0,1,2,5,21]) {
            const result=translate('Active filters: {count}',locale,{count});
            assert.ok(result.includes(count.toLocaleString(locale)));
            assert.ok(!result.includes('{count}'));
        }
    }
});

test('translated display labels sort independently of canonical URL filters',()=>{
    const rows=['United States of America','England','Scotland','Türkiye'].map((country,index)=>({slug:String(index),country,published:true,title:country}));
    const state=readPortfolioState(new URLSearchParams({country:rows[0].country}),rows);
    for(const [locale] of locales) {
        const label=value=>translate(value,locale);
        const ordered=sortLabels(rows.map(p=>p.country),locale,label);
        assert.ok(ordered.every((value,index)=>!index||new Intl.Collator(locale,{sensitivity:'base',numeric:true}).compare(label(ordered[index-1]),label(value))<=0));
        assert.deepEqual(filterPortfolio(rows,state,locale,label).map(p=>p.slug),['0']);
    }
});
