import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    normalizeEggs,collectEgg,eggStorageKey
} from '../../frontend/lib/easter-hunt.js';

test('Eggs are unique and only valid ids are collected',()=>{
    assert.deepEqual(
        normalizeEggs(['home','home','invalid']),
        ['home']
    );
});

test('Collecting the same egg twice does not increase progress',()=>{
    assert.deepEqual(
        collectEgg(['home'],'home'),
        ['home']
    );
});

test('Three eggs complete the collection',()=>{
    let found=[];
    for(const id of ['about','home','portfolio']){
        found=collectEgg(found,id);
    }
    assert.equal(found.length,3);
});

test('Invalid stored progress is handled safely',()=>{
    assert.deepEqual(normalizeEggs(null),[]);
    assert.deepEqual(normalizeEggs({}),[]);
});

test('Hunt storage resets at Istanbul new year',()=>{
    assert.equal(
        eggStorageKey(new Date('2027-12-31T20:59:59Z')),
        'krm-easter-hunt-2027'
    );
    assert.equal(
        eggStorageKey(new Date('2027-12-31T21:00:00Z')),
        'krm-easter-hunt-2028'
    );
});