const assert = require('assert');
const { autoAssign } = require('./roundRobin');

const ws = { auto_assign_enabled: true, auto_assign_sticky: true };
const team = () => Array.from({ length: 10 }, (_, i) => ({ id: 'e' + String(i + 1).padStart(2, '0'), active: true, takes_leads: true, last_assigned_at: null }));
let t = 0; const tick = () => new Date(1e12 + (++t) * 1000);

// 1) 30 leads, 10 employee -> har ek ko 3, baari-baari
let m = team(), got = [];
for (let i = 0; i < 30; i++) got.push(autoAssign({}, ws, m, null, tick()).id);
assert.deepStrictEqual(got.slice(0, 10), m.map(x => x.id).sort());
assert.deepStrictEqual(got.slice(10, 20), got.slice(0, 10));
m.forEach(e => assert.strictEqual(got.filter(g => g === e.id).length, 3));

// 2) Chhutti wala skip
m = team(); m[2].takes_leads = false;
got = []; for (let i = 0; i < 9; i++) got.push(autoAssign({}, ws, m, null, tick()).id);
assert(!got.includes('e03')); assert.strictEqual(new Set(got).size, 9);

// 3) Naya employee beech mein aaye to agli baari usi ki
m = team(); for (let i = 0; i < 10; i++) autoAssign({}, ws, m, null, tick());
m.push({ id: 'e11', active: true, takes_leads: true, last_assigned_at: null });
assert.strictEqual(autoAssign({}, ws, m, null, tick()).id, 'e11');

// 4) Purana customer -> wahi employee
m = team(); assert.strictEqual(autoAssign({}, ws, m, { last_assignee_id: 'e07' }, tick()).id, 'e07');
// ...par woh chhutti pe ho to round robin
m[6].takes_leads = false; assert.notStrictEqual(autoAssign({}, ws, m, { last_assignee_id: 'e07' }, tick()).id, 'e07');

// 5) Haath se assigned lead nahi badalti; OFF ho to kuch nahi; koi eligible nahi to null
assert.strictEqual(autoAssign({ assignee_id: 'boss' }, ws, team(), null, tick()), null);
assert.strictEqual(autoAssign({}, { auto_assign_enabled: false }, team(), null, tick()), null);
assert.strictEqual(autoAssign({}, ws, team().map(e => ({ ...e, takes_leads: false })), null, tick()), null);

console.log('Sab test pass ✅');
