// node tools/plot_core_escape.cjs before.json after.json docs/core-escape.svg
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [before,after,out] = process.argv.slice(2);
const inputs = [before,after].map(path=>JSON.parse(fs.readFileSync(path)));
const bars = ['#070f19','#42d0c2','#ffc563','#ef7971'];
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="402" viewBox="0 0 900 402">
<title>反撃開始後60秒間の目視状態。標準512と攻撃型501の変更前後</title>
<rect width="900" height="402" rx="12" fill="#101f30"/>
<g font-family="Noto Sans CJK JP, sans-serif" font-size="15" fill="#d5e4ef">
<text x="28" y="38" font-size="22" font-weight="700">反撃から60秒間の目視状態</text>`];
['双方見えず','自艦だけ目視','敵だけ目視','相互目視'].forEach((label,i)=>{
    const x = [344,482,632,764][i];
    svg.push(`<rect x="${x}" y="24" width="14" height="14" fill="${bars[i]}" stroke="#748aa1" />
<text x="${x+21}" y="38">${label}</text>`);
});
const cases = [['standard-standard-512','標準同士　512'],['aggressive-aggressive-501','攻撃型同士　501']];
const left = 100, step = 760 / 3600;
cases.forEach(([name,label],i)=>{
    const y = 106+164*i;
    svg.push(`<text x="28" y="${y-25}" font-size="17" font-weight="700">${label}</text>`);
    const rows = inputs.map(rs=>rs.find(r=>r.name===name)?.timing);
    assert(rows.every(t=>t && t.fireP!=null && t.fireE!=null));
    assert.equal(rows[0].fireP,rows[1].fireP);
    assert.equal(rows[0].fireE,rows[1].fireE);
    rows.forEach((t,j)=>{
        const top=y+44*j;
        svg.push(`<text x="28" y="${top+22}">${j?'第268弾':'第267弾'}</text>`);
        let cursor=-Math.abs(t.fireP-t.fireE);
        for(const [state,n] of t.optical) {
            const from=Math.max(0,cursor), to=Math.min(3600,cursor+n);
            if(to>from) svg.push(`<rect x="${(left+step*from).toFixed(3)}" y="${top}" width="${(step*(to-from)).toFixed(3)}" height="30" fill="${bars[state]}" />`);
            cursor+=n;
            if(cursor>=3600) break;
        }
        assert(cursor>=3600);
    });
    for(let s=0;s<=60;s+=10) {
        const x=left+step*s*60;
        svg.push(`<path d="M${x} ${y-5}v84" stroke="#cfdfed" stroke-opacity=".4" stroke-dasharray="3 4"/>
<text x="${x}" y="${y+98}" fill="#a6c3da" text-anchor="middle">${s}秒</text>`);
    }
});
fs.writeFileSync(out,svg.join('\n')+'\n</g></svg>\n');
