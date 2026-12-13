// node tools/analyze_core_watch.cjs before.json after.json [before2.json after2.json ...]
// 毎フレームの光学判定を両席に使用。行動側の読取時刻、受信状態、奇襲倍率とは別集計。
const fs = require('node:fs');
const assert = require('node:assert/strict');
const files = process.argv.slice(2);
assert(files.length && !(files.length % 2), '変更前と変更後を対で指定');
function load(file) {
    const rows = JSON.parse(fs.readFileSync(file,'utf8')).sort((a,b)=>a.name.localeCompare(b.name));
    assert(rows.length && rows.every(r=>r.timing?.opening && !r.errors.length), '要再計測 '+file);
    return rows;
}
function report(label, rows) {
    const totals = {matches:rows.length, sight:0, firstP:0, firstE:0, instant:0, delayed:0, hit:0,
        inArcNoShot:0, fired:0, reply:0, again:0, mutual10:0, mutualFrames:0, postFrames:0, playerWins:0};
    for(const {timing:t,T,winner} of rows) {
        const o=t.opening, a=o.p ?? Infinity, b=o.e ?? Infinity;
        const first=Math.min(t.fireP ?? Infinity,t.fireE ?? Infinity);
        if (winner==='player') totals.playerWins++;
        if (Math.min(a,b)<Infinity) totals.sight++;
        if (first<Infinity) {
            totals.fired++;
            if (Math.abs((t.fireP ?? Infinity)-(t.fireE ?? Infinity))<=1800) totals.reply++;
            if (t.again!=null) totals.again++;
            if (t.longestMutual>600) totals.mutual10++;
            totals.mutualFrames+=t.mutual;
            totals.postFrames+=t.afterShot;
        }
        const side = a<b ? 'p' : 'e';
        if (Math.min(a,b)<=first && first<Math.max(a,b) && t.first===side) {
            totals[side==='p'?'firstP':'firstE']++;
            totals[first===Math.min(a,b)?'instant':'delayed']++;
            if (T.firstDmg?.by===side) totals.hit++;
        } else if(o.aligned!=null) totals.inArcNoShot++;
    }
    console.log(label, JSON.stringify({...totals, mutualPct:totals.postFrames ?
        +(100*totals.mutualFrames/totals.postFrames).toFixed(1) : null}));
}
const before=[], after=[];
for(let i=0;i<files.length;i+=2) {
    const a=load(files[i]), b=load(files[i+1]);
    assert.deepEqual(a.map(r=>r.name),b.map(r=>r.name),'シードまたは性格の組み合わせが違う');
    before.push(...a); after.push(...b);
    report(files[i],a); report(files[i+1],b);
}
assert.equal(new Set(before.map(r=>r.name)).size,before.length,'集計対象に重複あり');
if(files.length>2) { report('旧・合計',before); report('新・合計',after); }
