// 第258弾: measure_core_vis.cjs の出力をまとめる。node tools/analyze_core_vis.cjs a.json b.json ...
const fs = require('fs');
const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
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
}
