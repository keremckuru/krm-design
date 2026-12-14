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