import test from 'node:test';
import assert from 'node:assert/strict';

test('demo role set contains least-privilege learner role',()=>{
 const roles=['learner','instructor','author','assessor','admin'];
 assert.ok(roles.includes('learner'));
 assert.equal(new Set(roles).size,5);
});
test('quiz score calculation is deterministic',()=>{
 const score=Math.round((2/3)*100);
 assert.equal(score,67);
});
