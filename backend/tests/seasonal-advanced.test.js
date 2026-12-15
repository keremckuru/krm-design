import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seasonalEdition} from '../../frontend/lib/seasonal-edition.js';
import {seasonalTickerMessage} from '../../frontend/lib/seasonal-copy.js';

const date=s=>new Date(s+'T12:00:00Z');

test('Custom dates replace the calendar for that year only',()=>{
    const dates={
        croatia:[
            {start:'2027-05-28',end:'2027-05-29'}
        ]
    };

    assert.equal(seasonalEdition(date('2027-05-28'),'auto',[],dates),'croatia');
    assert.equal(seasonalEdition(date('2027-05-30'),'auto',[],dates),'');
    assert.equal(seasonalEdition(date('2028-05-30'),'auto',[],dates),'croatia');
});

test('Movable dates can be scheduled for future years',()=>{
    const dates={
        'eid-fitr':[
            {start:'2028-02-25',end:'2028-02-27'}
        ]
    };

    assert.equal(seasonalEdition(date('2028-02-26'),'auto',[],dates),'eid-fitr');
    assert.equal(seasonalEdition(date('2028-02-26'),'auto',['eid-fitr'],dates),'');
    assert.equal(seasonalEdition(date('2028-02-26'),'off',[],dates),'');
});

test('A collection supports multiple date ranges',()=>{
    const dates={
        easter:[
            {start:'2028-04-15',end:'2028-04-17'},
            {start:'2028-05-06',end:'2028-05-08'}
        ]
    };

    assert.equal(seasonalEdition(date('2028-04-16'),'auto',[],dates),'easter');
    assert.equal(seasonalEdition(date('2028-05-07'),'auto',[],dates),'easter');
});

test('Ticker overrides preserve all other translations',()=>{
    const ticker={
        croatia:{tr:'Hırvatistan kutlu olsun'}
    };

    assert.equal(
        seasonalTickerMessage('croatia','tr',ticker),
        'HIRVATİSTAN KUTLU OLSUN'
    );

    assert.equal(
        seasonalTickerMessage('croatia','hr',ticker),
        seasonalTickerMessage('croatia','hr')
    );
});