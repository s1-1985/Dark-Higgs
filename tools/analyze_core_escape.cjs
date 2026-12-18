// node tools/analyze_core_escape.cjs before.json after.json [--csv=path]
// 初射と最初の反撃は両席の発射記録で特定。行動側の判断休止は失探に含めない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {measure,summary} = require('./analyze_core_break.cjs');

function escapeStats(r) {
    const t = r.timing;
    const both = t.fireP != null && t.fireE != null;
    const delay = both ? Math.abs(t.fireP - t.fireE) : null;
    let skip = delay, dark = 0, solo = 0, mutual = 0, longest = 0, gap = 0;
    let again = false, next = null;
    const firstWindow = [0,0,0,0];
    if (both) for (const [state,frames] of t.optical) {
        if (skip >= frames) { skip -= frames; continue; }
        const n = frames - skip;
        skip = 0;
        firstWindow[state] += Math.max(0,Math.min(n,600-dark-solo-mutual));
        if (state === 0) {
            dark += n;
            gap = n; // optical は連続する同一状態を1区間にまとめている
            longest = Math.max(longest,n);
        } else {
            if (gap >= 120) { again = true; next ??= state; }
            gap = 0;
            if (state === 3) mutual += n;
            else solo += n;
        }
    }
    if (both) assert.equal(dark+solo+mutual,t.afterShot-delay,r.name);
    return {both:+both, delay, atFlash:+!!t.response.atFlash, darkAfter:dark, soloAfter:solo, mutualAfter:mutual,
        longest, again:+again, next, windowDark:firstWindow[0], windowSolo:firstWindow[1]+firstWindow[2], windowMutual:firstWindow[3]};
}
function read(path) {
    const raw = JSON.parse(fs.readFileSync(path));
    assert(raw.length && new Set(raw.map(r=>r.name)).size===raw.length);
    return raw.map(r=>{
        assert.equal(r.errors.length,0,r.name);
        return {...measure(r), ...escapeStats(r)};
    }).sort((a,b)=>a.name.localeCompare(b.name));
}
function report(rows) {
    const b = rows.filter(x=>x.both);
    const count = fn=>b.filter(fn).length;
    const sec = k=>b.length ? +(b.reduce((sum,x)=>sum+x[k],0)/60/b.length).toFixed(2) : null;
    return { ...summary(rows), both:b.length, atFlash:count(x=>x.atFlash), lost:count(x=>x.longest>=120),
        found:count(x=>x.again), singleFirst:count(x=>x.next===1||x.next===2), lost10:count(x=>x.longest>=600),
        darkAfter:sec('darkAfter'),soloAfter:sec('soloAfter'),mutualAfter:sec('mutualAfter'),
        windowDark:sec('windowDark'),windowSolo:sec('windowSolo'),windowMutual:sec('windowMutual') };
}
if (require.main===module) {
    const [before,after,csv] = process.argv.slice(2);
    const a = read(before), b = read(after);
    const opening = rows=>rows.map(r=>[r.name,r.first,r.opener,r.lead,r.firstLight]);
    assert.deepEqual(opening(a),opening(b),'組・シード・初射条件の違い');
    for (const rows of [a,b]) console.log(JSON.stringify(report(rows)));
    if (csv) {
        assert(csv.startsWith('--csv='));
        const cols='delay atFlash unopposedKill mutual longestMutual gaps120 gaps600 leadWin hit darkAfter soloAfter mutualAfter longest again next windowDark windowSolo windowMutual win'.split(' ');
        const data=[['name','first','opener','lead','firstLight',...['old','new'].flatMap(k=>cols.map(f=>k+'_'+f))]];
        a.forEach((r,i)=>data.push([r.name,r.first,r.opener,r.lead,r.firstLight,...[r,b[i]].flatMap(x=>cols.map(k=>x[k]))]));
        fs.writeFileSync(csv.slice(6),data.map(row=>row.join(',')).join('\n')+'\n');
    }
}
module.exports={read,report,escapeStats};
