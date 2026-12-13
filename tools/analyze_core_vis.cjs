// 第258弾: measure_core_vis.cjs の出力をまとめる。node tools/analyze_core_vis.cjs a.json b.json ...
const fs = require('fs');
const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); const i = a.length >> 1; return !a.length ? null : a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2; };
for (const f of process.argv.slice(2)) {
    const R = JSON.parse(fs.readFileSync(f, 'utf8')); const n = R.length;
    const seenAny = R.filter(r => r.T.seeP != null || r.T.seeE != null);
    // 先に目視した側と、相手が10秒以内に見返したか
    let oneSided = 0, simul = 0; const seeD = [];
    for (const r of seenAny) {
        const a = r.T.seeP, b = r.T.seeE;
        seeD.push(a != null && (b == null || a <= b) ? r.T.seePd : r.T.seeEd);
        if (a != null && b != null && Math.abs(a - b) <= 600) simul++; else oneSided++;
    }
    const fire = R.filter(r => r.T.fire); const fd = R.filter(r => r.T.firstDmg);
    const fireUnaware = fire.filter(r => !r.T.fire.victimSees && !r.T.fire.victimHears).length, fireHear = fire.filter(r => r.T.fire.victimHears).length;
    const amb = R.reduce((s, r) => s + r.amb.p + r.amb.e, 0);
    const dec = R.filter(r => r.winner && r.winner !== 'none');
    const kills = R.filter(r => r.sunk).length; // 撃沈だけ (点数の負けで耐久0になった分は数えない)
    const err = R.filter(r => r.errors && r.errors.length).length;
    console.log(`${f.split('/').pop()}  試合${n} 例外${err}`);
    console.log(`  目視が起きた ${seenAny.length}/${n} (片側だけ先に見た ${oneSided}・10秒以内に見返された ${simul})  最初の目視の距離 中央値 ${med(seeD)}u`);
    console.log(`  最初の発射 ${fire.length}/${n} 距離中央値 ${med(fire.map(r => r.T.fire.d))}u・撃たれる側が 直近10秒に聞いていた ${fireHear}/${fire.length}・見ても聞いてもいなかった ${fireUnaware}/${fire.length}`);
    console.log(`  最初の被弾 ${fd.length}/${n} 距離中央値 ${med(fd.map(r => r.T.firstDmg.d))}u  奇襲 ${amb} (自機COM ${R.reduce((s, r) => s + r.amb.p, 0)}・敵 ${R.reduce((s, r) => s + r.amb.e, 0)})`);
    console.log(`  撃沈 ${kills}  最接近の中央値 ${med(R.map(r => r.dmin))}u  明るさ 動く ${med(R.map(r => r.bMove))} / 止まる ${med(R.map(r => r.bStill))}`);
    if (R.length && R.every(r => r.traces) && R.some(r => r.traces.ship || r.traces.missile)) {
        const tot = Object.keys(R[0].traces).map(k => [k, R.reduce((n, r) => n + r.traces[k], 0)]);
        console.log('  雲の航跡', Object.fromEntries(tot), '解析完了のある試合', R.filter(r => r.traces.shipDone || r.traces.missileDone).length);
    }
    if (R.length && R.every(r => r.flash && r.timing)) {
        const total = k => R.reduce((n, r) => n + (r.flash[k] || 0), 0);
        const lead = R.filter(({ timing: t, flash: z }) => {
            const a = t.p ?? Infinity, b = t.e ?? Infinity;
            return z.firstF != null && Math.min(a, b) < z.firstF && z.firstF < Math.max(a, b);
        });
        const within = k => lead.filter(({ flash: z }) => z[k] != null && z[k] <= 2).length;
        const observed = lead.filter(({ flash: z }) => z.firstLight).length;
        const blind = lead.filter(({ flash: z }) => z.firstHull == null).length;
        const reply = lead.filter(({ flash: z }) => z.reply != null && z.reply <= 1800).length;
        console.log(`  先制${lead.length}件中、発射後2f以内に視界判定 ${within('firstHull')}・目視処理 ${within('firstRead')}、終了まで目視なし ${blind}、30秒以内の反撃 ${reply}`);
        if (total('launches')) {
            console.log(`  発砲光 ${total('observed')}/${total('launches')}（発射時に艦影なし ${total('flashOnly')}・実距離12,000u超 ${total('beyondHull')}）先制時 ${observed}/${lead.length}`);
            if ('extraLight' in R[0].flash) console.log(`  同じ発射で光の上限を12,000uにすると届かない ${total('extraLight')}件`);
        }
    }
    if (R.length && R.every(r => r.timing)) {
        let ahead = 0, before = 0, opens = 0, hits = 0, instant = 0, shots = 0, reply = 0, again = 0;
        let unseen = 0, sameFrame = 0, firstImpact = 0, decision = 0, exposed = 0;
        const distances = [];
        for (const {timing: t, T} of R) {
            if (t.seeD != null) distances.push(t.seeD);
            const a = t.p ?? Infinity, b = t.e ?? Infinity;
            const first = Math.min(t.fireP ?? Infinity, t.fireE ?? Infinity);
            if (first < Infinity) {
                shots++;
                // 同フレームの処理順による差を含めない。目視以外の受信は問わない。
                const own = t.first === 'p' ? a : b, other = t.first === 'p' ? b : a;
                if (own <= first && first < other) {
                    if (own === first) sameFrame++;
                    else {
                        unseen++;
                        if (first - own >= 60) decision++;
                        if (other - first <= 2) exposed++;
                        if (T.firstDmg?.by === t.first) firstImpact++;
                    }
                }
                if (t.fireP != null && t.fireE != null && Math.abs(t.fireP - t.fireE) <= 1800) reply++;
                if (t.again != null) again++;
            }
            if (Math.min(a, b) === 1) instant++;
            if (!(Math.abs(a - b) > 600)) continue; // 両者未視認も除外
            ahead++;
            if (Math.min(a, b) >= first) continue;
            before++;
            if ((a < b ? 'p' : 'e') !== t.first) continue;
            opens++;
            if (T.firstDmg?.by === t.first) hits++;
        }
        if (distances.length) console.log(`  毎フレーム初目視 ${distances.length}/${n} 距離中央値 ${med(distances)}u`);
        console.log(`  相手に見られる前に初発射 (初目視の次フレーム以降) ${unseen}/${n} → 同じ側が先に命中 ${firstImpact}。別集計 初目視と同時に先制 ${sameFrame}`);
        console.log(`  先制${unseen}件のうち初目視から発射まで1秒以上 ${decision}、発射後2フレーム以内に相手も初目視 ${exposed}`);
        console.log(`  毎フレーム集計  初目視差10秒超 ${ahead} → 初発射より前(無発射含む) ${before} → 同じ側が先制 ${opens} → 先に命中 ${hits}。開始1fで目視 ${instant}。30秒以内の反撃 ${reply}/${shots}、発射後双方が見失い再目視 ${again}/${shots}`);
    }
}
