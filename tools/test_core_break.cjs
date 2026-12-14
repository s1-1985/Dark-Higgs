// node tools/test_core_break.cjs
const assert = require('node:assert/strict');
const {measure,summary}=require('./analyze_core_break.cjs');
function game(optical) {
    const sum = runs => runs.reduce((total,[,n]) => total+n,0);
    return measure({name:'test', timing:{opening:{p:1,e:9}, first:'p',fireP:4,fireE:null,optical,
        mutual:sum(optical.filter(([s])=>s===3)), afterShot:sum(optical)}, T:{}, winner:'player', sunk:'e', flash:{firstLight:true,firstHull:0}});
}
// 初めて見えるまでの空白と、試合終了まで再発見しなかった空白を除く。
const a=game([[0,800],[1,60],[3,300],[0,601]]);
assert.deepEqual([a.gaps,a.firstGap,a.finalGap,a.mutual,a.lead,a.noReply],[0,null,601,300,1,1]);
// 1フレーム、COM周期未満、ちょうど1周期、標準再装填時間。片側の交代だけは空白に数えない。
const b=game([[1,60],[2,1],[0,1],[3,10],[0,119],[1,1],[0,120],[2,1],[0,600],[1,1]]);
assert.deepEqual([b.gaps,b.gaps120,b.gaps600,b.replyFirst,b.firstGap,b.longestGap],[4,2,1,1,1,600]);
assert.equal(summary([a,b]).rejoin120,1);
assert.equal(a.leadWin,1);
assert.equal(summary([a]).lostWithLight,1);
assert.equal(summary([a]).lostWithoutHull,0);
assert.equal(game([[1,60],[0,120],[3,30]]).replyFirst,0);
console.log('PASS core break / optical gaps');
