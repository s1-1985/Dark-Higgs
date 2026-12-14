// node tools/analyze_core_break.cjs before.json after.json [--csv=path]
// 1ステップ=1/60秒。120fは既存COM判断周期、600fは標準再装填時間の目安。集計専用。
const assert = require('node:assert/strict');
const fs = require('node:fs');
function measure(r) {
    const t = r.timing, o = t.opening;
    let dark = 0, single = 0, mutual = 0, longest = 0, closed = 0, reopened = 0, stable = 0;
    let delay = null, seen = false, noContact = 0;
    let soloRun = 0, replyFirst = 0;
    const opener = t.first === 'p' ? 1 : 2;
    const responder = opener === 1 ? 2 : 1;
    // 光学判定で、目視あり → 両席とも目視なし → 少なくとも片側が再目視、が完結した区間だけを数える。
    for (const [state,n] of t.optical) {
        assert(Number.isInteger(n) && n > 0 && [0,1,2,3].includes(state));
        if (state === opener) soloRun = Math.max(soloRun,n);
        if (state === 0) {
            dark += n;
            if (seen) noContact = n;
            continue;
        }
        if (noContact) {
            closed++;
            longest = Math.max(longest,noContact);
            if (noContact >= 120) {
                reopened++;
                if (state === responder) replyFirst = 1;
            }
            if (noContact >= 600) stable++;
            if (delay == null) delay = noContact;
            noContact = 0;
        }
        seen = true;
        if (state === 3) mutual += n;
        else single += n;
    }
    assert.equal(mutual, t.mutual);
    assert.equal(dark+single+mutual, t.afterShot);
    const first = Math.min(t.fireP ?? Infinity, t.fireE ?? Infinity);
    const a = o.p ?? Infinity, b = o.e ?? Infinity;
    const lead = Math.min(a,b)<first && first<Math.max(a,b) && t.first===(a<b?'p':'e');
    const firstWon = t.first === 'p' ? r.winner === 'player' : t.first === 'e' && r.winner === 'enemy';
    const noReply = Number.isFinite(first) && (t.fireP == null || t.fireE == null);
    return {name:r.name, first: Number.isFinite(first) ? first : null, fired:+Number.isFinite(first), lead:+lead, hit:+(lead && t.first===r.T.firstDmg?.by),
        opener:t.first, firstLight:r.flash?.firstLight, firstHull:r.flash?.firstHull, soloRun, replyFirst,
        noReply:+noReply, leadWin:+(lead && firstWon), unopposedKill:+(noReply && !!r.sunk && r.sunk !== t.first),
        dark,single,mutual, longestMutual:t.longestMutual, firstGap:delay, longestGap:longest, finalGap:noContact,
        gaps:closed, gaps120:reopened, gaps600:stable, oldAgain:+(t.again!=null),
        reply:+(Math.abs((t.fireP??Infinity)-(t.fireE??Infinity))<=1800),
        frames:r.frames, sunk:+!!r.sunk, win:r.winner};
}
function summary(rows) {
    const sum=k=>rows.reduce((a,r)=>a+r[k],0);
    const count=f=>rows.filter(f).length;
    const shots=sum('fired'), sec=k=>shots?+(sum(k)/shots/60).toFixed(1):null;
    const active = sum('mutual') + sum('single') + sum('dark');
    return {games:rows.length, shots, mutualPct:active?+(100*sum('mutual')/active).toFixed(1):null, lead:sum('lead'),hit:sum('hit'),reply:sum('reply'),
        leadWin:sum('leadWin'), unopposedKill:sum('unopposedKill'), noReply:sum('noReply'), solo30:count(r=>r.soloRun >= 1800), replyFirst:sum('replyFirst'),
        lostWithLight:count(r=>r.unopposedKill && r.firstLight), lostWithoutHull:count(r=>r.unopposedKill && r.firstHull==null),
        oldAgain:sum('oldAgain'),rejoin:count(r=>r.gaps),rejoin120:count(r=>r.gaps120),rejoin600:count(r=>r.gaps600),
        firstGap1:count(r=>r.firstGap===1),mutual600:count(r=>r.longestMutual>600),
        mutualSec:sec('mutual'),singleSec:sec('single'),darkSec:sec('dark'),
        sunk:sum('sunk'),wins:count(r=>r.win==='player'),meanSeconds:Math.round(sum('frames')/rows.length/60)};
}
function read(path) {
    const raw=JSON.parse(fs.readFileSync(path,'utf8'));
    assert(raw.length && raw.every(r=>r.timing?.optical && !r.errors.length),'計測エラー '+path);
    const rows=raw.map(measure).sort((a,b)=>a.name.localeCompare(b.name));
    assert.equal(new Set(rows.map(r=>r.name)).size,rows.length);
    return rows;
}
if (require.main===module) {
    const [before,after,csv] = process.argv.slice(2);
    const a=read(before), b=read(after);
    assert.deepEqual(a.map(r=>r.name), b.map(r=>r.name),'試合の組み合わせが違う');
    console.log(before, JSON.stringify(summary(a)));
    console.log(after, JSON.stringify(summary(b)));
    if (csv) {
        assert(csv.startsWith('--csv='));
        const keys=Object.keys(a[0]).filter(k=>k!=='name');
        const rows=[['name',...['old','new'].flatMap(p=>keys.map(k=>p+'_'+k))]];
        for(let i=0;i<a.length;i++) rows.push([a[i].name,...[a[i],b[i]].flatMap(r=>keys.map(k=>r[k]))]);
        fs.writeFileSync(csv.slice(6),rows.map(r=>r.join(',')).join('\n')+'\n');
    }
}
module.exports={measure,summary,read};
