const assert = require('node:assert/strict');
const {escapeStats} = require('./analyze_core_escape.cjs');

function check(fireP,fireE,optical) {
    const afterShot = optical.reduce((n,x)=>n+x[1],0);
    return escapeStats({name:'test',timing:{fireP,fireE,optical,afterShot,response:{atFlash:false}}});
}
// 反撃が区間の途中。反撃より前の無接触を足さず、終局の未再発見も分ける。
const a = check(200,100,[[0,180],[3,150],[1,600],[0,601]]);
assert.deepEqual([a.windowDark,a.windowSolo,a.windowMutual,a.longest,a.again],[80,370,150,601,0]);
const b = check(100,200,[[3,100],[0,120],[2,100],[0,600],[3,120]]);
assert.deepEqual([b.windowDark,b.windowSolo,b.windowMutual,b.longest,b.again,b.next],[500,100,0,600,1,2]);
// 同時発射、途中で試合終了、片側しか撃たない場合。
const c = check(10,10,[[3,1],[0,119],[1,1]]);
assert.deepEqual([c.delay,c.windowMutual,c.again,c.windowDark,c.windowSolo],[0,1,0,119,1]);
const d = check(1,null,[[3,150]]);
assert.deepEqual([d.both,d.delay,d.mutualAfter],[0,null,0]);
console.log('PASS response windows');
