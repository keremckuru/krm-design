import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seasonalEdition} from '../../frontend/lib/seasonal-edition.js';

test('Christmas starts at Istanbul midnight',()=>{
    assert.equal(seasonalEdition(new Date('2026-12-19T20:59:59Z')),'');
    assert.equal(seasonalEdition(new Date('2026-12-19T21:00:00Z')),'christmas');
});

test('New Year replaces Christmas at Istanbul midnight',()=>{
    assert.equal(seasonalEdition(new Date('2026-12-30T20:59:59Z')),'christmas');
    assert.equal(seasonalEdition(new Date('2026-12-30T21:00:00Z')),'newyear');
});

test('Original theme returns on January 2',()=>{
    assert.equal(seasonalEdition(new Date('2027-01-01T20:59:59Z')),'newyear');
    assert.equal(seasonalEdition(new Date('2027-01-01T21:00:00Z')),'');
});

test('Manual modes override the calendar',()=>{
    const date=new Date('2026-07-01T12:00:00Z');
    assert.equal(seasonalEdition(date,'christmas'),'christmas');
    assert.equal(seasonalEdition(date,'newyear'),'newyear');
    assert.equal(seasonalEdition(date,'off'),'');
});

test('Seasonal calendar repeats annually',()=>{
    assert.equal(seasonalEdition(new Date('2027-12-25T12:00:00Z')),'christmas');
    assert.equal(seasonalEdition(new Date('2028-01-01T12:00:00Z')),'newyear');
});

test('Launch day retains original brand identity',()=>{
    assert.equal(seasonalEdition(new Date('2026-12-15T08:00:00Z')),'');
});

test('Annual Editions activate on scheduled days',()=>{
    const dates={
        '2027-02-14':'valentine',
        '2027-03-08':'eid-fitr',
        '2027-03-11':'eid-fitr',
        '2027-03-21':'spring',
        '2027-05-15':'eid-adha',
        '2027-05-19':'eid-adha',
        '2027-06-21':'summer',
        '2027-09-22':'autumn',
        '2027-10-29':'republic',
        '2027-10-30':'halloween',
        '2027-11-10':'remembrance'
    };

    for(const [day,edition] of Object.entries(dates)){
        assert.equal(
            seasonalEdition(new Date(day+'T12:00:00Z')),
            edition
        );
    }
});

test('Eid dates do not repeat on incorrect Gregorian dates',()=>{
    assert.equal(seasonalEdition(new Date('2028-03-09T12:00:00Z')),'');
    assert.equal(seasonalEdition(new Date('2028-05-16T12:00:00Z')),'');
});

test('Annual Editions end automatically',()=>{
    for(const day of [
        '2027-02-15','2027-03-12','2027-04-01',
        '2027-05-20','2027-07-01','2027-10-01',
        '2027-11-03','2027-11-11'
    ]){
        assert.equal(seasonalEdition(new Date(day+'T12:00:00Z')),'');
    }
});

test('New editions support manual previews',()=>{
    for(const id of [
        'valentine','eid-fitr','spring','eid-adha',
        'summer','autumn','republic','halloween','remembrance'
    ]){
        assert.equal(seasonalEdition(new Date('2027-07-15T12:00:00Z'),id),id);
    }
});

test('Western Easter takes priority over Spring Awakening',()=>{
    assert.equal(seasonalEdition(new Date('2027-03-26T12:00:00Z')),'spring');
    assert.equal(seasonalEdition(new Date('2027-03-27T12:00:00Z')),'easter');
    assert.equal(seasonalEdition(new Date('2027-03-29T12:00:00Z')),'easter');
    assert.equal(seasonalEdition(new Date('2027-03-30T12:00:00Z')),'spring');
});

test('Orthodox Easter activates and ends correctly',()=>{
    assert.equal(seasonalEdition(new Date('2027-04-30T12:00:00Z')),'');
    assert.equal(seasonalEdition(new Date('2027-05-01T12:00:00Z')),'easter');
    assert.equal(seasonalEdition(new Date('2027-05-03T12:00:00Z')),'easter');
    assert.equal(seasonalEdition(new Date('2027-05-04T12:00:00Z')),'');
});

test('Easter dates are year specific and previewable',()=>{
    assert.equal(seasonalEdition(new Date('2028-05-02T12:00:00Z')),'');
    assert.equal(seasonalEdition(new Date('2027-07-15T12:00:00Z'),'easter'),'easter');
});


test('April 23 edition repeats annually',()=>{
    assert.equal(seasonalEdition(new Date('2027-04-22T12:00:00Z')),'');
    assert.equal(seasonalEdition(new Date('2027-04-23T12:00:00Z')),'children');
    assert.equal(seasonalEdition(new Date('2027-04-24T12:00:00Z')),'');
    assert.equal(seasonalEdition(new Date('2028-04-23T12:00:00Z')),'children');
});

test('Norwegian Constitution Day takes priority on May 17',()=>{
    assert.equal(seasonalEdition(new Date('2027-05-16T12:00:00Z')),'eid-adha');
    assert.equal(seasonalEdition(new Date('2027-05-17T12:00:00Z')),'norway');
    assert.equal(seasonalEdition(new Date('2027-05-18T12:00:00Z')),'eid-adha');
    assert.equal(seasonalEdition(new Date('2028-05-17T12:00:00Z')),'norway');
});

test('National editions support manual previews',()=>{
    const date=new Date('2027-07-01T12:00:00Z');
    assert.equal(seasonalEdition(date,'children'),'children');
    assert.equal(seasonalEdition(date,'norway'),'norway');
});


test('Fixed cultural editions repeat annually',()=>{
    const dates={
        '2027-03-17':'ireland',
        '2027-04-27':'oranje',
        '2027-05-25':'football',
        '2027-05-30':'croatia',
        '2027-11-01':'muertos',
        '2027-11-02':'muertos',
        '2028-05-30':'croatia'
    };

    for(const [day,edition] of Object.entries(dates)){
        assert.equal(
            seasonalEdition(new Date(day+'T12:00:00Z')),
            edition
        );
    }

    assert.equal(seasonalEdition(new Date('2027-11-03T12:00:00Z')),'');
});

test('Kings Day moves to Saturday when April 27 is Sunday',()=>{
    assert.equal(seasonalEdition(new Date('2031-04-26T12:00:00Z')),'oranje');
    assert.equal(seasonalEdition(new Date('2031-04-27T12:00:00Z')),'');
});

test('Midsommar follows the Swedish calendar and overrides summer',()=>{
    assert.equal(seasonalEdition(new Date('2027-06-24T12:00:00Z')),'summer');
    assert.equal(seasonalEdition(new Date('2027-06-25T12:00:00Z')),'midsommar');
    assert.equal(seasonalEdition(new Date('2027-06-26T12:00:00Z')),'midsommar');
    assert.equal(seasonalEdition(new Date('2027-06-27T12:00:00Z')),'summer');
    assert.equal(seasonalEdition(new Date('2028-06-23T12:00:00Z')),'midsommar');
});

test('Anniversary starts in 2027 and never affects launch day',()=>{
    assert.equal(seasonalEdition(new Date('2026-12-15T12:00:00Z')),'');
    assert.equal(seasonalEdition(new Date('2027-12-15T12:00:00Z')),'anniversary');
    assert.equal(seasonalEdition(new Date('2028-12-15T12:00:00Z')),'anniversary');
    assert.equal(seasonalEdition(new Date('2027-12-16T12:00:00Z')),'');
});


test('Disabled cultural editions fall back to overlapping seasonal themes',()=>{
    const date=new Date('2027-06-25T12:00:00Z');

    assert.equal(seasonalEdition(date,'auto'),'midsommar');
    assert.equal(seasonalEdition(date,'auto',['midsommar']),'summer');
    assert.equal(seasonalEdition(date,'auto',['midsommar','summer']),'');
});

test('Manual mode overrides automatic exclusions',()=>{
    const date=new Date('2027-06-25T12:00:00Z');

    assert.equal(
        seasonalEdition(date,'croatia',['croatia']),
        'croatia'
    );

    assert.equal(
        seasonalEdition(date,'off'),
        ''
    );
});
