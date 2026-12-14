// 第258弾 (計測のみ): コア試作で「見る側の霧の上限」を外した目視を試す。ゲーム本体は変えず、読み込む時だけ書き換える。
//   無指定 = 入力ファイルの実装そのまま。旧版を比較する時は git show 45bd93a:prototype/game.js > /tmp/pre260.js
//   V0 = 旧版 (見える距離 = min(見る側の有視界の視線, 450+3200×相手の明るさ))
//   V1 = 見る側の上限を外す: 見える距離 = (450+K×相手の明るさ) ÷ (1 + C×視線上の雲の量[濃さ100%の1000u=1])。450uの内は必ず見える
//   VAR=V0|V1 K=3200 C=1 MIN=15 W=4
// 準備: python3 -m http.server 8099 (リポジトリの一番上で)
// 使い方: VAR=V1 K=8000 node tools/measure_core_vis.cjs out.json prototype/game.js
const fs = require('fs'), { chromium } = require('playwright');
const out = process.argv[2]; let src = fs.readFileSync(process.argv[3], 'utf8');
const F = (+process.env.MIN || 15) * 3600, W = +process.env.W || 4, VAR = process.env.VAR || 'native';
const K = +process.env.K || 3200, C = process.env.C === undefined ? 1 : +process.env.C;
const SEEDS = (process.env.SEEDS || '501,502').split(',').map(Number);
function patch(s, a, b) { if (!s.includes(a)) throw new Error('patch miss: ' + a.slice(0, 60)); return s.replace(a, b); }
const hasC = src.includes('function coreOpticalLimit(');
if ((VAR === 'V0' && hasC) || (VAR === 'C' && !hasC) || !['native', 'V0', 'V1', 'C'].includes(VAR))
    throw new Error('VAR と入力が不一致。V0 は第259弾のソース、C は第260弾のソースが必要');
if (VAR === 'V1' && hasC) {
    // 現行の同時観測・中点サンプル・航跡を維持して減衰式のみ比較する
    src = patch(src, 'VIS_CLOSE + (CORE.visMax - VIS_CLOSE) * Math.min(1, b / CORE.visSaturation)', 'VIS_CLOSE + ' + K + ' * Math.min(1, b)');
    src = patch(src, 'r * Math.exp(-depth)', 'r / (1 + ' + C + ' * depth)');
} else if (VAR === 'V1') {
    src = patch(src, 'function coreScoreTick() {',
        `function coreSeeReach(t, ox, oy) {
    const b = Math.min(1, sigPeak(t, 'optic') + 0.5 * sigPeak(t, 'heat'));
    const dx = t.x - ox, dy = t.y - oy, d = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(d / 150));
    let c = 0; for (let i = 1; i <= n; i++) c += getHiggsIntensity(ox + dx * i / n, oy + dy * i / n);
    c *= d / n / 1000;
    return Math.max(VIS_CLOSE, (CORE.visMin + ${K} * b) / (1 + ${C} * c));
}
function coreScoreTick() {`);
    src = patch(src, 'dist <= visionReachAt(Math.atan2(e.y - player.y, e.x - player.x)) * (_vj ? 1 - _vj.deg : 1) && dist <= coreVisMax(e)',
        '(coreMode ? dist <= coreSeeReach(e, player.x, player.y) : (dist <= visionReachAt(Math.atan2(e.y - player.y, e.x - player.x)) * (_vj ? 1 - _vj.deg : 1) && dist <= coreVisMax(e)))');
    src = patch(src, 'distToPlayer <= coreVisMax(player) && distToPlayer < Math.max(visClose(this), myDetectRange) && losReach(this.x, this.y, Math.atan2(player.y - this.y, player.x - this.x), Math.max(VIS_CLOSE, myDetectRange)) >= distToPlayer',
        '(coreMode ? distToPlayer <= coreSeeReach(player, this.x, this.y) : (distToPlayer <= coreVisMax(player) && distToPlayer < Math.max(visClose(this), myDetectRange) && losReach(this.x, this.y, Math.atan2(player.y - this.y, player.x - this.x), Math.max(VIS_CLOSE, myDetectRange)) >= distToPlayer))');
}
// 第259弾: RANGE=魚雷の射程 (コア試作の CORE.mslRange を読む時だけ書き換える)
if (process.env.RANGE) src = patch(src, 'mslRange: 6000,', 'mslRange: ' + (+process.env.RANGE) + ',');
// 同一フレームの斉射を一回と数える。座標射撃は matchRecEvent に入らない場合もある。
const ctor = 'constructor(x, y, target, isPlayer, type, dmgScale = 1) {';
src = patch(src, ctor, ctor + ' window.__coreShot?.(isPlayer);');
const pairs = [['standard', 'standard'], ['aggressive', 'aggressive'], ['stealthy', 'stealthy'], ['hunter', 'hunter'], ['cautious', 'cautious'], ['aggressive', 'stealthy'], ['hunter', 'aggressive'], ['schemer', 'standard']];
const cases = []; for (const [a, b] of pairs) for (const sd of SEEDS) cases.push([a + '-' + b + '-' + sd, sd + a.length * 13 + b.length, a, b]);
(async () => {
    const br = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }); const res = []; let i = 0;
    async function one(c) {
        const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(s => { let a = s >>> 0; window.__R = () => { a = s >>> 0 }; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; window.requestAnimationFrame = () => 0 }, c[1]);
        await p.route('**/prototype/game.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: src }));
        await p.goto('http://127.0.0.1:8099/prototype/index.html');
        const r = await p.evaluate(([name, seed, pP, eP, F]) => {
            localStorage.setItem('darkEchoBriefed', '1'); comCfg = comDefaultCfg();
            Object.assign(comCfg, { ship: 'assault', enemy: 'assault', mode: 'core', pPreset: pP, ePreset: eP, pp: { ...COM_PRESETS[pP].p }, ep: { ...COM_PRESETS[eP].p }, pCtl: 'com', higgsView: true, think: false, cap: false, lo: null });
            window.__R(); window.__rpSeed = seed; gameLoopRunning = true; startComDemo();
            const E0 = () => enemies.find(e => e.type !== 'fighter');
            // 「聞いている」= 直近10秒に相手の方位の記録がある (自機も敵も同じ記録 _addObs の形で比べる)
            const recentObs = sa => { if (!sa || !sa.obs || !sa.obs.length) return false; let m = -1e9; for (const o of sa.obs) m = Math.max(m, o.f || 0); return m >= _frameCount - 600; };
            const anyObs = sa => !!(sa && sa.obs && sa.obs.length);
            const pSa = E => _signalAnalysis[enemySid(E)], eSa = E => E._sa;
            const T = { hearP: null, hearE: null, seeP: null, seeE: null, seePd: null, seeEd: null, fire: null, firstDmg: null };
            const traces = { ship: 0, missile: 0, readings: 0, shipDone: 0, missileDone: 0, pDone: 0, eDone: 0 };
            if (typeof analyzeCoreWake === 'function') {
                const analyze = window.analyzeCoreWake, mark = window.recordCoreWake;
                window.analyzeCoreWake = function (ship, side, bands) {
                    const clue = ship._cloudClue, job = coreTraceJobs.get(ship);
                    analyze(ship, side, bands);
                    if (coreTraceJobs.has(ship) && job !== coreTraceJobs.get(ship)) traces.readings++;
                    if (ship._cloudClue !== clue) {
                        traces[side ? 'eDone' : 'pDone']++;
                        traces[ship._cloudClue.missile ? 'missileDone' : 'shipDone']++;
                    }
                };
                window.recordCoreWake = function (...args) {
                    const count = wakeRibbons.length;
                    mark(...args);
                    if (wakeRibbons.length > count) traces[args[3] === 'missile' ? 'missile' : 'ship']++;
                };
            }
            // 第261弾。目視の成立と、COMの行動処理が目視を読んだ時刻は別（再配置中など）。
            const flash = { launches: 0, observed: 0, flashOnly: 0, beyondHull: 0, extraLight: 0, blocked: 0,
                firstBy: null, firstF: null, firstLight: null, firstHull: null, firstRead: null, reply: null };
            if (typeof coreRecordShot === 'function') {
                const record = window.coreRecordShot;
                window.coreRecordShot = function (ship) {
                    const point = record(ship);
                    flash.launches++;
                    if (point) {
                        flash.observed++;
                        const ob = ship === player ? E0() : player;
                        // 同一の発射と経路で、上限12,000uだと届かない件数。コア試作は攻撃型同士（妨害なし）。
                        const d = Math.hypot(ob.x - point.x, ob.y - point.y);
                        if (d > CORE.visMax) flash.beyondHull++;
                        if (d > VIS_CLOSE && d > coreOpticalLimit(sightModifiers(ob, CORE.visMax),
                            coreCloudDepth(ob, point, d))) flash.extraLight++;
                        if (!(ship === player ? E0()._coreSees : ship.inVision)) flash.flashOnly++;
                    } else flash.blocked++;
                    if (flash.firstLight === null) flash.firstLight = !!point;
                    return point;
                };
            }
            const timing = { p: null, e: null, fireP: null, fireE: null, first: null, lost: null, again: null };
            window.__coreShot = byP => {
                timing[byP ? 'fireP' : 'fireE'] ??= _frameCount;
                timing.first ??= byP ? 'p' : 'e';
                if (flash.firstF == null) {
                    flash.firstF = _frameCount;
                    flash.firstBy = timing.first;
                } else if (byP !== (flash.firstBy === 'p')) flash.reply ??= _frameCount - flash.firstF;
            };
            // 両席の光学判定と行動側の読取を分ける。発射後の位置を初射の評価に混ぜない。
            const opening = timing.opening = { p:null, e:null, lost:null, inRange:null, aligned:null, states:{} };
            // 目視の成立を毎フレーム両席で記録する。0=双方見えず、1=自機のみ、2=敵のみ、3=双方。
            // COMが判断を休止しただけのフレームを失探に数えない。初射時に未発見なら初観測まで失探に含めない。
            const optical = timing.optical = [];
            // 初射を受けた側。最初の返射までの観測と、実際に選べた行動を切り分ける。
            const response = timing.response = { lightF:null, seen:0, reviewed:0, inRange:0, aligned:0,
                blind:0, facing:0, coast:0, trace:0, react:0, atFlash:false, replyVisible:null };
            const step = window.stepWorld;
            let contact = false, mutualRun = 0;
            // 初発射以降、双方の艦体が同時に見える時間。敵COMが判断を休むフレームも視界判定で数える。
            timing.mutual = 0; timing.longestMutual = 0; timing.afterShot = 0;
            window.stepWorld = function () {
                step();
                const e = E0();
                if (!e || e.hp <= 0 || player.hp <= 0) return;
                const pSee = e.inVision, eSee = e._sawPlayerF === _frameCount;
                if (pSee) opening.p ??= _frameCount;
                if (e._coreSees) opening.e ??= _frameCount;
                if (flash.firstF == null && (opening.p == null) !== (opening.e == null)) {
                    const byP = opening.p != null;
                    const me = byP ? player : e, other = byP ? e : player;
                    if (!(byP ? pSee : e._coreSees)) opening.lost ??= _frameCount;
                    else if (Math.hypot(other.x-me.x, other.y-me.y) <= CORE.mslRange) {
                        opening.inRange ??= _frameCount;
                        const angle = Math.atan2(other.y-me.y, other.x-me.x);
                        if (Math.abs(_angDiff(angle, me.angle)) <= WEAPON_FIRE_ARC.missile) opening.aligned ??= _frameCount;
                        const phase = byP ? 'player' : e.aiState;
                        opening.states[phase] = (opening.states[phase] || 0) + 1;
                    }
                }
                if (flash.firstF != null) {
                    const dt = _frameCount - flash.firstF;
                    timing.afterShot++;
                    const own = flash.firstBy === 'e';
                    const defender = own ? player : e, seen = own ? pSee : e._coreSees;
                    const reply = own ? timing.fireP : timing.fireE;
                    if (reply === _frameCount) {
                        response.replyVisible = !!seen;
                        response.atFlash = defender._replyF === _frameCount;
                    }
                    if (reply == null && dt > 0) {
                        const p = coreFlashMark(defender);
                        if (seen) {
                            response.seen++;
                            const w = defender._watch;
                            if (w?.f === _frameCount && _frameCount > w.review) {
                                response.reviewed++;
                                const dx=w.x-defender.x, dy=w.y-defender.y;
                                if (Math.hypot(dx,dy) < actorWeaponRange(defender,'missile')) {
                                    response.inRange++;
                                    if (Math.abs(_angDiff(Math.atan2(dy,dx),defender.angle)) < WEAPON_FIRE_ARC.missile)
                                        response.aligned++;
                                }
                            }
                        } else if (p) {
                            response.lightF ??= dt;
                            response.blind++;
                            if (Math.abs(_angDiff(Math.atan2(p.y-defender.y,p.x-defender.x),defender.angle)) < WEAPON_FIRE_ARC.missile)
                                response.facing++;
                            if (defender._signalInput?.engineOn === false) response.coast++;
                            if (coreTraceHint(defender)) response.trace++;
                            if (defender._responseF === _frameCount) response.react++;
                        }
                    }
                    const state = (pSee ? 1 : 0) | (e._coreSees ? 2 : 0);
                    const last = optical[optical.length - 1];
                    if (last && last[0] === state) last[1]++;
                    else optical.push([state, 1]);
                    if (pSee && e._coreSees) {
                        timing.mutual++;
                        timing.longestMutual = Math.max(timing.longestMutual, ++mutualRun);
                    } else mutualRun = 0;
                    if (flash.firstBy === 'p' ? e._coreSees : pSee) flash.firstHull ??= dt;
                    if (flash.firstBy === 'p' ? eSee : pSee) flash.firstRead ??= dt;
                }
                if ((pSee || eSee) && timing.seeD == null)
                    timing.seeD = Math.round(Math.hypot(e.x - player.x, e.y - player.y));
                if (pSee) timing.p ??= _frameCount;
                if (eSee) timing.e ??= _frameCount;
                if (pSee || eSee) {
                    if (timing.lost != null) timing.again ??= _frameCount;
                    contact = true;
                } else if (contact && timing.first) timing.lost ??= _frameCount;
                else contact = false;
            };
            const amb = { p: 0, e: 0 }; let sunk = null;
            // 撃った瞬間・当たった瞬間の状態を、出来事を記録する所で取る (次の計測までに発射の閃光などで変わる前)
            const _mre = matchRecEvent;
            window.matchRecEvent = function (kind, x, y, text) {
                try {
                    const E = E0();
                    if (E && player) {
                        const D = Math.round(Math.hypot(E.x - player.x, E.y - player.y));
                        if (T.fire == null && (kind === 'fireP' || kind === 'fireE')) {
                            const byP = kind === 'fireP';
                            T.fire = { by: byP ? 'p' : 'e', f: _frameCount, d: D, victimSees: byP ? E.detectionTimer > 60 : !!E.inVision, victimHears: byP ? recentObs(eSa(E)) : recentObs(pSa(E)) };
                        }
                        if (kind === 'hitP' || kind === 'hitE') {
                            const isAmb = /奇襲/.test(String(text || ''));
                            if (kind === 'hitP' && isAmb) amb.e++;
                            if (T.firstDmg == null) { const byP = kind === 'hitE'; T.firstDmg = { by: byP ? 'p' : 'e', f: _frameCount, d: D, ambush: byP ? null : isAmb }; }
                        }
                        if (kind === 'killE' && !sunk) sunk = 'e';
                        if (kind === 'deathP' && !sunk && !player._defeat) sunk = 'p';
                    }
                } catch (e) { }
                return _mre.apply(this, arguments);
            };
            const amb0 = huntStats ? huntStats.ambushes || 0 : 0;
            const dist = [], bright = { mv: [], st: [] };
            const stepN = 30;
            while (_frameCount < F) {
                window.__simSteps(stepN); const E = E0(); if (!E || !player || player.hp <= 0 || sectorCleared) break; const f = _frameCount;
                const D = Math.hypot(E.x - player.x, E.y - player.y);
                if (T.hearP == null && anyObs(pSa(E))) T.hearP = f;
                if (T.hearE == null && anyObs(eSa(E))) T.hearE = f;
                if (T.seeP == null && E.inVision) { T.seeP = f; T.seePd = Math.round(D); }
                if (T.seeE == null && E.detectionTimer > 60) { T.seeE = f; T.seeEd = Math.round(D); }
                if (f % 600 < stepN) {
                    dist.push(Math.round(D));
                    for (const s of [player, E]) { const b = Math.min(1, sigPeak(s, 'optic') + 0.5 * sigPeak(s, 'heat')); const v = Math.hypot(s.vx || 0, s.vy || 0) || (s.currentSpeed || 0); (v > 0.3 ? bright.mv : bright.st).push(+b.toFixed(3)); }
                }
            }
            const rr = matchRecordData();
            amb.p = (huntStats ? huntStats.ambushes || 0 : 0) - amb0;
            const med = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null;
            return { name, timing, flash, traces, frames: _frameCount, winner: rr.result.winner, score: coreScore, T, amb, sunk, dmed: med(dist), dmin: dist.length ? Math.min(...dist) : null, bMove: med(bright.mv), bStill: med(bright.st), pHp: Math.round(Math.max(0, player.hp)), eHp: E0() ? Math.round(E0().hp) : 0 };
        }, [...c, F]);
        r.errors = errs.slice(0, 3); await p.close(); return r;
    }
    async function wk() { while (i < cases.length) { const c = cases[i++]; try { const r = await one(c); res.push(r); console.log(r.name, r.frames, r.winner, 'see', r.T.seeP, r.T.seePd, r.T.seeE, r.T.seeEd, 'fire', JSON.stringify(r.T.fire), 'amb', r.amb.p, r.amb.e, r.errors.length ? 'ERR ' + r.errors[0] : '') } catch (e) { console.log('ERR', c[0], e.message) } fs.writeFileSync(out, JSON.stringify(res, null, 1)) } }
    await Promise.all(Array.from({ length: W }, wk)); await br.close();
    if (res.length !== cases.length || res.some(r => r.errors.length)) process.exitCode = 1;
})();
