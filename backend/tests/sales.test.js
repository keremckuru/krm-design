import test from 'node:test';
import assert from 'node:assert/strict';
import {sales,shiftMonth,localDay} from '../../frontend/lib/sales.js';

test('decided quotes, unpriced losses, separate currencies and undated opening balances',()=>{
  const row={currency:'EUR',folder:'inbox',status:'new',quantity:1,unit:200,extras:20,discount:10,paid:0};
  const rows=[row,{...row,status:'completed',folder:'archive',paid:90,originLead:{channel:'linkedin'}},
    {...row,status:'declined',campaign:'summer'},{...row,status:'declined',unit:0,extras:0,discount:0},
    {...row,status:'completed',folder:'trash'},{...row,prospect:{}},{...row,paid:10,currency:'USD'}];
  const a=sales(rows,'EUR');
  assert.deepEqual([a.decided,a.accepted.length,a.lost.length,a.outstanding,a.totals.get('')],[2,1,2,120,90]);
  assert.equal(sales(rows,'EUR','linkedin').received,90);
  assert.equal(sales(rows,'EUR','instagram').lost.length,1);
  assert.equal(sales(rows,'USD').received,10);
  assert.equal(shiftMonth('2026-01',-1),'2025-12');
  assert.equal(localDay(new Date('2026-01-31T21:01Z')),'2026-02-01');
});
