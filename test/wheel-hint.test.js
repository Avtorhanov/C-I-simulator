const test=require('node:test'),assert=require('node:assert/strict');
const {state,REST}=require('../core/komoto/wheelhint.js');
test('Положение дублёра: ярко при выделении, бледно на ходу, в покое не видно',()=>{
 assert.equal(state(true,1e9),'on');assert.equal(state(true,0),'on');
 assert.equal(state(false,0),'dim');assert.equal(state(false,REST-1),'dim');
 assert.equal(state(false,REST),'');assert.equal(state(false,1e9),'');
});
