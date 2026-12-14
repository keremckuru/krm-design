import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seasonalTickerMessage} from '../../frontend/lib/seasonal-copy.js';
import {seasonalModes} from '../../frontend/lib/seasonal-edition.js';
import {locales} from '../../frontend/lib/locale-registry.js';

test('Every seasonal edition has a message in every locale',()=>{
    for(const [locale] of locales){
        for(const edition of seasonalModes.filter(id=>id!=='off')){
            assert.ok(
                seasonalTickerMessage(edition,locale).length>0,
                `${locale}: ${edition}`
            );
        }
    }
});

test('Normal edition keeps the original ticker',()=>{
    assert.equal(seasonalTickerMessage('','tr'),'');
    assert.equal(seasonalTickerMessage('off','en'),'');
});

test('Norwegian Constitution Day is localized',()=>{
    assert.equal(
        seasonalTickerMessage('norway','nb'),
        'GRATULERER MED DAGEN — 17. MAI'
    );
});

test('Unknown locales fall back to English',()=>{
    assert.equal(
        seasonalTickerMessage('christmas','unknown'),
        'MERRY CHRISTMAS'
    );
});