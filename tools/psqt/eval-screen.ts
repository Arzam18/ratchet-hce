/**
 * Reusable zero-game eval pre-race screen over played PGN games (no external engine calls).
 *
 * Compares a base and candidate `ratchet-stats.wasm` (auto-detecting each build's `unitsPerCp`) across:
 *   1. 4-layer and 9-subsystem RMS (cp) plus cross-layer cancellation ratio (`1 - var(sum)/sum(var)`);
 *   2. Per-phase (`Open`, `Mid`, `Late`, `End QQ`, `End Q1`, `End Q0`) and target-slice (`has-passer`,
 *      `high-ks`, `noQ-rooks`, `end-1wing`, `OCB`) conditional parity (mean |ev|, std ratio, OLS slope/R2/RMSE);
 *   3. 2-ply quiet equal-material smoothness cliffs (`>=100 cp`, `>=150 cp`) plus clean 2-ply queen-trade
 *      (`QQ -> Q0`) jumps attributed by `E_SUB_*` driver;
 *   4. Static-eval to played search-score tracking WITH a matched-variance `NULL-shrink` control so
 *      variance compression cannot fake an eval improvement;
 *   5. Top-1% largest `|cand - base|` boards decomposed by `E_SUB_*`;
 *   6. Fast warm-hash in-tree search-sanity check (`--tree-nodes`, default `20000`, `0` to skip) measuring
 *      `avgD`, `QS_share`, `TT_hit%`, `RFP%`, `NMP_cut/try`, `Fut%`, and `LmrRes%` by phase band to catch
 *      NMP fail-low taxes and qsearch/RFP distortion before any race.
 *
 * Usage:
 *   bun tools/psqt/eval-screen.ts --base <base-stats.wasm> --cand <cand-stats.wasm> --pgn <file>
 *       [--games 200] [--skip 0] [--base-units <N>] [--cand-units <N>]
 *       [--tree-nodes 20000] [--tree-games 30] [--tree-step 4] [--tree-hash 32] [--out <report.md>]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as slots from "../../engines/ratchet/stats-slots.ts";
import { Engine, moveToUci } from "../../host/wasm.ts";
import { parseGames, splitGames } from "../pgn.ts";
import { PHASE_MAX } from "./records.ts";

const root = join(import.meta.dirname, "../..");

const SUB_NAMES = ["psq", "pawns", "shelter", "passers", "mobility", "pieces", "space", "threats", "ks"] as const;

const S_PSQ = slots.E_SUB_PSQ;
const S_PAWNS = slots.E_SUB_PAWNS;
const S_SHELTER = slots.E_SUB_SHELTER;
const S_PASSERS = slots.E_SUB_PASSERS;
const S_MOB = slots.E_SUB_MOBILITY;
const S_PIECES = slots.E_SUB_PIECES;
const S_SPACE = slots.E_SUB_SPACE;
const S_THREATS = slots.E_SUB_THREATS;
const S_KS = slots.E_SUB_KING_SAFETY;

// ---------------------------------------------------------------- board & scaling helpers

function isWhole(branch: number): boolean {
  return (
    branch === slots.B_NO_PAWNS_MINOR ||
    branch === slots.B_NO_PAWNS_GRADED ||
    branch === slots.B_WRONG_BISHOP ||
    branch === slots.B_FORTRESS ||
    branch === slots.B_ONE_QUEEN
  );
}

/** detects whether a build scaled both MG and EG halves on this position */
function detectWhole(
  branch: number,
  mg: number,
  eg: number,
  scale: number,
  phase: number,
  mop: number,
  evalW: number,
): boolean {
  if (scale === 256 || phase <= 0 || phase >= PHASE_MAX || mop !== 0) return isWhole(branch);
  const egScl = Math.trunc((eg * scale) / 256);
  const mgScl = Math.trunc((mg * scale) / 256);
  const vEgOnly = Math.trunc((mg * phase + egScl * (PHASE_MAX - phase)) / PHASE_MAX);
  const vWhole = Math.trunc((mgScl * phase + egScl * (PHASE_MAX - phase)) / PHASE_MAX);
  const errEg = Math.abs(vEgOnly - evalW);
  const errWh = Math.abs(vWhole - evalW);
  if (errWh !== errEg) return errWh < errEg;
  return isWhole(branch);
}

function isSpecial(branch: number): boolean {
  return branch === slots.B_DRAWN || branch === slots.B_KPK || branch === slots.B_KNNKP || branch === slots.B_KBNK;
}

interface BoardInfo {
  count: number;
  matSig: number;
  nonQMatSig: number;
  wQ: number;
  bQ: number;
  phaseBucket: number; // 0 Open, 1 Mid, 2 Late, 3 EndQQ, 4 EndQ1, 5 EndQ0
  hasPasser: boolean;
  noqRooks: boolean;
  end1Wing: boolean;
  ocb: boolean;
}

function inspectBoard(core: Engine): { info: BoardInfo; side: number } {
  const pos = core.corePosition();
  const board = pos.board;
  let count = 0;
  let wQ = 0;
  let bQ = 0;
  let wR = 0;
  let bR = 0;
  let wBL = 0;
  let wBD = 0;
  let bBL = 0;
  let bBD = 0;
  let wN = 0;
  let bN = 0;
  let pawnFiles = 0;
  const wPawns: number[] = [];
  const bPawns: number[] = [];
  for (let s = 0; s < 64; s++) {
    const p = board[s];
    if (!p) continue;
    count++;
    const t = p & 7;
    const c = (p & 8) >>> 3;
    if (t === 1) {
      pawnFiles |= 1 << (s & 7);
      if (c === 0) wPawns.push(s);
      else bPawns.push(s);
    } else if (t === 2) {
      if (c === 0) wN++;
      else bN++;
    } else if (t === 3) {
      const light = (((s >> 3) + (s & 7)) & 1) === 1;
      if (c === 0) {
        if (light) wBL++;
        else wBD++;
      } else {
        if (light) bBL++;
        else bBD++;
      }
    } else if (t === 4) {
      if (c === 0) wR++;
      else bR++;
    } else if (t === 5) {
      if (c === 0) wQ++;
      else bQ++;
    }
  }
  const wB = wBL + wBD;
  const bB = bBL + bBD;
  // Exact 10-piece-count material hash for equal-material and queen-trade 2-ply checks
  const nonQMatSig =
    wPawns.length + bPawns.length * 17 + wN * 289 + bN * 4913 + wB * 83521 + bB * 1419857 + wR * 11 + bR * 131;
  const matSig = nonQMatSig + wQ * 1373 + bQ * 13733;

  let phaseBucket = 5;
  if (count >= 26) phaseBucket = 0;
  else if (count >= 19) phaseBucket = 1;
  else if (count >= 13) phaseBucket = 2;
  else if (wQ > 0 && bQ > 0) phaseBucket = 3;
  else if (wQ + bQ === 1) phaseBucket = 4;

  let hasPasser = false;
  for (let i = 0; i < wPawns.length && !hasPasser; i++) {
    const f = wPawns[i] & 7;
    const r = wPawns[i] >> 3;
    let blk = false;
    for (let j = 0; j < bPawns.length; j++) {
      if (Math.abs((bPawns[j] & 7) - f) <= 1 && bPawns[j] >> 3 > r) {
        blk = true;
        break;
      }
    }
    if (!blk) hasPasser = true;
  }
  for (let i = 0; i < bPawns.length && !hasPasser; i++) {
    const f = bPawns[i] & 7;
    const r = bPawns[i] >> 3;
    let blk = false;
    for (let j = 0; j < wPawns.length; j++) {
      if (Math.abs((wPawns[j] & 7) - f) <= 1 && wPawns[j] >> 3 < r) {
        blk = true;
        break;
      }
    }
    if (!blk) hasPasser = true;
  }

  const noqRooks = wQ === 0 && bQ === 0 && wR + bR > 0;
  const qs = (pawnFiles & 0x0f) !== 0;
  const ks = (pawnFiles & 0xf0) !== 0;
  const end1Wing = count <= 14 && pawnFiles !== 0 && qs !== ks;
  const ocb = wB === 1 && bB === 1 && ((wBL === 1 && bBD === 1) || (wBD === 1 && bBL === 1));
  return {
    info: { count, matSig, nonQMatSig, wQ, bQ, phaseBucket, hasPasser, noqRooks, end1Wing, ocb },
    side: pos.side,
  };
}

// ---------------------------------------------------------------- slice & search-score accumulators

interface SliceAcc {
  n: number;
  sumB: number;
  sumC: number;
  sumAbsB: number;
  sumAbsC: number;
  sumB2: number;
  sumC2: number;
  sumBC: number;
  sumAbsD: number;
  sumD2: number;
}

const mkSlice = (): SliceAcc => ({
  n: 0,
  sumB: 0,
  sumC: 0,
  sumAbsB: 0,
  sumAbsC: 0,
  sumB2: 0,
  sumC2: 0,
  sumBC: 0,
  sumAbsD: 0,
  sumD2: 0,
});

function addSlice(a: SliceAcc, b: number, c: number): void {
  const d = c - b;
  a.n++;
  a.sumB += b;
  a.sumC += c;
  a.sumAbsB += Math.abs(b);
  a.sumAbsC += Math.abs(c);
  a.sumB2 += b * b;
  a.sumC2 += c * c;
  a.sumBC += b * c;
  a.sumAbsD += Math.abs(d);
  a.sumD2 += d * d;
}

function fmtSliceRow(name: string, a: SliceAcc): string {
  if (a.n === 0) return `| ${name.padEnd(11)} |     0 |     - |     - |    - |    - |    - |    - |    - |`;
  const mb = a.sumB / a.n;
  const mc = a.sumC / a.n;
  const vb = Math.max(0, a.sumB2 / a.n - mb * mb);
  const vc = Math.max(0, a.sumC2 / a.n - mc * mc);
  const cov = a.sumBC / a.n - mb * mc;
  const stdB = Math.sqrt(vb);
  const stdC = Math.sqrt(vc);
  const ratio = stdB > 1e-6 ? stdC / stdB : 1;
  const slope = vb > 1e-6 ? cov / vb : 1;
  const r2 = vb > 1e-6 && vc > 1e-6 ? (cov * cov) / (vb * vc) : 1;
  const rmse = Math.sqrt(a.sumD2 / a.n);
  const mad = a.sumAbsD / a.n;
  return (
    `| ${name.padEnd(11)} | ${String(a.n).padStart(5)} | ${(a.sumAbsB / a.n).toFixed(1).padStart(5)} ` +
    `| ${(a.sumAbsC / a.n).toFixed(1).padStart(5)} | ${ratio.toFixed(3).padStart(5)} ` +
    `| ${slope.toFixed(3).padStart(5)} | ${r2.toFixed(4).padStart(6)} | ${rmse.toFixed(1).padStart(5)} ` +
    `| ${mad.toFixed(1).padStart(5)} |`
  );
}

interface SrRow {
  phase: number;
  b: number;
  c: number;
  sr: number;
}

function evalSrStats(
  rows: SrRow[],
  pred: (r: SrRow) => number,
): {
  mae: number;
  rmse: number;
  p150: number;
  r: number;
} {
  let mae = 0;
  let mse = 0;
  let big = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < rows.length; i++) {
    const x = pred(rows[i]);
    const y = rows[i].sr;
    const e = Math.abs(x - y);
    mae += e;
    mse += e * e;
    if (e >= 150) big++;
    sx += x;
    sy += y;
    sxx += x * x;
    syy += y * y;
    sxy += x * y;
  }
  const n = rows.length;
  const vx = Math.max(0, sxx / n - (sx / n) ** 2);
  const vy = Math.max(0, syy / n - (sy / n) ** 2);
  const cov = sxy / n - (sx / n) * (sy / n);
  return {
    mae: mae / n,
    rmse: Math.sqrt(mse / n),
    p150: (big / n) * 100,
    r: vx > 1e-6 && vy > 1e-6 ? cov / Math.sqrt(vx * vy) : 0,
  };
}

function extractSubs(
  eng: Engine,
  side: number,
  units: number,
  out: Float64Array,
): { ev: number; layer: [number, number, number, number] } {
  const u = eng.evaluateUnits();
  const evalW = side ? -u : u;
  const ev = evalW / units;
  const st = eng.stats;
  const w = (e: number) => st.statScratch(slots.X_EVAL + e);
  const branch = w(slots.E_BRANCH);
  const phase = w(slots.E_PHASE);
  const scaleI = w(slots.E_SCALE);
  const scale = scaleI / 256;
  const whole = detectWhole(branch, w(slots.E_MG), w(slots.E_EG), scaleI, phase, w(slots.E_MOP), evalW);
  const mgF = isSpecial(branch) ? 0 : (whole ? scale : 1) * (phase / PHASE_MAX);
  const egF = isSpecial(branch) ? 0 : scale * ((PHASE_MAX - phase) / PHASE_MAX);
  for (let s = 0; s < slots.E_SUB_COUNT; s++) {
    const off = slots.E_SUB_BASE + s * 4;
    const mg = w(off) - w(off + 2);
    const eg = w(off + 1) - w(off + 3);
    out[s] = (mg * mgF + eg * egF) / units;
  }
  const l1 = out[S_PSQ];
  const l2 = out[S_PAWNS] + out[S_SHELTER];
  const l3 = out[S_PASSERS] + out[S_MOB] + out[S_PIECES] + out[S_SPACE] + out[S_THREATS];
  const l4 = ev - (l1 + l2 + l3);
  return { ev, layer: [l1, l2, l3, l4] };
}

// ---------------------------------------------------------------- in-tree search-sanity helper

interface TreeBandAcc {
  n: number;
  depthSum: number;
  nodes: number;
  qsProbes: number;
  ttProbes: number;
  ttHits: number;
  rfpTry: number;
  rfpCut: number;
  nmpTry: number;
  nmpCut: number;
  futTry: number;
  futCut: number;
  lmrTry: number;
  lmrRes: number;
}

const mkTreeBand = (): TreeBandAcc => ({
  n: 0,
  depthSum: 0,
  nodes: 0,
  qsProbes: 0,
  ttProbes: 0,
  ttHits: 0,
  rfpTry: 0,
  rfpCut: 0,
  nmpTry: 0,
  nmpCut: 0,
  futTry: 0,
  futCut: 0,
  lmrTry: 0,
  lmrRes: 0,
});

function sumRange(eng: Engine, baseSlot: number, len = 32): [number, number] {
  const st = eng.stats;
  let c = 0;
  let h = 0;
  for (let i = 0; i < len; i++) {
    c += st.statCount(baseSlot + i);
    h += st.statHits(baseSlot + i);
  }
  return [c, h];
}

function recordTreeSearch(eng: Engine, acc: TreeBandAcc, nodesLimit: number): void {
  const st = eng.stats;
  st.statClear();
  eng.setNodeLimit(nodesLimit);
  eng.goClock({});
  acc.n++;
  acc.depthSum += eng.depth();
  acc.nodes += eng.nodes();
  acc.qsProbes += st.statCount(slots.S_TT_QS + slots.Q_PROBE);
  const [ttC, ttH] = sumRange(eng, slots.S_TT_PROBE);
  const [rfpC, rfpH] = sumRange(eng, slots.S_RFP);
  const [nmpC, nmpH] = sumRange(eng, slots.S_NMP_CUT);
  const [futC, futH] = sumRange(eng, slots.S_FUTILITY);
  const [lmrC, lmrH] = sumRange(eng, slots.S_LMR_RESEARCH);
  acc.ttProbes += ttC;
  acc.ttHits += ttH;
  acc.rfpTry += rfpC;
  acc.rfpCut += rfpH;
  acc.nmpTry += nmpC;
  acc.nmpCut += nmpH;
  acc.futTry += futC;
  acc.futCut += futH;
  acc.lmrTry += lmrC;
  acc.lmrRes += lmrH;
}

function addTreeBand(dst: TreeBandAcc, src: TreeBandAcc): void {
  dst.n += src.n;
  dst.depthSum += src.depthSum;
  dst.nodes += src.nodes;
  dst.qsProbes += src.qsProbes;
  dst.ttProbes += src.ttProbes;
  dst.ttHits += src.ttHits;
  dst.rfpTry += src.rfpTry;
  dst.rfpCut += src.rfpCut;
  dst.nmpTry += src.nmpTry;
  dst.nmpCut += src.nmpCut;
  dst.futTry += src.futTry;
  dst.futCut += src.futCut;
  dst.lmrTry += src.lmrTry;
  dst.lmrRes += src.lmrRes;
}

function pct(a: number, b: number): number {
  return b > 0 ? (a / b) * 100 : 0;
}

function signed(v: number, digits = 2): string {
  return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}`;
}

// ---------------------------------------------------------------- main screen runner

function parseSearchComment(comment: string): number | null {
  if (!comment || comment.includes("book")) return null;
  const m = comment.match(/^([+-]?\d+(?:\.\d+)?)\//);
  if (!m) return null;
  return Math.round(Number(m[1]) * 100);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const basePath = opt("--base");
  const candPath = opt("--cand") ?? join(root, "build/ratchet-stats.wasm");
  const pgnPath = opt("--pgn");
  if (!basePath || !pgnPath) {
    console.error(
      "usage: bun tools/psqt/eval-screen.ts --base <base-stats.wasm> --cand <cand-stats.wasm> --pgn <file> " +
        "[--games 200] [--skip 0] [--base-units <N>] [--cand-units <N>] [--out <report.md>]",
    );
    process.exit(1);
  }
  const maxGames = Number(opt("--games") ?? 200);
  const skipGames = Number(opt("--skip") ?? 0);
  const treeNodes = Number(opt("--tree-nodes") ?? 20000);
  const treeGames = Number(opt("--tree-games") ?? 30);
  const treeStep = Math.max(1, Number(opt("--tree-step") ?? 4));
  const treeHash = Number(opt("--tree-hash") ?? 32);
  const outPath = opt("--out");

  const core = await Engine.load(join(root, "build/core.wasm"));
  const base = await Engine.load(basePath);
  const cand = await Engine.load(candPath);
  const bUnits = Number(opt("--base-units") ?? base.unitsPerCp());
  const cUnits = Number(opt("--cand-units") ?? cand.unitsPerCp());

  const pgnText = readFileSync(pgnPath, "utf8");
  const rawGames = splitGames(pgnText).slice(skipGames, skipGames + maxGames);
  const replayer = {
    setPosition: (fen: string, moves: string[]) => core.setPosition(fen, moves),
    legalUci: () => core.legalMoves().map(moveToUci),
  };
  const games = parseGames(rawGames, replayer);

  const sliceNames = [
    "ALL",
    "Open>=26",
    "Mid19-25",
    "Late13-18",
    "EndQQ",
    "EndQ1",
    "EndQ0",
    "has-passer",
    "high-ks",
    "noQ-rooks",
    "end-1wing",
    "OCB",
  ];
  const slices = sliceNames.map(mkSlice);

  const subB2 = new Float64Array(9);
  const subC2 = new Float64Array(9);
  const subD2 = new Float64Array(9);
  const subAbsD = new Float64Array(9);
  const layB2 = new Float64Array(4);
  const layC2 = new Float64Array(4);
  let sumTotB2 = 0;
  let sumTotC2 = 0;
  let nPos = 0;

  // 2-ply quiet equal-material smoothness accumulators
  let q2N = 0;
  let q2SumB = 0;
  let q2SumC = 0;
  let q2B100 = 0;
  let q2C100 = 0;
  let q2B150 = 0;
  let q2C150 = 0;
  const q2DrvB = new Int32Array(9);
  const q2DrvC = new Int32Array(9);

  // 2-ply clean queen-trade (QQ -> Q0) jump accumulators
  let qtN = 0;
  let qtSumB = 0;
  let qtSumC = 0;
  let qtB150 = 0;
  let qtC150 = 0;
  let qtSrN = 0;
  let qtSrSum = 0;
  let qtSr150 = 0;
  const qtDrvB = new Int32Array(9);
  const qtDrvC = new Int32Array(9);
  const qtAlB = new Float64Array(9);
  const qtAlC = new Float64Array(9);

  const srRows: SrRow[] = [];
  const deltas: Array<{ absD: number; d: number; b: number; c: number; phase: number; dSub: Float64Array }> = [];

  const bSub = new Float64Array(9);
  const cSub = new Float64Array(9);

  for (const g of games) {
    const startFen = g.fen;
    core.setPosition(startFen, []);
    base.setPosition(startFen, []);
    cand.setPosition(startFen, []);

    const prevEvB = [Number.NaN, Number.NaN];
    const prevEvC = [Number.NaN, Number.NaN];
    const prevMat = [-1, -1];
    const prevNonQMat = [-1, -1];
    const prevWQ = [0, 0];
    const prevBQ = [0, 0];
    const prevSrW = [Number.NaN, Number.NaN];
    const prevChk = [true, true];
    const prevSubB = [new Float64Array(9), new Float64Array(9)];
    const prevSubC = [new Float64Array(9), new Float64Array(9)];

    for (let ply = 0; ply < g.moves.length; ply++) {
      const mvStr = g.moves[ply];
      const comment = g.comments[ply] ?? "";
      const legal = core.legalMoves();
      const m = legal.find((x) => moveToUci(x) === mvStr);
      if (m === undefined) break;

      const isBook = comment.includes("book");
      const inChk = core.inCheck();
      if (!isBook && !inChk) {
        const { info, side } = inspectBoard(core);
        const bRes = extractSubs(base, side, bUnits, bSub);
        const cRes = extractSubs(cand, side, cUnits, cSub);
        nPos++;
        sumTotB2 += bRes.ev * bRes.ev;
        sumTotC2 += cRes.ev * cRes.ev;
        for (let s = 0; s < 9; s++) {
          subB2[s] += bSub[s] * bSub[s];
          subC2[s] += cSub[s] * cSub[s];
          const d = cSub[s] - bSub[s];
          subD2[s] += d * d;
          subAbsD[s] += Math.abs(d);
        }
        for (let l = 0; l < 4; l++) {
          layB2[l] += bRes.layer[l] * bRes.layer[l];
          layC2[l] += cRes.layer[l] * cRes.layer[l];
        }

        addSlice(slices[0], bRes.ev, cRes.ev);
        addSlice(slices[1 + info.phaseBucket], bRes.ev, cRes.ev);
        if (info.hasPasser) addSlice(slices[7], bRes.ev, cRes.ev);
        if (Math.abs(bSub[S_KS]) >= 50 || Math.abs(cSub[S_KS]) >= 50) addSlice(slices[8], bRes.ev, cRes.ev);
        if (info.noqRooks) addSlice(slices[9], bRes.ev, cRes.ev);
        if (info.end1Wing) addSlice(slices[10], bRes.ev, cRes.ev);
        if (info.ocb) addSlice(slices[11], bRes.ev, cRes.ev);

        // 2-ply quiet equal-material jump check (same side to move, equal material, neither ply in check)
        if (!Number.isNaN(prevEvB[side]) && !prevChk[side] && prevMat[side] === info.matSig) {
          const jB = Math.abs(bRes.ev - prevEvB[side]);
          const jC = Math.abs(cRes.ev - prevEvC[side]);
          q2N++;
          q2SumB += jB;
          q2SumC += jC;
          if (jB >= 100) q2B100++;
          if (jC >= 100) q2C100++;
          if (jB >= 150) {
            q2B150++;
            let maxI = 0;
            let maxV = -1;
            for (let s = 0; s < 9; s++) {
              const v = Math.abs(bSub[s] - prevSubB[side][s]);
              if (v > maxV) {
                maxV = v;
                maxI = s;
              }
            }
            q2DrvB[maxI]++;
          }
          if (jC >= 150) {
            q2C150++;
            let maxI = 0;
            let maxV = -1;
            for (let s = 0; s < 9; s++) {
              const v = Math.abs(cSub[s] - prevSubC[side][s]);
              if (v > maxV) {
                maxV = v;
                maxI = s;
              }
            }
            q2DrvC[maxI]++;
          }
        }
        const srStm = parseSearchComment(comment);
        const srW = srStm !== null && Math.abs(srStm) <= 1500 ? (side === 0 ? srStm : -srStm) : Number.NaN;
        if (
          !Number.isNaN(prevEvB[side]) &&
          !prevChk[side] &&
          prevWQ[side] === 1 &&
          prevBQ[side] === 1 &&
          info.wQ === 0 &&
          info.bQ === 0 &&
          prevNonQMat[side] === info.nonQMatSig
        ) {
          const dB = bRes.ev - prevEvB[side];
          const dC = cRes.ev - prevEvC[side];
          const jB = Math.abs(dB);
          const jC = Math.abs(dC);
          qtN++;
          qtSumB += jB;
          qtSumC += jC;
          if (jB >= 150) qtB150++;
          if (jC >= 150) qtC150++;
          const sB = dB >= 0 ? 1 : -1;
          const sC = dC >= 0 ? 1 : -1;
          let maxIB = 0;
          let maxVB = -1;
          let maxIC = 0;
          let maxVC = -1;
          for (let s = 0; s < 9; s++) {
            const dsB = bSub[s] - prevSubB[side][s];
            const dsC = cSub[s] - prevSubC[side][s];
            qtAlB[s] += dsB * sB;
            qtAlC[s] += dsC * sC;
            if (Math.abs(dsB) > maxVB) {
              maxVB = Math.abs(dsB);
              maxIB = s;
            }
            if (Math.abs(dsC) > maxVC) {
              maxVC = Math.abs(dsC);
              maxIC = s;
            }
          }
          if (jB >= 150) qtDrvB[maxIB]++;
          if (jC >= 150) qtDrvC[maxIC]++;
          if (!Number.isNaN(srW) && !Number.isNaN(prevSrW[side])) {
            const jS = Math.abs(srW - prevSrW[side]);
            qtSrN++;
            qtSrSum += jS;
            if (jS >= 150) qtSr150++;
          }
        }
        prevEvB[side] = bRes.ev;
        prevEvC[side] = cRes.ev;
        prevMat[side] = info.matSig;
        prevNonQMat[side] = info.nonQMatSig;
        prevWQ[side] = info.wQ;
        prevBQ[side] = info.bQ;
        prevSrW[side] = srW;
        prevChk[side] = false;
        prevSubB[side].set(bSub);
        prevSubC[side].set(cSub);

        if (!Number.isNaN(srW)) {
          srRows.push({ phase: info.phaseBucket, b: bRes.ev, c: cRes.ev, sr: srW });
        }

        const dSub = new Float64Array(9);
        for (let s = 0; s < 9; s++) dSub[s] = cSub[s] - bSub[s];
        deltas.push({
          absD: Math.abs(cRes.ev - bRes.ev),
          d: cRes.ev - bRes.ev,
          b: bRes.ev,
          c: cRes.ev,
          phase: info.phaseBucket,
          dSub,
        });
      } else {
        const side = core.corePosition().side;
        prevChk[side] = true;
      }

      core.playMove(m);
      base.playMove(m);
      cand.playMove(m);
    }
  }

  const lines: string[] = [];
  const log = (s: string) => lines.push(s);

  log(`# Eval Pre-Race Screen`);
  log("");
  log(`- Base: \`${basePath}\` (\`unitsPerCp = ${bUnits}\`)`);
  log(`- Cand: \`${candPath}\` (\`unitsPerCp = ${cUnits}\`)`);
  log(`- PGN: \`${pgnPath}\` (${games.length} games, ${nPos} non-book non-check positions)`);
  log("");

  // 1. Layer & Subsystem RMS + Cancellation
  const layNames = ["L1_PSQ", "L2_PAWN_SH", "L3_STRUCT", "L4_NONLIN"];
  let sumLayB = 0;
  let sumLayC = 0;
  for (let l = 0; l < 4; l++) {
    sumLayB += layB2[l];
    sumLayC += layC2[l];
  }
  const cancelB = sumLayB > 0 ? (1 - sumTotB2 / sumLayB) * 100 : 0;
  const cancelC = sumLayC > 0 ? (1 - sumTotC2 / sumLayC) * 100 : 0;

  log("## 1. 4-Layer & Subsystem RMS (cp) and Cross-Layer Cancellation");
  log("");
  const totBRms = Math.sqrt(sumTotB2 / nPos).toFixed(1);
  const totCRms = Math.sqrt(sumTotC2 / nPos).toFixed(1);
  log(
    `- Total eval RMS: base \`${totBRms} cp\` -> cand \`${totCRms} cp\`` +
      ` | Cross-layer cancellation (\`1 - sum(ev^2)/sum(L^2)\`): ` +
      `base \`${cancelB.toFixed(1)}%\` -> cand \`${cancelC.toFixed(1)}%\``,
  );
  log("");
  log("| Block | base RMS (cp) | cand RMS (cp) | Δ RMS | mean |Δ| | Δ RMS (cp) |");
  log("|---|---:|---:|---:|---:|---:|");
  for (let l = 0; l < 4; l++) {
    const bR = Math.sqrt(layB2[l] / nPos);
    const cR = Math.sqrt(layC2[l] / nPos);
    const dRms = (cR - bR >= 0 ? "+" : "") + (cR - bR).toFixed(1);
    log(`| **${layNames[l]}** | ${bR.toFixed(1)} | ${cR.toFixed(1)} | ${dRms} | - | - |`);
  }
  for (let s = 0; s < 9; s++) {
    const bR = Math.sqrt(subB2[s] / nPos);
    const cR = Math.sqrt(subC2[s] / nPos);
    const dR = Math.sqrt(subD2[s] / nPos);
    const mD = subAbsD[s] / nPos;
    const dRms = (cR - bR >= 0 ? "+" : "") + (cR - bR).toFixed(1);
    log(
      `| sub:${SUB_NAMES[s]} | ${bR.toFixed(1)} | ${cR.toFixed(1)} | ${dRms} ` +
        `| ${mD.toFixed(1)} | ${dR.toFixed(1)} |`,
    );
  }
  log("");

  // 2. Per-Phase & Target-Slice Conditional Parity
  log("## 2. Per-Phase & Target-Slice Conditional Calibration");
  log("");
  log("| Slice | N | base |ev| | cand |ev| | stdRatio | slope | R² | RMSE | mean |Δ| |");
  log("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
  for (let i = 0; i < sliceNames.length; i++) log(fmtSliceRow(sliceNames[i], slices[i]));
  log("");

  // 3. 2-Ply Quiet Equal-Material Smoothness
  log("## 3. 2-Ply Quiet Equal-Material Smoothness");
  log("");
  const q2Den = Math.max(1, q2N);
  const q2MeanB = (q2SumB / q2Den).toFixed(2);
  const q2MeanC = (q2SumC / q2Den).toFixed(2);
  const q2B100Rate = ((q2B100 / q2Den) * 1000).toFixed(2);
  const q2C100Rate = ((q2C100 / q2Den) * 1000).toFixed(2);
  const q2B150Rate = ((q2B150 / q2Den) * 1000).toFixed(2);
  const q2C150Rate = ((q2C150 / q2Den) * 1000).toFixed(2);
  log(`- Pairs: ${q2N} | mean |Δ2ply|: base \`${q2MeanB} cp\` -> cand \`${q2MeanC} cp\``);
  log(
    `- Cliffs \`>=100 cp / 1k\`: base \`${q2B100Rate}\` -> cand \`${q2C100Rate}\`` +
      ` | \`>=150 cp / 1k\`: base \`${q2B150Rate}\` -> cand \`${q2C150Rate}\``,
  );
  if (q2B150 + q2C150 > 0) {
    const drvLine = (arr: Int32Array, tot: number) =>
      SUB_NAMES.map((nm, i) =>
        arr[i] > 0 ? `${nm}=${arr[i]}(${((arr[i] / Math.max(1, tot)) * 100).toFixed(0)}%)` : "",
      )
        .filter(Boolean)
        .join(", ");
    log(`- \`>=150 cp\` primary drivers — base: ${drvLine(q2DrvB, q2B150) || "none"}`);
    log(`- \`>=150 cp\` primary drivers — cand: ${drvLine(q2DrvC, q2C150) || "none"}`);
  }
  log("");

  log("### 3b. 2-Ply Clean Queen-Trade Jump (QQ -> Q0)");
  log("");
  if (qtN > 0) {
    const qtMeanB = (qtSumB / qtN).toFixed(1);
    const qtMeanC = (qtSumC / qtN).toFixed(1);
    const qtP150B = ((qtB150 / qtN) * 100).toFixed(1);
    const qtP150C = ((qtC150 / qtN) * 100).toFixed(1);
    const srMean = qtSrN > 0 ? (qtSrSum / qtSrN).toFixed(1) : "";
    const srP150 = qtSrN > 0 ? ((qtSr150 / qtSrN) * 100).toFixed(1) : "";
    const srPart = qtSrN > 0 ? ` | search \`|Δsr|\` \`${srMean} cp\` (\`${srP150}%\` >=150, N=${qtSrN})` : "";
    log(
      `- Pairs: ${qtN} | mean \`|Δ2ply|\`: base \`${qtMeanB} cp\` -> cand \`${qtMeanC} cp\`` +
        ` | \`>=150 cp\`: base \`${qtP150B}%\` -> cand \`${qtP150C}%\`${srPart}`,
    );
    const al = (arr: Float64Array, s: number) => (arr[s] / qtN).toFixed(1);
    log(
      `- Aligned \`Δsub\` (cp) — \`psq\`: \`${al(qtAlB, S_PSQ)}\` -> \`${al(qtAlC, S_PSQ)}\`` +
        ` | \`ks\`: \`${al(qtAlB, S_KS)}\` -> \`${al(qtAlC, S_KS)}\`` +
        ` | \`threats\`: \`${al(qtAlB, S_THREATS)}\` -> \`${al(qtAlC, S_THREATS)}\``,
    );
    if (qtB150 + qtC150 > 0) {
      const drvLine = (arr: Int32Array, tot: number) =>
        SUB_NAMES.map((nm, i) =>
          arr[i] > 0 ? `${nm}=${arr[i]}(${((arr[i] / Math.max(1, tot)) * 100).toFixed(0)}%)` : "",
        )
          .filter(Boolean)
          .join(", ");
      log(`- \`>=150 cp\` primary drivers — base: ${drvLine(qtDrvB, qtB150) || "none"}`);
      log(`- \`>=150 cp\` primary drivers — cand: ${drvLine(qtDrvC, qtC150) || "none"}`);
    }
  } else {
    log("- No clean 2-ply QQ -> Q0 transitions found in this PGN sample.");
  }
  log("");

  // 4. Search-Score Tracking with Matched-Variance NULL-shrink Control
  log("## 4. Search-Score Tracking with Matched-Variance NULL-shrink Control");
  log("");
  if (srRows.length > 0) {
    const groups: Array<[string, SrRow[]]> = [
      ["ALL", srRows],
      ["Open>=26", srRows.filter((r) => r.phase === 0)],
      ["Mid19-25", srRows.filter((r) => r.phase === 1)],
      ["Late13-18", srRows.filter((r) => r.phase === 2)],
      ["End<=12", srRows.filter((r) => r.phase >= 3)],
    ];
    log(
      "| Band | N | α(stdC/stdB) | Base RMSE / >=150% " +
        "| NULL-shrink RMSE / >=150% | Cand RMSE / >=150% | Cand vs NULL ΔRMSE |",
    );
    log("|---|---:|---:|---:|---:|---:|---:|");
    for (const [nm, grp] of groups) {
      if (grp.length < 20) continue;
      let mb = 0;
      let mc = 0;
      let sb2 = 0;
      let sc2 = 0;
      for (const r of grp) {
        mb += r.b;
        mc += r.c;
        sb2 += r.b * r.b;
        sc2 += r.c * r.c;
      }
      const n = grp.length;
      const stdB = Math.sqrt(Math.max(0, sb2 / n - (mb / n) ** 2));
      const stdC = Math.sqrt(Math.max(0, sc2 / n - (mc / n) ** 2));
      const alpha = stdB > 1e-6 ? stdC / stdB : 1;
      const stB = evalSrStats(grp, (r) => r.b);
      const stN = evalSrStats(grp, (r) => r.b * alpha);
      const stC = evalSrStats(grp, (r) => r.c);
      const dNull = stC.rmse - stN.rmse;
      log(
        `| ${nm.padEnd(9)} | ${String(n).padStart(5)} | ${alpha.toFixed(3).padStart(5)} ` +
          `| ${stB.rmse.toFixed(1)} / ${stB.p150.toFixed(2)}% ` +
          `| ${stN.rmse.toFixed(1)} / ${stN.p150.toFixed(2)}% ` +
          `| ${stC.rmse.toFixed(1)} / ${stC.p150.toFixed(2)}% ` +
          `| ${(dNull >= 0 ? "+" : "") + dNull.toFixed(2)} cp |`,
      );
    }
  } else {
    log("- No search-score comments found in PGN.");
  }
  log("");

  // 5. Top-1% Largest |cand - base| Decomposition
  deltas.sort((a, b) => b.absD - a.absD);
  const topK = Math.max(10, Math.floor(deltas.length * 0.01));
  const top = deltas.slice(0, topK);
  const topAbs = new Float64Array(9);
  const topSigned = new Float64Array(9);
  const topPhase = new Int32Array(6);
  for (const row of top) {
    topPhase[row.phase]++;
    const sgn = row.d >= 0 ? 1 : -1;
    for (let s = 0; s < 9; s++) {
      topAbs[s] += Math.abs(row.dSub[s]);
      topSigned[s] += row.dSub[s] * sgn;
    }
  }
  const minAbsD = top[top.length - 1]?.absD.toFixed(1) ?? "0";
  log(`## 5. Top-1% Largest |cand - base| Decomposition (N=${top.length}, min |Δ|=${minAbsD} cp)`);
  log("");
  log(
    `- Phase split: Open=${topPhase[0]}, Mid=${topPhase[1]}, Late=${topPhase[2]}, ` +
      `EndQQ=${topPhase[3]}, EndQ1=${topPhase[4]}, EndQ0=${topPhase[5]}`,
  );
  log("");
  log("| Subsystem | mean |Δsub| (cp) | aligned Δsub (cp) |");
  log("|---|---:|---:|");
  for (let s = 0; s < 9; s++) {
    log(`| ${SUB_NAMES[s]} | ${(topAbs[s] / top.length).toFixed(1)} | ${(topSigned[s] / top.length).toFixed(1)} |`);
  }

  // 6. Fast In-Tree Search-Sanity Check (NMP_cut/try, QS_share, RFP%, TT_hit%, avgD)
  if (treeNodes > 0) {
    const bandNames = ["Open>=26", "Mid19-25", "Late13-18", "EndQQ+Q1", "EndQ0"];
    const bBands = bandNames.map(mkTreeBand);
    const cBands = bandNames.map(mkTreeBand);
    base.setHash(treeHash);
    cand.setHash(treeHash);
    base.stats.logMask(0, 0);
    cand.stats.logMask(0, 0);
    const nTreeGames = Math.min(games.length, treeGames);
    for (let gi = 0; gi < nTreeGames; gi++) {
      const g = games[gi];
      core.setPosition(g.fen, []);
      base.newGame();
      cand.newGame();
      base.setPosition(g.fen, []);
      cand.setPosition(g.fen, []);
      let sampled = 0;
      for (let ply = 0; ply < g.moves.length; ply++) {
        const mvStr = g.moves[ply];
        const comment = g.comments[ply] ?? "";
        const legal = core.legalMoves();
        const m = legal.find((x) => moveToUci(x) === mvStr);
        if (m === undefined) break;
        const isBook = comment.includes("book");
        if (!isBook && ply >= 8 && !core.inCheck() && sampled % treeStep === 0) {
          const { info } = inspectBoard(core);
          const bIdx = info.phaseBucket <= 2 ? info.phaseBucket : info.phaseBucket <= 4 ? 3 : 4;
          recordTreeSearch(base, bBands[bIdx], treeNodes);
          recordTreeSearch(cand, cBands[bIdx], treeNodes);
        }
        if (!isBook && ply >= 8) sampled++;
        core.playMove(m);
        base.playMove(m);
        cand.playMove(m);
      }
    }
    const bAll = mkTreeBand();
    const cAll = mkTreeBand();
    for (let i = 0; i < bandNames.length; i++) {
      addTreeBand(bAll, bBands[i]);
      addTreeBand(cAll, cBands[i]);
    }
    log("");
    log(
      `## 6. In-Tree Search-Sanity Check (${bAll.n} pos @ ${treeNodes} nodes, ` +
        `warm ${treeHash} MB hash, ${nTreeGames}g step=${treeStep})`,
    );
    log("");
    log("| Band | N | avgD (Δ) | QS_share (Δ) | TT_hit% (Δ) | RFP% (Δ) | NMP_cut/try (Δ) | Fut% (Δ) | LmrRes% (Δ) |");
    log("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
    const treeFlags: string[] = [];
    const rows6: Array<[string, TreeBandAcc, TreeBandAcc]> = [
      ["ALL", bAll, cAll],
      ...bandNames.map((nm, i) => [nm, bBands[i], cBands[i]] as [string, TreeBandAcc, TreeBandAcc]),
    ];
    for (const [nm, ba, ca] of rows6) {
      if (ba.n === 0) continue;
      const bD = ba.depthSum / ba.n;
      const cD = ca.depthSum / ca.n;
      const bQs = pct(ba.qsProbes, ba.nodes);
      const cQs = pct(ca.qsProbes, ca.nodes);
      const bTt = pct(ba.ttHits, ba.ttProbes);
      const cTt = pct(ca.ttHits, ca.ttProbes);
      const bRfp = pct(ba.rfpCut, ba.rfpTry);
      const cRfp = pct(ca.rfpCut, ca.rfpTry);
      const bNmp = pct(ba.nmpCut, ba.nmpTry);
      const cNmp = pct(ca.nmpCut, ca.nmpTry);
      const bFut = pct(ba.futCut, ba.futTry);
      const cFut = pct(ca.futCut, ca.futTry);
      const bLmr = pct(ba.lmrRes, ba.lmrTry);
      const cLmr = pct(ca.lmrRes, ca.lmrTry);
      if ((nm === "Open>=26" || nm === "Mid19-25") && ba.n >= 15) {
        if (cNmp - bNmp <= -1.5) {
          treeFlags.push(
            `[NMP-TAX] ${nm}: NMP_cut/try ${bNmp.toFixed(2)}% -> ${cNmp.toFixed(2)}% (${signed(cNmp - bNmp)}%)`,
          );
        }
        if (cQs - bQs <= -0.75) {
          treeFlags.push(
            `[QS-SHRINK] ${nm}: QS_share ${bQs.toFixed(2)}% -> ${cQs.toFixed(2)}% (${signed(cQs - bQs)}%)`,
          );
        }
        if (cRfp - bRfp >= 0.8) {
          treeFlags.push(
            `[RFP-INFLATE] ${nm}: RFP% ${bRfp.toFixed(2)}% -> ${cRfp.toFixed(2)}% (${signed(cRfp - bRfp)}%)`,
          );
        }
        if (cD - bD <= -0.08) {
          treeFlags.push(`[DEPTH-LOSS] ${nm}: avgD ${bD.toFixed(2)} -> ${cD.toFixed(2)} (${signed(cD - bD)})`);
        }
      }
      log(
        `| ${nm.padEnd(9)} | ${String(ba.n).padStart(3)} ` +
          `| ${cD.toFixed(2)} (${signed(cD - bD)}) ` +
          `| ${cQs.toFixed(2)}% (${signed(cQs - bQs)}%) ` +
          `| ${cTt.toFixed(2)}% (${signed(cTt - bTt)}%) ` +
          `| ${cRfp.toFixed(2)}% (${signed(cRfp - bRfp)}%) ` +
          `| ${cNmp.toFixed(2)}% (${signed(cNmp - bNmp)}%) ` +
          `| ${cFut.toFixed(2)}% (${signed(cFut - bFut)}%) ` +
          `| ${cLmr.toFixed(2)}% (${signed(cLmr - bLmr)}%) |`,
      );
    }
    log("");
    log(`- In-tree sanity flags (${treeFlags.length}): ${treeFlags.length === 0 ? "none" : treeFlags.join("; ")}`);
  }

  const out = `${lines.join("\n")}\n`;
  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, out);
    console.log(`wrote ${outPath}`);
  } else {
    console.log(out);
  }
}

await main();
