/**
 * UCI analysis gate: checks `MultiPV`, `go ... searchmoves`, bare `eval`, `eval detail [quiet]`, and
 * `eval json [quiet]` over both the WASI build (`core/uci.ts`) and the TypeScript UCI host (`host/uci/main.ts`),
 * confirming exact parity between both front ends.
 *
 *   bun test/uci-analysis.ts
 */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

class UciClient {
  private proc: ReturnType<typeof spawn>;
  private queue: string[] = [];
  private waiter: ((line: string | null) => void) | null = null;
  private closed = false;

  constructor(args: string[]) {
    this.proc = spawn("bun", args, { cwd: root, stdio: ["pipe", "pipe", "pipe"] });
    const rl = createInterface({ input: this.proc.stdout! });
    rl.on("line", (line) => {
      if (this.waiter) {
        const w = this.waiter;
        this.waiter = null;
        w(line);
      } else {
        this.queue.push(line);
      }
    });
    rl.on("close", () => {
      this.closed = true;
      if (this.waiter) {
        const w = this.waiter;
        this.waiter = null;
        w(null);
      }
    });
  }

  send(cmd: string): void {
    this.proc.stdin!.write(`${cmd}\n`);
  }

  nextLine(): Promise<string | null> {
    if (this.queue.length > 0) return Promise.resolve(this.queue.shift()!);
    if (this.closed) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.waiter = resolve;
    });
  }

  async readUntil(pred: (line: string) => boolean): Promise<string[]> {
    const out: string[] = [];
    while (true) {
      const line = await this.nextLine();
      if (line === null) throw new Error(`unexpected EOF after:\n${out.join("\n")}`);
      out.push(line);
      if (pred(line)) return out;
    }
  }

  async close(): Promise<void> {
    this.send("quit");
    this.proc.stdin!.end();
    await new Promise<void>((resolve) => this.proc.once("exit", () => resolve()));
  }
}

const wasiArgs = ["vendor/uci-over-wasi/main.ts", "build/wasi/ratchet.wasm"];
const hostArgs = ["host/uci/main.ts", "--build", "ratchet"];

async function runAnalysisSuite(label: string, args: string[]): Promise<string> {
  const c = new UciClient(args);
  try {
    c.send("uci");
    const uciLines = await c.readUntil((l) => l === "uciok");
    assert(
      uciLines.includes("option name MultiPV type spin default 1 min 1 max 256"),
      `${label}: missing MultiPV option`,
    );
    assert(uciLines.includes("option name SoftNodes type check default false"), `${label}: missing SoftNodes option`);

    c.send("setoption name MultiPV value 3");
    c.send("position startpos");
    c.send("go depth 6");
    const mpvOut = await c.readUntil((l) => l.startsWith("bestmove "));
    const d6 = mpvOut.filter((l) => l.startsWith("info depth 6 "));
    assert(d6.length === 3, `${label}: expected 3 depth-6 lines, got ${d6.length}`);
    const pvMoves = new Set<string>();
    let prevScore = Infinity;
    for (let k = 0; k < 3; k++) {
      const m = /multipv (\d+) score cp (-?\d+) .* pv (\S+)/.exec(d6[k]);
      assert(m !== null && Number(m[1]) === k + 1, `${label}: bad multipv ${k + 1} line: ${d6[k]}`);
      const sc = Number(m![2]);
      assert(sc <= prevScore, `${label}: multipv scores not descending (${sc} > ${prevScore})`);
      prevScore = sc;
      pvMoves.add(m![3]);
      if (k === 0) assert(mpvOut[mpvOut.length - 1] === `bestmove ${m![3]}`, `${label}: bestmove mismatch`);
    }
    assert(pvMoves.size === 3, `${label}: expected 3 distinct MultiPV moves, got ${pvMoves.size}`);

    c.send("go depth 6 searchmoves a2a3 h2h3");
    const smOut = await c.readUntil((l) => l.startsWith("bestmove "));
    const sm6 = smOut.filter((l) => l.startsWith("info depth 6 "));
    assert(sm6.length === 2, `${label}: expected 2 searchmoves lines, got ${sm6.length}`);
    for (const l of sm6) {
      const m = / pv (\S+)/.exec(l);
      assert(m !== null && (m[1] === "a2a3" || m[1] === "h2h3"), `${label}: unexpected move in searchmoves: ${l}`);
    }
    const smBest = smOut[smOut.length - 1];
    assert(smBest === "bestmove a2a3" || smBest === "bestmove h2h3", `${label}: searchmoves bestmove ${smBest}`);

    c.send("go depth 5 searchmoves a1h8");
    const badSmOut = await c.readUntil((l) => l.startsWith("bestmove "));
    assert(
      badSmOut[badSmOut.length - 1] === "bestmove 0000",
      `${label}: illegal searchmoves gave ${badSmOut.join(" | ")}`,
    );

    c.send("setoption name MultiPV value 1");
    c.send("go depth 5");
    const clearedOut = await c.readUntil((l) => l.startsWith("bestmove "));
    assert(clearedOut[clearedOut.length - 1] !== "bestmove 0000", `${label}: searchmoves did not clear`);

    // SoftNodes: `go nodes` completes the current iteration past the limit, matching across WASI and host
    c.send("ucinewgame");
    c.send("setoption name SoftNodes value true");
    c.send("position startpos");
    c.send("go nodes 1000");
    const softOut = await c.readUntil((l) => l.startsWith("bestmove "));
    const softInfos = softOut.filter((l) => l.startsWith("info depth "));
    assert(softInfos.length >= 2, `${label}: SoftNodes emitted too few info lines`);
    const lastSoft = /info depth (\d+) multipv 1 score cp (-?\d+) nodes (\d+) .* pv (\S+)/.exec(
      softInfos[softInfos.length - 1],
    );
    const prevSoft = /info depth (\d+) multipv 1 score cp (-?\d+) nodes (\d+) /.exec(softInfos[softInfos.length - 2]);
    assert(lastSoft !== null && prevSoft !== null, `${label}: malformed SoftNodes info line`);
    const softNodesUsed = Number(lastSoft![3]);
    assert(
      Number(lastSoft![1]) === Number(prevSoft![1]) + 1 &&
        Number(prevSoft![3]) < 1000 &&
        softNodesUsed >= 1000 &&
        softNodesUsed < 100000,
      `${label}: SoftNodes did not stop cleanly after the iteration crossing 1000: ${softInfos.slice(-2).join(" | ")}`,
    );
    c.send("setoption name SoftNodes value false");

    // Capture all eval variants using each command's terminal sentinel line
    const evalParts: string[] = [`soft ${lastSoft![1]} ${lastSoft![2]} ${lastSoft![3]} ${softOut[softOut.length - 1]}`];
    c.send("position startpos moves e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6");
    c.send("eval");
    evalParts.push(...(await c.readUntil((l) => l.startsWith("eval cp "))));
    c.send("eval detail");
    evalParts.push(...(await c.readUntil((l) => l.startsWith("eval cp "))));
    c.send("eval json");
    evalParts.push(...(await c.readUntil((l) => l.startsWith('{"schema":1'))));
    c.send("position fen r1bqk2r/pppp1ppp/2n2n2/2b1N3/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4");
    c.send("eval detail quiet");
    evalParts.push(...(await c.readUntil((l) => l.startsWith("eval cp "))));
    c.send("eval json quiet");
    evalParts.push(...(await c.readUntil((l) => l.startsWith('{"schema":1'))));
    return evalParts.join("\n");
  } finally {
    await c.close();
  }
}

const wasiEval = await runAnalysisSuite("wasi", wasiArgs);
const hostEval = await runAnalysisSuite("host", hostArgs);
assert(wasiEval === hostEval, "WASI and host UCI outputs differ");
assert(
  /^soft \d+ -?\d+ \d+ bestmove \S+\neval cp -?\d+\n/.test(wasiEval),
  `uci output changed: ${wasiEval.slice(0, 60)}`,
);

const jsonLines = wasiEval.split("\n").filter((l) => l.startsWith('{"schema":1'));
assert(jsonLines.length === 2, `expected 2 eval json lines, got ${jsonLines.length}`);
for (const l of jsonLines) JSON.parse(l);

console.log("ok   uci-analysis: MultiPV, searchmoves, SoftNodes, bare eval, and WASI/host parity passed");
