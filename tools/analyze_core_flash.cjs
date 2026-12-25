// node tools/analyze_core_flash.cjs old.json new.json [--csv=docs/core-flash-response.csv]
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {measure,summary} = require('./analyze_core_break.cjs');
function read(path) {
    const raw = JSON.parse(fs.readFileSync(path,'utf8'));
    const rows = raw.map(r=>{
        assert.equal(r.errors.length,0,r.name);
        const t = r.timing, x = t.response;
        assert(x && x.blind>=x.react && x.seen>=x.reviewed && x.reviewed>=x.inRange && x.inRange>=x.aligned, r.name);
        const replyF = t.first==='p' ? t.fireE : t.fireP;
        const row = measure(r);
        if (x.atFlash) {
            assert(replyF!=null && !x.replyVisible && x.react>0, r.name);
        }
        return {...row,...x, atFlash:!!x.atFlash, replyDelay:replyF==null?null:replyF-row.first};
    }).sort((a,b)=>a.name.localeCompare(b.name));
    assert(rows.length && new Set(rows.map(r=>r.name)).size===rows.length,path);
    return rows;
}
function report(rows) {
    const n = fn=>rows.filter(fn).length;
    const lost = rows.filter(r=>r.firstLight && r.unopposedKill);
    return {...summary(rows), firstLight:n(r=>r.firstLight), marked:n(r=>r.blind), reacted:n(r=>r.react),
        flashReply:n(r=>r.atFlash), visibleReply:n(r=>r.replyVisible===true),
        lostNeverSeen:lost.filter(r=>!r.seen).length, lostNoArc:lost.filter(r=>r.seen && !r.aligned).length,
        lostInArc:lost.filter(r=>r.aligned).length, lostTrace:lost.filter(r=>r.trace).length};
}
if (require.main===module) {
    const [before,after,csv]=process.argv.slice(2);
    const a=read(before), b=read(after);
    const openings=rows=>rows.map(r=>[r.name,r.first,r.opener,r.lead,r.firstLight]);
    assert.deepEqual(openings(a),openings(b),'条件または初射の違い');
    for (const rows of [a,b]) console.log(JSON.stringify(report(rows)));
    const initial=a.map((r,i)=>r.unopposedKill && r.firstLight?b[i]:null).filter(Boolean);
    console.log('変更前に光を観測し反撃前に沈んだ試合の変更後',JSON.stringify({
        n:initial.length, fired:initial.filter(r=>!r.noReply).length, atFlash:initial.filter(r=>r.atFlash).length,
        stillUnopposed:initial.filter(r=>r.unopposedKill).length}));
    if (csv) {
        assert(csv.startsWith('--csv='));
        const fields='lightF blind facing coast trace react seen reviewed inRange aligned replyDelay replyVisible atFlash unopposedKill soloRun mutual longestMutual gaps120 gaps600 leadWin hit win'.split(' ');
        const data=[['name','first','opener','lead','firstLight',...['old','new'].flatMap(k=>fields.map(f=>k+'_'+f))]];
        for (let i=0;i<a.length;i++) {
            const r=a[i];
            data.push([r.name,r.first,r.opener,r.lead,r.firstLight,...[r,b[i]].flatMap(row=>fields.map(f=>row[f]))]);
        }
        fs.writeFileSync(csv.slice(6),data.map(r=>r.join(',')).join('\n')+'\n');
    }
}
module.exports={read,report};
