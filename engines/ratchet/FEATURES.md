# Features of the Ratchet engine, and their dated implementations

A feature is a technique, named by its Chess Programming Wiki page, or by a page and section as `Page#Section`. An
implementation is one engine's version of it. A comment in `engines/ratchet/` names the features its code implements,
as `Feature: Delta_Pruning.` or `Features: A, B.`, and cites the implementation it follows.

Each section below is one feature. Its "Used in" line is written by `bun tools/citations.ts --write` from those
names. Its list traces RatchetHCE's own code back to its roots, rather than repeating a full history; the companion
`chess-engine-history` repository holds the complete chronology. Each section holds:

- the oldest read primary origin (oldest read source code, including disassemblies and disputed clones, plus oldest
  open source if that origin is a disassembly or disputed clone, and oldest read primary text if it predates code);
- the implementations the engine follows, dated by their cited revision;
- the steps between that matter: a structural change the engine relies on, a credit from one program to another, a
  rename, or the implementation that gave the feature its name.

An optional `Own form:` paragraph at the end of a section summarizes a substantive RatchetHCE departure from cited
precedents. Minor guards and parameter retunes stay in source comments.

Each bullet is a fact about its own date. A line cites engine, revision and symbol, which `SOURCES.md` resolves, or a
publication in italics. A source that states no license or reserves its rights is cited by file and symbol only. A
disassembly or translated binary is marked `(disassembly)`. An implementation read from a disputed clone is cited as
the program it is assumed to copy. A git revision is dated by its commit date; an archive, by the stamp of the routine
or file it cites where the source has one, so one release can hold several dates. ⚠ marks an inferred date.

## Aspiration_Windows
<!-- used-in -->
Used in: `params.ts` ASP_DEPTH; `search.ts` think.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` MSSW, MSI1, MSRRS: centers the root window at the prior search score plus or minus one
  pawn; on fail high or fail low, re-searches with the full window.
- 1990-09-23, Cray Blitz 49h `fail.f` FAILHI, FAILLO: a root bound that fails moves by a pawn, then by a queen, then
  to infinity, for the same move.
- 2020-01-18, Stockfish 11 Thread::search: from depth 4, a window of 21 + |score| / 256 around the root move's last
  score; a fail low moves beta to the window's middle, a failed bound reopens from the returned score, the window grows
  by a quarter plus 5, and each fail high in a row searches the root a ply shallower.
- 2020-10-09, Ethereal 12.75 aspirationWindow: from depth 5, a window of 10 either side of the last score; a fail low
  moves beta to the window's middle and lowers alpha from its old bound, a fail high raises beta and searches a ply
  shallower, and the window grows by half after each fail.

## Attack_Spans
<!-- used-in -->
Used in: `pawns.ts` kingPawnMiss.
<!-- /used-in -->
- 2025-04-24, Stash 37 compute_attack_span: the union of the squares on the neighboring files ahead of each own pawn,
  which that pawn could attack as it advances; evaluate_backward calls a pawn backward when its stop square lies
  outside that set.

## Attack_and_Defend_Maps
<!-- used-in -->
Used in: `pieces.ts` record.
<!-- /used-in -->
- 1962-06, Kotok-McCarthy 1962 IBEAR, PUTCH: stores the piece bearing on each square from each of 16 directions,
  updated incrementally on every move and revert.
- 2008-09-01, Stockfish bb751d6c evaluate attackedBy: in the import of Glaurung's version 2.1, a bitboard per side and
  piece type of the squares it attacks, filled as each piece is scored, and their union.
- 2020-10-09, Ethereal 12.75 evaluateKnights attackedBy, attackedBy2: the same maps by piece type and in all, and the
  squares a side attacks twice, filled as each piece is scored. In evaluateBishops and evaluateRooks a bishop sees
  through its own bishops and queens and a rook through its own rooks and queens; evaluateQueens sees through
  nothing.

## Backward_Pawn
<!-- used-in -->
Used in: `params.ts` PAWN_BACKWARD_MG, PAWN_BACKWARD_OPEN_MG; `pawns.ts` sideValue.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists backward pawns as
  a term of his evaluation function f(P).
- 1962-06, Kotok-McCarthy 1962 PROTEC: penalizes a file's frontmost own pawn on files b to g when no own adjacent pawn
  stands at or behind it.
- 2020-10-09, Ethereal 12.75 evaluatePawns PawnBackwards: a pawn no own pawn can defend whose stop square an enemy pawn
  attacks; one value on a file an enemy pawn closes, one on an open file.
- 2025-04-24, Stash 37 evaluate_backward: the same stop-square test, scored on an open file only.

## Bad_Bishop
<!-- used-in -->
Used in: `params.ts` BISHOP_PAWNS_MG, BISHOP_RAMMED_MG, BISHOP_BAD_PAWNS_MG; `pieces.ts` bishops.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists pawns on the
  squares a bishop does not use among the pawn-formation terms.
- 1973, Mac Hack C561 `c.561` STVLS: for each bishop square color, counts own unblocked and blocked pawns on squares of
  that color and penalizes an excess.
- 2019-02-06, Laser 1.7 BISHOP_PAWN_COLOR_PENALTY, BISHOP_RAMMED_PAWN_COLOR_PENALTY: per bishop, a cost for each own
  pawn on its color, and another for each own pawn there that an enemy pawn blocks.
- 2024-09-24, Weiss 11a0f72 BishopBadP: the count of own pawns on the bishop's color, times the own blocked pawns on
  files c to f.

## Best_Move_Node_Share
<!-- used-in -->
Used in: `params.ts` TM_NODE_BASE; `time.ts` header.
<!-- /used-in -->
- 2005-08-07, Glaurung Mainz root.c root_search: from iteration 5, an easy move whose subtree took over 85% of the
  nodes stops the search past a sixteenth of max_time, over 99% past a thirty-second of it.
- 2021-07-12, Koivisto 51747be9 spentEffort: each root move's nodes are counted by from- and to-square, and the best
  move's percentage of the nodes sets how much of the time the search may still use.
- 2024-02-14, Stockfish bf2c7306 Search::Worker::iterative_deepening: the search stops early when nearly all its nodes
  went to one move; the message credits the idea to Koivisto.
- 2024-12-18, Weiss 1401211 IterativeDeepening: the search stops past soft × (0.5 + 2.5 × (1 − share)), unless the last
  iteration changed the best move.

## Bishop_Long_Diagonal
<!-- used-in -->
Used in: `params.ts` BISHOP_LONG_MG; `pieces.ts` bishops.
<!-- /used-in -->
- 2020-10-09, Ethereal 12.75 evaluateBishops BishopLongDiagonal: a bishop on a long diagonal, off the four center
  squares, that sees two center squares through pawns alone (introduced in Ethereal df2d953, 2020-01-29, crediting
  Stockfish).

## Bishop_Pair
<!-- used-in -->
Used in: `params.ts` BISHOP_PAIR_MG; `pieces.ts` bishops.
<!-- /used-in -->
- 1985, Psion Chess 2.13 `engine/tables.c` (disassembly): raises each bishop's value slightly when a side has both
  bishops.
- 1986-04-02 ⚠, Awit 1986 `awit.alw` HUB: outside the endgame, while either side has both bishops, every bishop is
  valued slightly above a knight. The date is the listing's latest internal date.
- 1999-03, Kaufman, *The Evaluation of Material Imbalances*, Chess Life: values the bishop pair at half a pawn on
  average.
- 2005-06-17, Fruit 2.1 material.cpp material_comp_info: BishopPairOpening and BishopPairEndgame, 50 each, in the
  material table.
- 2020-10-09, Ethereal 12.75 evaluateBishops BishopPair: one (middlegame, endgame) value for a side with two or more
  bishops.

## Bishop_X-Ray_Pawns
<!-- used-in -->
Used in: `params.ts` BISHOP_XRAY_PAWNS_MG; `pieces.ts` bishops.
<!-- /used-in -->
- 1979-10 ⚠, Blitz 6.9 `scoreb.f` SCOREB: counts pawns of both colors along the bishop's two diagonals, rewarding few
  pawns and penalizing excess.
- 2020-05-06, Stockfish a91cb9fc Evaluation::pieces BishopXRayPawns: a cost per enemy pawn on the bishop's diagonals as
  they run on an empty board.

## Bishops_of_Opposite_Colors
<!-- used-in -->
Used in: `eval.ts` endgameScale, kbppkbDraw.
<!-- /used-in -->
- 1995-12-05, Crafty 8.22 `evaluate.c` bishops_opposite_color: halves the score when each side has a single bishop on
  opposite colors and no other piece.
- 2005-06-17, Fruit 2.1 eval.cpp eval DrawBishopFlag: with bishops alone on opposite colors, each side's draw
  multiplier drops to 8 of 16.
- 2025-04-24, Stash 37 eval_scale_endgame eval_is_ocb_endgame: the endgame half's factor of 256 is 33 plus 21 per
  passed pawn of the strong side with the bishops alone, and 71 plus 9 per man of the strong side with other pieces.

## Blocked_Pawns
<!-- used-in -->
Used in: `params.ts` PAWN_BLOCKED_5_MG; `pawns.ts` sideValue.
<!-- /used-in -->
- 1962-06, Kotok-McCarthy 1962 IDVLOP: in the opening, penalizes an unmoved d- or e-pawn when a piece blocks either of
  the two squares directly ahead.
- 1996-05-16, Crafty 10.18 `evaluate.c` EvaluatePawns pawn_rams: counts pawns blocked by an enemy pawn and charges the
  side to move at the root by table, more on ranks 2 to 5.
- 2020-07-06, Stockfish 7225d254 evaluate BlockedPawn: a pawn with an enemy pawn directly in front, on relative rank 5
  or 6, one value per rank.

## Candidate_Passed_Pawn
<!-- used-in -->
Used in: `params.ts` PAWN_CANDIDATE_MG; `pawns.ts` header, sideValue.
<!-- /used-in -->
- 1996-10-12, Crafty 10.18 `evaluate.c` PAWN_HIDDEN_PASSED: scores a pawn on the fourth rank or beyond blocked by one
  enemy pawn when an own pawn beside and behind it can free it.
- 2005-06-17, Fruit 2.1 pawn_comp_info: a pawn with no pawn of either color ahead on its file, not passed, whose own
  pawns at or behind it on neighboring files match the enemy pawns ahead there, and whose pawn defenders match its
  attackers; a bonus by rank.
- 2020-10-09, Ethereal 12.75 evaluatePawns PawnCandidatePasser: a pawn whose stoppers all attack it or its stop square,
  with at least as many own pawns guarding the stop square as enemy pawns attacking it; a table by rank and defender
  parity.
- 2025-04-24, Stash 37 evaluate_passed: a pawn with no enemy pawn ahead on its file whose path has no square that enemy
  pawns attack more often than own pawns, counting up to two attacks; Stash pays it the passed bonus.

## Capture_History
<!-- used-in -->
Used in: `history.ts` header, captureThreatsAt; `movepick.ts` captureIndex; `params.ts` CAPTURE_THREATS; `search.ts` updateHistories.
<!-- /used-in -->
- 2017-11-03, Stockfish 4bc11984 MovePicker::score: a history by moved piece, to-square and captured type, added to the
  victim's value to order captures; a capture that cuts gains, the captures tried before it lose.
- 2022-05-25, Ethereal b0e3d52 underlying_capture_history: the table is also indexed by whether the opponent attacks
  the capture's from-square and its to-square.
- 2025-03-30, Weiss 95b0951 UpdateHistory: each capture tried before the best move takes the malus, whatever the best
  move's kind, and a capture that cuts takes the bonus.
- 2026-10-25, Clockwork 641d9f5 score_move: a capture's order is the victim's MVV value plus its capture history.

## Check_Extensions
<!-- used-in -->
Used in: `params.ts` CHECK_EXT.
<!-- /used-in -->
- 1974-02, CHEKMO-II 1974 `chekmo.pa` LEVAL, LKFUR: at the depth limit, tests whether the side to move is in check and
  continues searching instead of returning a static score.
- 1983, Kaindl, *Searching to Variable Depth in Computer Chess*, IJCAI-83: notes that programs no longer count a reply
  to check as a ply of depth.
- 1996-09-24, Crafty 10.18 `search.c` Search: searches a move that gives check a ply deeper while the line stays within
  a ply bound past the iteration depth.
- 2026-10-26, Stash f91e750 search: a move that gives check is searched a ply deeper, unless it is the TT move under a
  singular test, within the limits on the line's extensions.

## Connected_Pawns
<!-- used-in -->
Used in: `params.ts` PAWN_PHALANX_MG, PAWN_DEFENDER_MG; `pawns.ts` sideValue.
<!-- /used-in -->
- 1978-12, Chess 0.5 `Chess05.pas` EVPAWN, FPFLNX, FPCONN: a bonus per pair of own pawns side by side and per own pawn
  defended by a pawn.
- 1994-03-08, Arasan 1.0 SCORING.CPP PAWN_DUO: a bonus for own pawns side by side past the third rank; its comment
  credits the term to Kmoch.
- 2025-04-24, Stash 37 evaluate_connected PhalanxBonus, DefenderBonus: a bonus by rank once per pair of own pawns side
  by side, and one by the defender's rank for each pawn that defends an own pawn.

## Continuation_History
<!-- used-in -->
Used in: `history.ts` header; `movepick.ts` quietScore; `params.ts` CONT6, HIST_PRIOR_MALUS, HIST_PRIOR_BONUS_DEPTH; `search.ts` rewardQuiet, rewardPrior, search.
<!-- /used-in -->
- 2015-03-10, Nemorino 4cef4445 `Nelson/position.cpp` dblHistory: scores a quiet move by how it performed after the
  opponent's last move, keyed by piece and target square of both.
- 2015-03-12, Stockfish 13c11f40 CounterMovesHistoryStats: counter-move history, a piece and to-square table for each
  piece and square of the last move, summed with the main history to order quiets.
- 2015-10-12, Stockfish 8fd34d77 search: a node where no move raised alpha gives the bonus to the counter-move history
  entry of the parent's quiet move.
- 2017-08-06, Stockfish b40e45c1 MovePicker: renames the table ContinuationHistory; quiets are ordered by the butterfly
  entry plus the entries for the moves 1, 2 and 4 plies back.
- 2020-01-18, Stockfish 11 update_continuation_histories, update_all_stats: updates the 1-, 2-, 4- and 6-ply entries,
  and applies an extra malus to a refuted quiet first move of the parent.
- 2025-10-01, Clockwork 3dd022c History::get_conthist, update_quiet_stats: a 6-ply table orders quiets and takes their
  updates.
- 2025-11-29, Stash 93a6d5f update_piece_hist_entry, update_continuation_histories: each continuation entry decays
  against the move's combined continuation entries, not against itself.
- 2026-10-25, Clockwork 641d9f5 Worker::search: after a reduced search is searched again, a quiet's continuation entries
  take the bonus if it failed high and the malus if it failed low.

## Delta_Pruning
<!-- used-in -->
Used in: `params.ts` QS_DELTA; `search.ts` qsearch.
<!-- /used-in -->
- 1977, Chess 4.6 `EVMINI` MIN65: in the capture search, skips a non-promotion, non-en-passant capture when material
  after it plus the side's best positional bound cannot raise its bound.
- 1996-09-20, Crafty 10.18 `quiesce.c` Quiesce: skips a capture when material after it stays too far below alpha; the
  feature's name comes from this code's variable `delta` (Hyatt, *Computer Chess Club*, 2004-08-12).
- 2023-09-11, Stash 007850d qsearch: when stand pat plus the margin is already below alpha, skips a capture that does
  not win material by SEE as well.
- 2026-10-26, Stash f91e750 qsearch: a capture that gives no check is skipped when stand pat, its victim's value and a
  margin cannot reach alpha, and the skip raises the node's score to that estimate.

## Depth#Fractional_Plies
<!-- used-in -->
Used in: `params.ts` TT_DEPTH_SHIFT, BUDGET_SELECTIVE, BUDGET_PRUNE_FLOOR; `search.ts` budgetStep256, search.
<!-- /used-in -->
- 1977-05-14, Tech II 614 `chess2.614` WPUSH: depth counts half plies; an ordinary move costs two, a promotion one, and
  a move out of check none.
- 1998-03-01, Phalanx XII genmoves.c m->dch, search.c Depth: a ply holds 100 parts, each move stores its own decrement,
  and the transposition table stores fractional depth.
- 2002, Tsuruoka, Yokoyama & Chikayama, *Game-Tree Search Algorithm based on Realization Probability*, ICCA Journal
  25(3): each move spends a negative log-probability step against a remaining realization budget; the paper is closed.

Own form: single shared 1/256-ply compute budget with log-rank quiet and noisy step curves, continuous budget-widened
score-deficit cost, and a negative prune floor widened near the root, at extended tips, and below 3 plies (`search.ts`
budgetStep256, budgetScoreCost, budgetPruneFloor).

## Depth_Reduction_R
<!-- used-in -->
Used in: `params.ts` NMP_DEPTH; `search.ts` search.
<!-- /used-in -->
- 1991-02-11, Cray Blitz 49h `phase.f` PHASE0: searches a recursive null move one ply shallower by default unless the
  operator configures more.
- 1999-09, Heinz, *Adaptive Null-Move Pruning*, ICCA Journal 22(3): uses R = 3 at greater depths and R = 2 below.
- 2009-05-20, assumed Rybka 3, from the disputed IPPOLIT 2009 clone, `IPPOLIT.c`: increases R with how far the eval
  stands above beta, up to a cap.
- 2014-01-26, Stockfish 074c7a3c search: R scales with both depth and the eval's margin over beta.
- 2020-10-09, Ethereal 12.75 search: R = 4 + depth / 6 + min(3, (eval − beta) / 200).
- 2025-03-30, Weiss 95b0951 AlphaBeta: R = 4 + depth / 4 + min(3, (eval − beta) / 227).
- 2026-10-25, Clockwork 641d9f5 Worker::search: granular fixed-point R with a per-ply multiplier and an improving term.

## Doubled_Pawn
<!-- used-in -->
Used in: `params.ts` PAWN_DOUBLED_MG, PAWN_DOUBLED2_MG; `pawns.ts` sideValue.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): doubled pawns, D, are
  one term of his evaluation f(P).
- 1962-06, Kotok-McCarthy 1962 IDBLD: penalizes any file holding more than one own pawn, by file and frontmost rank.
- 2021-08-04, Weiss 2.0 EvalPawns PawnDoubled: one penalty per own pawn that stands directly in front of another and so
  blocks it.
- 2022-09-08, Weiss 4024a5e PawnDoubled2: a second penalty for own pawns two ranks apart on a file, one square between
  them.

## Draw_Evaluation
<!-- used-in -->
Used in: `eval.ts` header, pawnlessMat, cannotWin, endgameScale, minorPawnDraw, rookPawnDraw, kpskDraw, kqkrpFortress, krpkbScale, kbppkbDraw, krppkrpScale, krppkrDoubled, knnkpScore, evalWith, evalBody; `explain-trace.ts` header; `explain.ts` header; `params.ts` (file), SCALE_MINOR_PAWN, SCALE_ROOK_SPAN.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` STVLS1: returns a draw score when the winning side lacks pawns, majors, the bishop pair,
  and sufficient minor material to mate.
- 2005-06-17, Fruit 2.1 material.cpp material_comp_info; eval.cpp eval: a multiplier per side in sixteenths, applied
  while that side is ahead: 0 for a pawnless side with a minor or less, and smaller cuts for drawish material and
  recognized endings.
- 2020-06-28, Stockfish 16836f39 Evaluation::winnable: with a rook each, one-wing pawns, at most a one-pawn lead, and
  the defending king beside its pawns, scales to 36 of 64 (Stockfish 67818ee9, 2020-07-02, drops the no-passer guard).
- 2020-06-28, Stockfish c7194bd9 Evaluation::winnable: with one queen on the board, scales to 37 of 64 (Stockfish
  69d3be42, 2020-06-29, adds 3 per minor of the side without the queen).
- 2021-08-15, Weiss b65b91e ScaleFactor: the strong side's pawn scale loses 20 when all its pawns stand on one wing.
- 2022-04-18, Stockfish 15 Endgame<KNNKP>, Endgame<KPsK>, Endgame<KRPPKRP>: specialized endgame scores and scales for
  two knights against a pawn, blocked rook pawns against a bare king, and rook-and-two-pawns against rook-and-pawn
  without passers.
- 2025-04-24, Stash 37 eval_scale_endgame, eval_knnkp: the endgame half times a factor of 256 (without strong pawns and
  at most a bishop ahead, a draw or small factor by material gap; otherwise 177 plus 13 per strong pawn), plus a
  specialized KNNvKP score by weak king edge distance and weak pawn rank.
- 2025-12-20, Lynx 1d3047b5 StaticEvaluation: a minor against a minor with one pawn on the board is halved.

## Draw_Score_Randomization
<!-- used-in -->
Used in: `params.ts` DRAW_JITTER; `search.ts` drawScore.
<!-- /used-in -->
- 2018-10-14, Stockfish 97d2cc9a value_draw: from depth 4, a draw scores one unit above or below zero by the parity of
  the thread's node count, so that the search does not settle on one threefold repetition among many; its message
  credits the hint to user reports.
- 2022-01-26, Stash 767fdb1 draw_score: a draw by repetition or by the fifty-move rule scores one unit above or below
  zero by the second bit of the node count.

## Evaluation
<!-- used-in -->
Used in: `explain-pieces.ts` header; `explain-trace.ts` header; `explain.ts` header, formatDetail.
<!-- /used-in -->
- 2020-01-18, Stockfish 11 Eval::trace: prints a term-by-term table of White, Black and Total middlegame and endgame
  contributions in pawns (White's view) ending with `Total evaluation`.
- 2022-04-18, Stockfish 15 Eval::trace: adds boxed column rules (`Contributing terms for the classical eval`) and
  `Final evaluation ... (white side)`, alongside leave-one-out NNUE piece values.
- 2026-09-05, Stockfish 19 Eval::trace: keeps NNUE layer-stack buckets after classical eval removal.

## Evaluation_Hash_Table
<!-- used-in -->
Used in: `eval.ts` EVAL_CACHE_SIZE, evalCached.
<!-- /used-in -->
- 1992-10-20 ⚠, GNU Chess 4.0.74 doc/ChangeLog: the entry for patchlevel 59 adds a cache of static evaluations; as read
  in patchlevel 74's src/eval.c PutInEETable, ProbeEETable, a table per side indexed by hash key and checked by the
  second hash word. The year is inferred from the entry's weekday and later entries.
- 1998-03-01, Phalanx XII evaluate.c static_eval, initcache: 65536 four-byte words; the key's low 16 bits index the
  table, and its high 16 bits are a tag kept in one word with a 14-bit value.
- 2020-10-09, Ethereal 12.75 EvalEntry, getCachedEvaluation, storeCachedEvaluation: one 64-bit word per entry, the key's
  high 48 bits over the eval in the low 16; a store always replaces.

## Extensions
<!-- used-in -->
Used in: `search.ts` rootDepth, search.
<!-- /used-in -->
- 1983, Kaindl, *Searching to Variable Depth in Computer Chess*, IJCAI-83: a search whose depth varies by line, with
  replies to check not counted as a ply and some moves counted as half a ply.
- 1996-09-24, Crafty 10.18 `search.c` Search: stops check, recapture, pawn-push and one-reply extensions once the line
  reaches a ply cap past the iteration depth.
- 2004-03-04, Amy 0.8.7 search.c negascout: past twice the iteration depth, a move's extensions are halved.
- 2026-10-26, Stash f91e750 search: no extension at the root, none once the line is twice the iteration's depth, and
  none once the line's double extensions reach half of it.

## Extra_Time_on_Falling_Score
<!-- used-in -->
Used in: `params.ts` TM_FALL_BASE; `time.ts` header.
<!-- /used-in -->
- 1979-10 ⚠, Blitz 6.9 `select.f` SELECT: when the root score drops far below the last iteration's, lets the search run
  past its target time using saved time. Dated by CPW's ACM 1979 crosstable; OCR transcription.
- 1987-12, Stanback et al., *GNU Chess*, comp.sources.games v03i038–041: SelectMove and UpdateSearchStatus add time as
  the root score falls below its running mean, up to five times the target on a root fail low.
- 1996-09-02, Crafty 10.18 `time.c` TimeCheck: lets the search run well past its target limit on a falling root score
  or root fail low.
- 2024-03-29, Berserk 787b2e1b Search scoreChangeFactor: the soft limit times 0.1127 + 0.0262 per centipawn of fall
  over three iterations, within 0.5028 and 1.6561, beside a second term for the fall since the last move.

## Fifty-move_Eval_Scaling
<!-- used-in -->
Used in: `search.ts` HM_TT_KEYS, search.
<!-- /used-in -->
- 1974-08, CHESS 4.0, as its authors' notes in Hayes & Levy, *The World Computer Chess Championship, Stockholm 1974*,
  1976, p. 86, describe it: pulls the score toward the draw value as the fifty-move limit nears.
- 1998-02-27, Phalanx XII evaluate.c static_eval: with fewer than 24 plies left before the hundredth, scales material
  and positional score by the plies left over 24.
- 2020-06-10, Stockfish 3af083a7 Evaluation::value: scales the eval by (100 − count) / 100, replacing a shuffling term
  inside the initiative.
- 2024-11-22, Weiss a7d7783 CorrectEval: past 12 plies, scales the corrected eval by (256 − count) / 256.

## Fortress
<!-- used-in -->
Used in: `eval.ts` kqkrpFortress, krpkbScale, kbppkbDraw.
<!-- /used-in -->
- 2007-08-04, Glaurung g070804 endgame.h KQKRPScalingFunction: scales recognized queen-vs-rook-and-pawn and
  blocked-rook-pawn fortress endgames toward draw.
- 2012, Guid & Bratko, *Detecting Fortresses in Chess*, Elektrotehniški vestnik 79(1–2): formalizes endgame fortress
  patterns and evaluation scaling toward draw scores.
- 2022-04-18, Stockfish 15 Endgame<KQKRPs>, Endgame<KRPKB>, Endgame<KBPPKB>: scales recognized queen-vs-rook-and-pawn,
  rook-and-rook-pawn-vs-bishop, and opposite-colored-bishop two-pawn blockades toward draw.

## Futility_Pruning
<!-- used-in -->
Used in: `params.ts` BUDGET_SELECTIVE, BUDGET_SCORE_BASE, BUDGET_PRUNE_FLOOR; `search.ts` budgetScoreCost, search.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` EVFC1, EVFC4, EVFC5: near the horizon outside mate threats, runs a two-stage material and
  positional bound test to prune hopeless branches.
- 1998-06, Heinz, *Extended Futility Pruning*, ICCA Journal 21(2): at a frontier node, skips a non-checking move when
  material plus a margin cannot reach alpha, and extends the test one ply deeper with a wider margin.
- 2021-07-03, Nalwald dbb8db6 search.nim futilityReduction: futility becomes a depth reduction at every depth, skipping
  moves whose remaining depth reaches zero.
- 2023-05-22, Nalwald 6d2023a search.nim: one ply of reduction per pawn the static score stands below the window.

Own form: continuous budget-widened score-deficit cost in 1/256 ply feeding the unified prune floor rather than
depth-capped futility walls (`search.ts` budgetScoreCost, budgetPruneFloor).

## Hanging_Piece
<!-- used-in -->
Used in: `params.ts` THREAT_WEAK_PAWN_MG; `pieces.ts` threats.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists attacks on pieces
  among his positional evaluation terms.
- 1962-06, Kotok-McCarthy 1962 LTRADE, NCVAL: sums positive static exchange losses over all attacked pieces of each
  side, crediting the side to move back its single largest threatened piece so multiple hanging pieces pay in full.
- 2009-10-25, Stockfish b3868562 evaluate_threats ThreatBonus: a bonus per pair of attacker type and victim type over
  enemy pieces undefended by a pawn, plus a cost by type for each piece attacked by an enemy pawn.
- 2020-10-09, Ethereal 12.75 evaluateThreats: popcounts of named sets: weak pawns, minors attacked by pawns and by
  minors, poorly defended minors attacked by majors, rooks attacked by lesser pieces, poorly defended pieces attacked
  by the king, and queens attacked.

## Hash_Move
<!-- used-in -->
Used in: `movepick.ts` header.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` HSHMOV, EVHSH1: stores the best move in the hash table and tries it ahead of plausibility
  order on a non-cutoff hit.
- 1996-09-27, Crafty 10.18 `next.c` NextMove: tries the table move before any move generation once ValidMove accepts
  it.
- 2005-06-17, Fruit 2.1 sort.cpp sort_next: tries the table move first, tested for pseudo-legality and legality.
- 2026-08-13, Weiss c735b8f NextMove: the TT move first, before any generation.

## Hashfull
<!-- used-in -->
Used in: `tt.ts` ttHashfull.
<!-- /used-in -->
- 2024-01-23, PlentyChess b3b4a2b3 TT_GENERATION_COUNTER: tracks cyclic generation-counter aging across four-entry TT
  clusters for replacement and UCI `hashfull`.
- 2026-08-13, Weiss c735b8f HashFull: the permille of entries in the first 1000 buckets that the current search stored.

## History_Heuristic
<!-- used-in -->
Used in: `history.ts` header, bonusAt, observeQuietHist; `movepick.ts` header, quietScore; `params.ts` THREAT_HISTORY, HIST_BONUS_MUL, HIST_ALPHA_BONUS; `search.ts` rewardQuiet, updateHistories, raiseHistories, search.
<!-- /used-in -->
- 1987-12, Stanback et al., *GNU Chess*, comp.sources.games v03i038–041: in search and LinkMove, a byte per from- and
  to-square gains the depth at each node's best move, up to 180, and is zeroed at each search.
- 2005-06-17, Fruit 2.1 sort.cpp good_move, quiet_move_value: a counter by piece and to-square gains depth² for a node's
  best quiet move, and every entry is halved when one reaches 16384.
- 2015-05-06, Stockfish 946fa476 id_loop: the history tables persist from one move of the game to the next.
- 2015-08-29, Stockfish 7f300a76 Stats::update: history gravity pulls each entry toward zero by a share of its value so
  the table saturates instead of clamping.
- 2020-01-18, Stockfish 11 search, update_all_stats: runs the update for any best move, so a quiet that raised alpha
  without a cut takes the bonus and other quiets tried take the malus.
- 2021-01-10, Weiss 5168a50 AlphaBeta: a quiet TT move that cuts from the table takes the history bonus.
- 2024-06-11, Ethereal 0e47e9b update_history, update_quiet_histories: entry += bonus − entry × |bonus| / 16384; a quiet
  that cut as the only quiet tried at depth 3 or less leaves the quiet histories alone.
- 2026-08-13, Weiss c735b8f Bonus: min(2418, 251 d − 267); Clockwork 641d9f5 (2026-10-25) Worker::search applies one
  ply deeper bonus and malus on a cut far enough above beta.

Own form: deterministic online mean-centered EMA z-score normalization for search readers (`history.ts`
observeQuietHist, normCapHist) and decoupled Tier-2 clamped-logit residual updates for pawn, 4-ply, and 6-ply tables
(`search.ts` rewardQuiet).

## History_Heuristic#History_Maluses
<!-- used-in -->
Used in: `search.ts` updateHistories.
<!-- /used-in -->
- 2009-05-20, assumed Rybka 3, from the disputed IPPOLIT 2009 clone, `IPPOLIT.c`: at a cut, each quiet that failed loses
  a depth-scaled fraction of its history value when the eval is near or above the bound.
- 2009-12-12, Stockfish 2161d8b0 history.cpp successCount: subtracts score from quiet moves that fail before another
  move causes a cutoff.
- 2025-03-30, Weiss 95b0951 UpdateHistory: each move of the best move's kind tried before it takes the malus.
- 2026-08-13, Weiss c735b8f Malus: min(693, 532 d − 163), a slope and cap separate from the bonus.

## Improving
<!-- used-in -->
Used in: `params.ts` RFP_DEPTH, BUDGET_SELECTIVE; `search.ts` search.
<!-- /used-in -->
- 2005-08-07, Glaurung Mainz search.c king_safety_delta: compares king safety against its value one ply earlier and
  extends on a large drop.
- 2013-07-29, Stockfish 5ee16a18 search: improving holds when the static eval is at or above that of two plies back;
  it picks the row of move-count pruning margins.
- 2026-11-02, Alexandria 829daf4 Negamax: false in check; else static eval above two plies up, or four plies up when
  two plies up was in check, and true when both were.
- 2026-12-13, Stockfish db13f963 search: tracks opponent worsening against one ply up, treating a missing static eval
  as false.

## Initiative
<!-- used-in -->
Used in: `eval.ts` header, complexity; `explain-trace.ts` header; `params.ts` COMPLEXITY_PAWNS.
<!-- /used-in -->
- 2015-10-15, Stockfish 7ea5659c evaluate_initiative: adjusts the endgame score toward the stronger side by pawns,
  asymmetry and king separation, capped against flipping the sign.
- 2019-11-06, Xiphos 0.6 eval initiative: sums all pawns, pawns on both wings and a pawn-only ending less an offset,
  applied to the endgame half; its commit Xiphos 1f57b81 (2019-11-05) credits Stockfish and Ethereal 05c2457
  (2019-10-10).
- 2020-10-09, Ethereal 12.75 evaluateComplexity: four terms, all pawns, pawns on both wings, a pawn-only ending and an
  offset, applied the same way.

## Internal_Iterative_Reductions
<!-- used-in -->
Used in: `params.ts` IIR_DEPTH; `search.ts` search.
<!-- /used-in -->
- 2020-08-13, Schröder, *An alternative to IID*, TalkChess t=74769: replaces internal iterative deepening with a
  full-ply reduction and no re-search, naming it internal iterative reductions.
- 2020-08-14, RubiChess 0e613a96 search.cpp: drops IID and reduces a PV node of depth 3 or more without a hash move by
  one ply.
- 2020-08-21, Stockfish e64b9572 search: removes internal iterative deepening; a PV node of depth 6 or more with no TT
  move searches two plies shallower.
- 2026-11-01, Berserk 03cebd6 Negamax: a PV or cut node of depth 4 or more with no hash move, not in check and not in a
  singular search, searches a ply shallower; its comment credits Schröder's post.

## Isolated_Pawn
<!-- used-in -->
Used in: `params.ts` PAWN_ISOLATED_MG, PAWN_ISOLATED_OPEN_MG; `pawns.ts` sideValue.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): isolated pawns, I, are
  one term of his evaluation f(P).
- 1962-06, Kotok-McCarthy 1962 ISOLAT: penalizes a file's pawns when no own pawn stands on an adjacent file, more on
  rook files.
- 2005-06-17, Fruit 2.1 pawn_comp_info: a penalty per isolated pawn, its middlegame half doubled when no pawn of either
  color stands ahead on its file.
- 2020-06-01, Stockfish 8c3d9d99 evaluate: each isolated pawn pays Isolated, and WeakUnopposed too when no enemy pawn
  stands ahead on its file; an opposed doubled isolated pawn pays only the doubled penalty.

## Iterative_Deepening
<!-- used-in -->
Used in: `search.ts` searchWindow.
<!-- /used-in -->
- 1974-02, CHEKMO-II 1974 `chekmo.pa` CMOVE1: runs a 1-ply warmup pass to seed the best-move table before the full
  search.
- 1977, Chess 4.6 `EVALU8` BAS13–BAS31: iterates from 2 plies, one ply deeper each; a finished iteration seeds the next
  window, root order and principal variation.
- 1978, Gillogly, *Performance Analysis of the Technology Chess Program*, CMU-CS-78-189: reports that Tech searched by
  iterative deepening from August 1972 so the clock cannot stop it without a move.
- 2020-01-18, Stockfish 11 Thread::search: a root move whose search finishes above alpha takes its score at once, and
  the root list is sorted after each search, so a stop inside an iteration keeps the best move found so far.

## KBNK_Endgame
<!-- used-in -->
Used in: `eval.ts` cornerDistance, kbnkScore, evalWith; `params.ts` KBNK_WIN.
<!-- /used-in -->
- 1977-05-14, Tech II 614 `chess2.614` EVEGPC, TENT1: in a pawnless ending with a knight and bishop, drives the bare
  king toward a corner of the bishop's color alongside king proximity.
- 1996-05-16, Crafty 10.18 `evaluate.c` EvaluateMate: against a bare king, reads a 64-square table chosen by the
  bishop's color to drive the losing king to the mating corner.
- 2025-04-24, Stash 37 endgame.c eval_kbnk: 100 per step of the gap between the bare king's file and rank, after a flip
  by the bishop's color, plus a bonus for the kings' closeness.

## KPK
<!-- used-in -->
Used in: `eval.ts` header, evalBody; `explain-trace.ts` header; `kpk.ts` header; `params.ts` KPK_WIN.
<!-- /used-in -->
- 2005-08-07, Glaurung Mainz endgame.c kpk.bin: loads a king-and-pawn-against-king bitbase at startup.
- 2007-08-04, Glaurung g070804 bitbase.cpp generate_kpk_bitbase: builds the 24 KB 196,608-state bitbase by retrograde
  iteration at startup without an external file.
- 2022-04-18, Stockfish 15 bitbase.cpp Bitbases::init, endgame.cpp Endgame<KPK>: orders the 196,608-state bitbase by
  pawn rank downward so classification converges in fifteen passes; a won position scores VALUE_KNOWN_WIN plus an
  endgame pawn and the pawn's rank.
- 2025-04-24, Stash 37 kpk_bitbase.c kpk_bitbase_init, endgame.c eval_kpk: the same rank-ordered 24 KB bitbase; a won
  position scores VICTORY plus an endgame pawn and three times the pawn's rank.

## Killer_Heuristic
<!-- used-in -->
Used in: `history.ts` header; `movepick.ts` header; `search.ts` updateHistories, search.
<!-- /used-in -->
- 1974-02, CHEKMO-II 1974 `chekmo.pa` BSTOP, BESTBL: stores one best move per ply across searches and swaps a matching
  move to the top of the move list.
- 1977, Chess 4.6 `EVFULL` FUL17–FUL22: keeps two killers per ply with counts, then tries the first killer of two plies
  back.
- 2005-06-17, Fruit 2.1 sort.cpp good_move: two killers per ply, the newest first, set whenever a quiet move raises
  alpha.
- 2020-01-18, Stockfish 11 update_quiet_stats: a quiet move that cuts, a TT move at a table cutoff included, becomes
  the first killer.
- 2024-11-15, Weiss 0d00a00 UpdateQuietHistory: one killer per ply.

## King_Pawn_Tropism
<!-- used-in -->
Used in: `params.ts` PASSED_OUR_KING_MG, PASSED_OUR_KING_PROMO_MG, PASSED_OUR_KING_AHEAD_MG; `pawns.ts` header, sideValue.
<!-- /used-in -->
- 1977, Chess 4.6 `EVPOSS` MIN26 FKPTRP: in the endgame, rewards the enemy king's mean Manhattan distance to all pawns.
- 1996-05-16, Crafty 10.18 `evaluate.c` EvaluatePassedPawns supported_passer: a bonus by rank when the own king stands
  next to a file's most advanced passer.
- 2005-06-17, Fruit 2.1 eval_passer AttackerDistance, DefenderDistance: a passer's endgame bonus falls with its own
  king's distance and rises with the enemy king's, both scaled by rank.
- 2020-10-09, Ethereal 12.75 evaluatePassed PassedFriendlyDistance, PassedEnemyDistance: each king's distance to the
  passer times a value per rank; a passer with another own passer ahead on its file skips both.

## King_Safety#Attacking_King_Zone
<!-- used-in -->
Used in: `explain-pieces.ts` header; `params.ts` (file), SAFETY_ATTACK_MG, SAFETY_UNSAFE_MG, SAFETY_FLANK_ATTACK_MG, FLANK_ATTACK_MG; `pieces.ts` KING_AREA, KING_FLANK, KS_SHIFT_MG, record, knights, bishops, rooks, queens, kingSafety.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists attacks on the
  squares near the king among his king-safety factors.
- 1970 ⚠, Mac Hack C197 `c197.d=1` KINGSF: in the opening and middlegame, scores enemy attacks on the eight squares
  around each king.
- 2008-09-01, Stockfish bb751d6c evaluate.cpp attackZone: from Glaurung's version 2.1, scores attack units on the king's moves
  and the rank ahead through a nonlinear table.
- 2016-07-08, Stockfish 1d09ee70 evaluate_king: counts squares attacked on the enemy king's flank (double-counting
  squares attacked twice without enemy pawn cover), later brought into king danger in Stockfish 11 (2020-01-18)
  KingFlank FlankAttacks.
- 2017-05-17, Stockfish c216dcbe evaluate_king: computes king danger only when attackers exceed one less than the
  enemy's queens (credited by Ethereal bd96fb9).
- 2020-10-09, Ethereal 12.75 kingAreaMasks, evaluateKings: the area is the king's moves, its square and the rank ahead,
  a file wider on an edge; attacks on it, less squares two own pawns defend, feed a sum squared in the middlegame and
  linear in the endgame.
- 2025-04-24, Stash 37 evaluate_safety UnsafeCheck: a penalty per square from which the attacker could give check but
  not safely.
- 2026-10-25, Clockwork 641d9f5 king_flank: defines the king flank as files a to d, c to f or e to h, feeding four
  flank counts into the king safety sum (Clockwork bedb1e8, 2026-04-08, evaluate_king_safety).

## King_Safety#Pawn_Shield
<!-- used-in -->
Used in: `params.ts` (file), SHELTER_MG, SAFETY_SHELTER_MG; `pawns.ts` header, sideValue, kpShelterMask, shelter.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists weak pawns near
  the king among his king-safety factors.
- 1973, Mac Hack C561 `c.561` EKSF, KSQ: evaluates pawn shelter on the current king square and remaining castling
  targets, keeping the safest score.
- 2005-06-17, Fruit 2.1 shelter_file: per file at and beside the king, a middlegame penalty that grows as the nearest
  own pawn ahead of the king stands farther up the file.
- 2020-05-25, Stockfish 7f2c8a2b evaluate_shelter: own pawns that enemy pawns attack leave the shelter, and enemy pawns
  that own pawns attack leave the storm.
- 2020-10-09, Ethereal 12.75 evaluateKingsPawns KingShelter, SafetyShelter: per file at and beside the king, a value by
  file, king-file flag and nearest own pawn distance ahead (7 for none), plus a second table entering king safety.
- 2025-10-03, Lynx 21a3016e KingPawnShield: own pawns on the squares next to the king, one value for those enemy pawns
  attack and another for the rest.

Own form: 3x3 king-wing-mirrored 9-bit middlegame shield bitmask tables split into wing and center buckets, cached in
`kpTable` alongside per-file terms (`pawns.ts` kpShelterMask, `kp-tables.ts`).

## King_Safety#Pawn_Storm
<!-- used-in -->
Used in: `params.ts` (file), STORM_MG, SAFETY_SHELTER_MG; `pawns.ts` header, sideValue, kpShelterMask, shelter.
<!-- /used-in -->
- 1985, Psion Chess 2.13 `engine/setup.c` (disassembly): with castled kings on opposite wings, rewards advancing the
  two outer pawns on the enemy king's wing.
- 1988-06-11, Stanback, *GNU Chess* version 2, comp.sources.games v04i037–040: with kings on opposite wings, rewards
  advancing pawns on the enemy king's wing by rank.
- 2005-06-17, Fruit 2.1 storm_file: per file at and beside the king, a middlegame penalty of 10, 30 or 60 when the
  enemy pawn there has reached the fourth, fifth or sixth rank.
- 2020-05-25, Stockfish 7f2c8a2b evaluate_shelter: enemy pawns that own pawns attack leave the storm, and blocked
  storming pawns become a table by rank.
- 2020-10-09, Ethereal 12.75 evaluateKingsPawns KingStorm, SafetyStorm: per file at and beside the king, a value by
  whether an own pawn blocks the enemy pawn, by file from the edge and by distance (7 for none), plus a second table
  entering king safety.

Own form: 3x3 king-wing-mirrored 9-bit middlegame storm bitmask tables split into wing and center buckets, cached in
`kpTable` alongside per-file terms (`pawns.ts` kpShelterMask, `kp-tables.ts`).

## Late_Move_Reductions
<!-- used-in -->
Used in: `params.ts` BUDGET_SELECTIVE, LMR_TT_PV, BUDGET_ALPHA_RAISE; `search.ts` ssFailHigh, budgetStep256, search.
<!-- /used-in -->
- 2004-12-24, Fruit 2.0 search_full.cpp full_search: history pruning, at a non-PV node from depth 3 after 3 moves,
  searches an unextended quiet move under the 60% history threshold a ply shallower, with no re-search.
- 2005-06-17, Fruit 2.1 search_full.cpp full_search; sort.cpp history_prob: adds a full-depth re-search when a reduced
  quiet move fails high.
- 2010-01-07, Stockfish c99d963f search: scales the reduction with ln(move count) × ln(depth).
- 2020-10-09, Ethereal 12.75 search: 0.75 + ln(depth) × ln(moves) / 2.25, adjusted for non-PV, not improving, killers,
  counter move, and history / 5000.
- 2022-09-11, Berserk f05f9dc Negamax: skips the non-PV ply where the TT entry marks the node as on a PV now or before.
- 2025-03-30, Weiss 95b0951 InitReductions: captures and promotions have their own table,
  0.38 + ln(depth) × ln(moves) / 3.76, adjusted by capture history.
- 2026-04-29, Reckless 6ea5b016 search: a single binary flag adds the same reduction after one or more alpha raises at
  the node.
- 2026-10-25, Clockwork 641d9f5 Worker::search: sums reduction terms in 1024ths of a ply and truncates at the end; cut
  nodes, noisy TT moves, repeated child fail-highs, and each alpha raise add to the sum.

Own form: unified 1/256-ply fractional budget steps over log-rank and EMA-normalized history instead of a depth-by-move
reduction table (`search.ts` budgetStep256).

## Late_Move_Reductions#Re-searches
<!-- used-in -->
Used in: `params.ts` LMR_DEEPER; `search.ts` search.
<!-- /used-in -->
- 2005-03-13, Toga II 0.93 search_full.cpp full_search: re-searches a reduced move at full depth when its score beats
  the node's best score so far.
- 2021-12-07, Stockfish c228f319 search: when the reduced search beats alpha by more than 88, runs the full-depth
  re-search a ply deeper.
- 2022-11-19, Stockfish 219fa2f0 search: when it beats the best score by less than one unit per ply of depth, runs the
  re-search a ply shallower.
- 2026-10-25, Clockwork 641d9f5 Worker::search: a ply deeper when the reduced search beats the best score by more than
  94; else a ply shallower when it beats it by less than one unit per ply of depth.

## MVV-LVA
<!-- used-in -->
Used in: `params.ts` MVV.
<!-- /used-in -->
- 1977, Chess 4.6 `EVFULL` FUL10–FUL15: orders captures by estimated gain, the victim's value less the attacker's on a
  square the enemy attacks.
- 2005-06-17, Fruit 2.1 sort.cpp mvv_lva: orders captures by victim rank times 6 less the attacker's.
- 2015-04-28, Stockfish cc54a91c MovePicker::score<CAPTURES>: orders good captures by victim value alone.
- 2026-10-25, Clockwork 641d9f5 score_move: orders captures by victim value plus capture history.

## Mate_Distance_Pruning
<!-- used-in -->
Used in: `search.ts` search.
<!-- /used-in -->
- 1985, Psion Chess 2.13 `engine/search.c` (disassembly): before descending a ply, abandons a line when no mate in it
  could be shorter than a mate already found.
- 2004-03-17, Fruit 1.0 search_full.cpp full_search, full_quiescence: raises alpha to mated-at-this-ply and lowers beta
  to mate-at-the-next-ply in both main and quiescence search.
- 2020-01-18, Stockfish 11 search: at every node but the root, PV or not, clamps both bounds to possible mate distances
  and returns alpha when they cross.

## Material
<!-- used-in -->
Used in: `params.ts` (file), PIECE_OWN_PAWN_MG; `pieces.ts` knights, rooks, queens.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): piece values 9, 5, 3, 3
  and 1 as the evaluation's main term.
- 1962-06, Kotok-McCarthy 1962 KVAL, STRTGY: scores pawn 1, knight and bishop 3, rook 5, queen 9, with a trade-down
  multiplier when ahead.
- 2005-06-17, Fruit 2.1 material.cpp material_comp_info: piece values as an opening and endgame pair, cached per
  material signature.
- 2025-04-24, Stash 37 board.c stack->material: each side's non-pawn material at middlegame values, updated
  incrementally and read by endgame scaling.

## Minor_Behind_Pawn
<!-- used-in -->
Used in: `params.ts` BEHIND_KNIGHT_MG; `pieces.ts` knights, bishops.
<!-- /used-in -->
- 2020-10-09, Ethereal 12.75 evaluateKnights KnightBehindPawn; evaluateBishops BishopBehindPawn: a knight or bishop on
  the square directly behind a pawn of either color.

## Mobility
<!-- used-in -->
Used in: `explain-pieces.ts` header; `params.ts` MOB_KNIGHT_MG; `pieces.ts` knights, bishops, rooks, queens, pieceTermsBody.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): mobility, the count of
  legal moves, as an evaluation term.
- 1973, Mac Hack C561 `c.561` CTMAV, MVNCC: scores static mobility for all non-pawn pieces over safe or evenly
  contested empty squares.
- 2008-09-01, Stockfish bb751d6c evaluate_knight, evaluate_bishop, evaluate_rook, evaluate_queen: from Glaurung's version 2.1, a
  middlegame and endgame table per piece type by count of reachable squares (Stockfish d0804341, 2009-01-05, excludes
  squares attacked by enemy pawns).
- 2025-04-24, Stash 37 KnightMobility, BishopMobility, RookMobility, QueenMobility; evaldata_init_next: tables by count
  over a mobility zone excluding enemy pawn attacks, the own king, and own pawns blocked or on their second and third
  ranks.

## Mop-up_Evaluation
<!-- used-in -->
Used in: `eval.ts` header, kbnkScore, evalWith; `explain-trace.ts` header.
<!-- /used-in -->
- 1974-08, CHAOS, as its authors' notes in Hayes & Levy, *The World Computer Chess Championship, Stockholm 1974*, 1976,
  describe it: rewards forcing the enemy king to the edge.
- 1977, Chess 4.6 `EVMOPS`: rewards the losing king's distance from the center and the winning king's and knights'
  closeness to it.

## Move_Generation#Staged_Move_Generation
<!-- used-in -->
Used in: `movepick.ts` header.
<!-- /used-in -->
- 1977, Chess 4.6 `EVFULL`; `CREATE` GENCAP, GENFSL: generates captures alone, each killer and the table move from
  their piece alone, then moves of attacked pieces and the rest, generating each move once.
- 1978, Frey & Atkin, *Creating a Chess Player*, BYTE, Part 2: generates captures, killer, castles and the rest only as
  prior stages fail to cut, calling it generating in stages.
- 1996-09-27, Crafty 10.18 `next.c` NextMove: tries the table move before any generation, then captures, two killers,
  history moves and the rest.
- 2005-06-17, Fruit 2.1 sort.cpp sort_init, sort_next: table move, good captures by MVV/LVA, two killers, quiets by
  history, then postponed bad captures.
- 2026-08-13, Weiss c735b8f NextMove: TT move, good noisy moves, killer, quiets, bad noisy moves.

## Move_Ordering
<!-- used-in -->
Used in: `movepick.ts` header, pickedHist, nextMove; `params.ts` PROMO_NOISY.
<!-- /used-in -->
- 1967, Greenblatt, Eastlake & Crocker, *The Greenblatt Chess Program*, AFIPS FJCC 31: Mac Hack VI's plausible-move
  generator scores each legal move and searches the highest-scored ones first.
- 2005-06-17, Fruit 2.1 move_gen.cpp gen_captures, sort.cpp capture_is_good: generates promotions with captures; queen
  promotions passing SEE go with good captures and underpromotions with bad captures.
- 2018-11-29, Stockfish 10 make_promotions: generates queen promotions with captures and underpromotions with quiets.
- 2025-04-24, Stash 37 extmove_generate_pawn_noisy: the same promotion split inside the noisy generator.
- 2026-08-13, Weiss c735b8f NextMove: TT move, noisy moves passing SEE, killer, quiets by history, then noisy moves
  failing SEE.

## Null_Move_Pruning
<!-- used-in -->
Used in: `params.ts` NMP_CUT_NODE, NMP_EVAL_MARGIN, NMP_STATIC; `search.ts` search.
<!-- /used-in -->
- 1991-02-11, Cray Blitz 49h `phase.f` PHASE0: recursive null move tried first at every non-root node, not in check,
  never twice in a row, and skipped with low piece material.
- 1996-09-24, Crafty 10.18 `search.c` Search: recursive null move with R = 2, not in check and requiring non-pawn
  material; a fail high returns beta.
- 2004-03-17, Fruit 1.0 search_full.cpp full_search: tries the null move only when static eval is at or above beta.
- 2020-10-09, Ethereal 12.75 search: non-PV, not in check, eval >= beta, non-pawn material, no null move in the last
  two plies, and no TT bound predicting fail low; a fail high returns beta.
- 2025-11-30, Stash 8546bfe search: requires the eval to clear beta by 30.
- 2026-08-13, Weiss c735b8f AlphaBeta: static eval must also reach beta + 138 − 13 per ply.
- 2026-10-26, Stash f91e750 search: tried at an expected cut node only, with eval >= static eval; a fail high returns
  the search's score.

## Outposts
<!-- used-in -->
Used in: `explain-pieces.ts` header; `params.ts` OUTPOST_KNIGHT_MG; `pieces.ts` outpost, knights, bishops.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists advanced knights
  on ranks 5 and 6 of the central files with pawn protection and no enemy pawn attack.
- 1979-10 ⚠, Blitz 6.9 `scoren.f` SCOREN: rewards a knight on ranks 5 or 6 of files c to f unreachable by enemy pawns,
  more with own pawn support. Dated by CPW's ACM 1979 crosstable; OCR transcription.
- 2015-09-19, Stockfish 77b4f4c2 evaluate_pieces Outpost: scores a knight or bishop on relative ranks 4 to 6 unreachable
  by enemy pawns, by piece and pawn support.
- 2020-10-09, Ethereal 12.75 evaluateKnights KnightOutpost; evaluateBishops BishopOutpost: a knight or bishop on
  relative ranks 4 to 6 with no enemy pawn on adjacent files ahead, indexed by edge file and pawn defense.

## Overloading
<!-- used-in -->
Used in: `params.ts` THREAT_WEAK_PAWN_MG; `pieces.ts` threats.
<!-- /used-in -->
- 2018-04-07, Stockfish 759d129e evaluate.cpp Overload: penalizes a non-pawn piece attacked once and defended once.
- 2020-10-09, Ethereal 12.75 evaluateThreats ThreatOverloadedPieces: a cost per non-pawn piece attacked once by the
  enemy and defended once by its own side.

## Passed_Pawn
<!-- used-in -->
Used in: `explain-pieces.ts` header; `params.ts` PAWN_PASSED_MG, PASSED_MULTI_CONN_MG, (file), PASSED_ADVANCE_MG, PASSED_SAFE_PATH_MG, PASSED_OWN_BLOCKED_MG, PASSED_AHEAD_ENEMY_MG, PASSED_DEFENDED_STOP_SAFE_MG; `pawns.ts` header, sideValue; `pieces.ts` passers.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists passed pawns
  among his positional evaluation factors.
- 1962-06, Kotok-McCarthy 1962 KPAST: rewards a file's frontmost pawn with no enemy pawn ahead on its file or adjacent
  files, adjusted by rank and rook file.
- 2005-06-17, Fruit 2.1 pawn_comp_info, eval_passer: requires no pawn of either color ahead on the file; scores rank
  bonus, king distances, and free and unstoppable passers outside the pawn hash.
- 2020-03-29, Stockfish f2430bf0 evaluate: excludes a pawn with an own pawn ahead on its file from passed pawns.
- 2020-10-09, Ethereal 12.75 evaluatePassed PassedPawn, PassedSafePromotionPath: scores by empty stop square, enemy
  attack on stop square, and rank, plus a bonus for an uncontested promotion path.
- 2025-04-24, Stash 37 evaluate_passed PassedBonus: a bonus by rank for a pawn with no enemy pawn ahead on its file
  whose path enemy pawns attack no more often than own pawns guard it.

## Pawn_Hash_Table
<!-- used-in -->
Used in: `kp-tables.ts` header; `pawns.ts` header, kingPawn, kpFileMaskValue, sideValue, kpShelterMask.
<!-- /used-in -->
- 1977, Chess 4.6 `CREATE` PSHASH, PSUPDT; `EVCODE` PSEVAL: 512 always-replace entries holding per-file pawn
  descriptors computed over three-file windows.
- 1990, Hyatt & Nelson, *Chess and supercomputers: details about optimizing Cray Blitz*, Supercomputing '90: caches
  pawn-structure and king-safety scores by pawn hash key.
- 1996-05-16, Crafty 10.18 `evaluate.c` EvaluatePawns: caches pawn score, passed and weak pawn masks, and defect counts
  by pawn key.
- 2025-04-24, Stash 37 king_pawn_probe, king_pawn_key: caches the king-pawn eval and passed pawns by a key of all pawns
  and both kings.

## Pawn_History
<!-- used-in -->
Used in: `history.ts` header, PAWN_STRUCTURES; `movepick.ts` quietScore; `params.ts` THREAT_HISTORY; `search.ts` rewardQuiet.
<!-- /used-in -->
- 2023-10-23, Seer ef3644bf `include/search/history_heuristic.h` pawn_structure_info: quiet history table keyed by
  512-bucket pawn structure hash, piece and to-square.
- 2023-10-27, Stockfish b0658f09 PawnHistory, MovePicker::score<QUIETS>: 512-row pawn-keyed quiet history within 8192
  added to quiet ordering; the commit credits Seer.
- 2023-12-10, Weiss 20c95ce GetQuietHistory, UpdateQuietHistory: adds the pawn history table to quiet ordering with the
  butterfly bonus and malus.

## Pawn_Structure
<!-- used-in -->
Used in: `kp-tables.ts` header; `params.ts` (file); `pawns.ts` header, kpFileMaskValue, sideValue; `pnp-tables.ts` header; `pnp.ts` header.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): doubled, backward and
  isolated pawns, D, S and I, are terms of his evaluation f(P).
- 1962-06, Kotok-McCarthy 1962 JPAWNS: scores open files, isolated, backward and doubled pawns in one routine.
- 2019-10-06, Fizbo 814cfb9 pawn.cpp O_PP: same-color pawn-pair table cached in the pawn hash.
- 2024-12-29, Nalwald 4cb80e3 evalParameters.nim pawnRelativePst: pawn-pawn relative piece-square tables.
- 2025-04-24, Stash 37 king_pawn_probe: backward, connected, passed, doubled and isolated pawns and passer king
  distances, cached in one entry keyed by pawns and both kings.

Own form: king-wing-mirrored own-own (1,128 upper-triangle) and own-enemy (2,304) pawn-pair tables plus an endgame
king-file pawn-file-mask table (`KP_FM_EG`), cached in `kpTable` (`kp-tables.ts`, `pawns.ts` kpFileMaskValue).

## Piece-Square_Tables
<!-- used-in -->
Used in: `pnp-tables.ts` header; `pnp.ts` header; `pprel-tables.ts` PP_OO_SAME_OFF; `pprel.ts` header; `psq-tables.ts` header; `psq.ts` header; `state.ts` header.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` CSQVL, KSRNK: uses a static 64-square centrality table for king-danger scoring alongside
  a rank table.
- 1978, Sargon 1978 POINTS: piece-square bonuses by piece type and square, including center control and king placement.
- 2019-10-06, Fizbo 814cfb9 eval.cpp O_KP: piece-square offsets for each non-pawn piece by each pawn's horizontally
  mirrored square.
- 2021-07-10, Velvet 478d191 calc_bucket: net input buckets selected by queen and rook presence.
- 2022-10-24, Caissa 1.2 PSQT.cpp, Evaluate.cpp: 32 horizontally mirrored king buckets times 10 own and enemy non-king
  piece classes, evaluated on demand over bitboards with separate material (Caissa 123e8de, 2023-05-30, splits net
  output buckets by queen presence).
- 2024-08-01, Starzix 92f84f0 setInputBucket: net input buckets selected by enemy queen presence and square.
- 2024-12-29, Nalwald 4cb80e3 evaluation.nim pieceRelativePst: piece-relative piece-square tables summed over own and
  enemy pieces.
- 2026-11-28, Lynx 251e2b12 PSQT.cs, Position.cs: 23 unmirrored king buckets times 12 own and enemy piece classes,
  precomputed over bucket pairs with lazy invalidation on king moves.

Own form: queen-state king-bucketed PSQTs (`psq.ts`, `psq-tables.ts`), piece-mirrored piece-pawn tables with
bishop-shade folded (`pnp.ts`, `pnp-tables.ts`), and compact zero-mean piece-piece relative-offset tables (`pprel.ts`,
`pprel-tables.ts`), updated lazily on eval cache misses.

## Principal_Variation#MultiPV
<!-- used-in -->
Used in: `search.ts` searchRoot, thinkMultiPv.
<!-- /used-in -->
- 1983, Cyrus 1983 `disasm/cyrus.asm` S_EXCL_LOOP (disassembly): on request, excludes the prior best move and searches
  again for the second choice, then the third.
- 1994-07, Cray Blitz 49h `phase.f`: optionally searches every legal root move with a full window on each iteration.
- 2020-01-18, Stockfish 11 Thread::search: loops `pvIdx` over `0..multiPV-1` each iteration, centers each line's
  aspiration window on its own previous score, stably sorts root moves, and emits `multipv` lines.
- 2020-10-09, Ethereal 12.75 iterativeDeepening, search: loops `multiPV` over requested lines and skips previously
  selected lines and moves outside `searchmoves` inside ply 0 of `search`.
- 2025-04-24, Stash 37 worker_search_pv_line: partitions and sorts a `RootMove` array in place for every line.

## ProbCut
<!-- used-in -->
Used in: `params.ts` PROBCUT_DEPTH; `search.ts` search.
<!-- /used-in -->
- 1995-06, Buro, *ProbCut: An Effective Selective Extension of the Alpha-Beta Algorithm*, ICCA Journal 18(2): a shallow
  search predicts, through a linear fit between two depths, whether a deep search falls outside the window; tested in
  Logistello.
- 2011-04-02, Stockfish 2e8998ea search.cpp isBadCap: runs a shallower shifted-bound verification search on losing
  captures before dropping them.
- 2011-05-30, Stockfish fca0a2dd search: at a non-PV node, searches a capture whose SEE clears the piece just taken at
  depth − 4 against beta + 200 to cut the node; credits a patch from Onno.
- 2018-02-26, Stockfish 71cc01c2 search: checks the capture with a depth-1 search before the depth − 4 search; credits
  Ethereal.
- 2026-10-26, Stash f91e750 search: from depth 6, at PV nodes too, checks a capture whose SEE clears beta + 152 less
  static eval by quiescence search, then searches at depth − 4 and cuts as a lower bound.

## Quiescence_Search
<!-- used-in -->
Used in: `explain.ts` header, explainQsearch; `params.ts` QS_DELTA, QS_MOVE_LIMIT; `search.ts` qsearch.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): applies the evaluation
  only at quiescent positions.
- 1962-06, Kotok-McCarthy 1962 REPLYS, SWAP, LTRADE: extends up to eight plies and stops on odd plies from ply 3 once
  static exchange analysis reports a stable position.
- 1977, Chess 4.6 `EVMINI` MINI0–MIN50, MIN65–MI68D: allows standing pat on static eval, then searches captures by
  decreasing estimated gain and quiet queen promotions.
- 2020-09-27, Weiss 2568fb7 Quiescence: stops the move loop at captures rated bad by SEE.
- 2021-11-05, Stockfish 45e5e65a qsearch: stores quiescence TT entries as bounds, never exact scores.
- 2021-12-27, Stockfish 93b14a17 qsearch: after two moves with a non-mate score, skips later non-checking captures
  unless they recapture on the previous move's destination square.
- 2025-03-30, Weiss 95b0951 Quiescence: in check, once one evasion has a non-losing score, searches only captures that
  pass SEE.

## Razoring
<!-- used-in -->
Used in: `params.ts` RAZOR_DEPTH; `search.ts` search.
<!-- /used-in -->
- 1983, Cyrus 1983 `disasm/cyrus.asm` HORIZON_CUT (disassembly): at the last planned ply, skips expanding the
  opponent's replies when static eval after a test move falls too far below bound.
- 1998-07-08, Crafty 15.17 `search.c` razoring: with two plies left, cuts against full static evaluation plus a margin.
- 2007-10-01, Glaurung g071001 search.cpp search: at a null-window node of depth 3 or less, runs a null-window
  quiescence search when static eval falls below beta minus a margin and returns on fail low.
- 2026-07-29, Stash 13ac9e7 search: at a non-PV node of depth 3 or less, not in check, with static eval + 120 per ply
  <= alpha, depths 1 and 2 return qsearch directly and depth 3 runs a null-window qsearch; credits Halogen.

## Reverse_Futility_Pruning
<!-- used-in -->
Used in: `params.ts` RFP_DEPTH; `search.ts` search.
<!-- /used-in -->
- 1985, Psion Chess 2.13 `engine/plies.c` (disassembly): in the last plies outside tactical moves, cuts when full
  static eval plus a margin cannot reach the mover's bound.
- 1995-02-03, GNU Chess 4.0.74 src/search.c: one ply before the horizon at a non-PV node, returns static score when
  over half a pawn above beta with no check or hanging piece.
- 2010-02-02, Stockfish b5a4edd8 search: names the pre-null-move stand-pat return static null move pruning, crediting
  Tord Romstad (added as post futility pruning in Stockfish 05a8c318, 2010-01-27).
- 2023-12-02, Stockfish 08cdbca5 search: returns the midpoint (eval + beta) / 2 instead of raw eval on cutoff.
- 2024-11-19, Berserk 899c0bee Negamax: reduces the reverse futility margin when the opponent's last move worsened
  their static evaluation.
- 2025-12-07, Lynx f87f5d5f NegaMax: adds a quadratic depth term to the margin and lowers the linear term.
- 2026-07-06, Stockfish 7da31a1f search: sets the per-ply margin to 40 + 4 per ply of depth, capped at 80.
- 2026-10-26, Stash f91e750 search: at a non-PV node of depth 7 or less, returns eval when eval − 86 per ply (+ 79 when
  improving) >= beta; Weiss c735b8f (2026-08-13) skips RFP inside singular searches.

Own form: bounded continuous static-eval trend combining clamped 2-ply and tempo-corrected 1-ply slopes, replacing
binary improving and opponent-worsening steps (`params.ts` RFP_TREND_D2, `search.ts` search).

## Rook_on_Open_File
<!-- used-in -->
Used in: `params.ts` ROOK_FILE_MG, ROOK_QUEEN_FILE_MG; `pieces.ts` rooks.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): lists a rook on an open
  or semi-open file among his positional terms.
- 1962-06, Kotok-McCarthy 1962 IOPEN: scores any file without own pawns by file table.
- 2005-06-17, Fruit 2.1 eval.cpp eval_piece: scores a rook −10 on a closed file, 0 on a semi-open file, and +10 on an
  open file, in both phases.
- 2019-09-12, Stockfish 36e4a86c evaluate.cpp RookOnQueenFile: a bonus for a rook standing on the same file as the
  enemy queen, open or closed.
- 2020-10-09, Ethereal 12.75 evaluateRooks RookFile: one (middlegame, endgame) value for a semi-open file and one for
  an open file.
- 2025-04-24, Stash 37 evaluate_rooks RookXrayQueen: a tapered bonus for a rook aligned with an enemy queen on the same
  file.

## Score#Mate_Scores
<!-- used-in -->
Used in: `search.ts` scoreFromTT.
<!-- /used-in -->
- 1970 ⚠, Mac Hack C197 `c197.d=1` EVMT4: adjusts mate scores by search ply so shorter mates outrank longer ones.
- 1996-08-27, Crafty 10.18 `store.c` StoreBest; `lookup.c` LookUp: stores an exact mate score relative to its node and
  reads it back relative to the root.
- 2019-11-12, Stockfish 5ae195ee value_from_tt: clamps a table mate that the fifty-move count would reach first to the
  best non-mate score so the line is searched again.

## Singular_Extensions
<!-- used-in -->
Used in: `params.ts` SE_DEPTH, SE_SEARCH_ADD, SE_DOUBLE_MARGIN, SE_TRIPLE_MARGIN, SE_NEG_CUT; `search.ts` ssDouble, EXCLUDED_MIX, search.
<!-- /used-in -->
- 1988, Berliner, *HITECH Becomes First Computer Senior Master*, AI Magazine 9(3): reports Murray Campbell's singular
  extensions in HiTech.
- 2009-05-20, assumed Rybka 3, from the disputed IPPOLIT 2009 clone, `IPPOLIT.c` belISKLOO: extends the TT move when a
  reduced search of all other moves below the TT score by a margin fails low.
- 2009-11-23, Stockfish 16acf577 search.cpp OnlyMoveMargin: searches all moves other than the hash move at half depth
  against the hash score minus a margin and extends on fail low.
- 2020-01-18, Stockfish 11 search: runs the test from depth 6 when the TT entry is a lower bound at most 3 plies
  shallower than the node.
- 2023-03-16, Ethereal f71ac47 singularity: reduces a non-singular TT move by one ply when its TT score is at or below
  alpha.
- 2025-11-16, Reckless 0d9ac304 search: when the excluded verification search clears beta, multicut returns a
  depth-weighted fail-soft blend of the verification score and beta.
- 2026-10-25, Clockwork 641d9f5 Worker::search: runs the singular verification search at half depth; Weiss c735b8f
  (2026-08-13) reduces a non-singular TT move at cut nodes.
- 2026-10-26, Stash f91e750 search: sets the bar at TT score less 10/16 per ply; extends two plies on a large fail low
  at non-PV nodes (capped at 10 per line) and three for a quiet TT move past 120, returns on multicut, and reduces when
  TT score >= beta.

## Static_Evaluation_Correction_History
<!-- used-in -->
Used in: `correction.ts` header, correction, update, updateCorrection; `params.ts` CORR_MAX, CORR_CONT, CORR_GAMMA_PAWN; `search.ts` bareKing, search; `state.ts` pawnKey, nonPawnKey, minorKey, majorKey.
<!-- /used-in -->
- 2023-10-27, Caissa 403c8ad4 matScoreCorrection: keeps a running average of search score minus static eval per
  material balance and adds half of it to later static evaluations.
- 2024-06-28, Stash 302136d add_correction_history: pawn-keyed correction table updated toward search error by weight
  min(16, 1 + depth) of 256, within 32 units.
- 2024-12-29, Weiss 2a3f84c GetCorrectionHistory: weights each correction table separately in the sum.
- 2025-04-16, Lynx ae1c2768 UpdateCorrectionHistory: doubles the update weight to min(32, 2 × (1 + depth)) of 256.
- 2025-04-23, Stash dcc25ed correction_hist_update: adds per-color non-pawn key tables, followed by minor-piece plus
  kings (Stash ba73642, 2025-07-09) and major-piece plus kings (Stash ea9fd72, 2025-07-27).
- 2026-10-19, Clockwork e774be4 History::get_correction: adds a table indexed by the last two moves; Clockwork 641d9f5
  (2026-10-25) skips reading and updating correction history in singular searches.

Own form: decoupled Ridge-LMS updates with concave `sqrt(depth)` step weights, separate slow and fast timescales, and
Huber residual clipping on the five slow tables (`correction.ts` update, updateCorrection).

## Static_Exchange_Evaluation
<!-- used-in -->
Used in: `see.ts` header.
<!-- /used-in -->
- 1950-03, Shannon, *Programming a Computer for Playing Chess*, Philosophical Magazine 41(314): tests quiescence by
  whether a piece has a cheaper attacker or more attackers than defenders.
- 1962-06, Kotok-McCarthy 1962 SWAP, LTRADE, PINS: builds sorted attacker/defender swap lists per square with x-ray and
  pin handling, backing up minimax exchange gains where either side may stop.
- 1996-08-27, Crafty 10.18 `swap.c` Swap, SwapXray: evaluates one move's exchange sequence cheapest attacker first with
  revealed sliders, declining losing recaptures.
- 2022-04-18, Stockfish 15 Position::see_ge: tests whether a move reaches a gain threshold by one running balance,
  least valuable attacker first, adding revealed x-rays.

## Static_Exchange_Evaluation#Move_Ordering
<!-- used-in -->
Used in: `movepick.ts` header, nextMove; `params.ts` GOOD_CAPTURE_DIV.
<!-- /used-in -->
- 1979-10 ⚠, Blitz 6.9 `phase3.f` PHASE3, `ripoff.f` RIPOFF: orders captures by victim value less exchange loss and
  postpones losing captures to the final phase. Dated by CPW's ACM 1979 crosstable; OCR transcription.
- 1996-09-27, Crafty 10.18 `next.c` NextMove: tries non-losing captures before killers and postpones losing captures
  after history picks.
- 2005-06-17, Fruit 2.1 sort.cpp sort_next: tries non-losing captures right after the TT move and losing captures after
  all quiets.
- 2025-09-29, Clockwork 26eccaa MovePicker::next: keeps a capture among good captures when its SEE clears −score /
  divisor, so high-scored captures may lose material and still be tried early.

## Static_Exchange_Evaluation#Pruning
<!-- used-in -->
Used in: `params.ts` SEE_DEPTH, SEE_HISTORY; `search.ts` search, qsearch.
<!-- /used-in -->
- 1979-10 ⚠, Blitz 6.9 `phase3.f` PHASE3, `ripoff.f` RIPOFF: past full-width depth, searches only captures whose
  exchange estimate loses no material. Dated by CPW's ACM 1979 crosstable; OCR transcription.
- 1983, Cyrus 1983 `disasm/cyrus.asm` PRUNE_ZERO (disassembly): skips a main-search move scoring far below best when
  the moved piece can be captured without loss.
- 2010-12-02, Stockfish 55297064 search.cpp: near the leaves in main search, skips quiet moves that fail SEE once a
  non-mate score exists.
- 2020-09-27, Weiss 2568fb7 Quiescence: stops quiescence search at captures failing SEE.
- 2020-10-09, Ethereal 12.75 search: up to depth 9 past good captures, skips quiets with SEE under −64 per ply and
  captures under −19 per ply squared.
- 2025-09-29, Clockwork f236181 Worker::search: shifts a quiet move's SEE threshold with its history score.

## TT_Adjusted_Eval
<!-- used-in -->
Used in: `search.ts` ttAdjustedEval.
<!-- /used-in -->
- 2010-01-05, Stockfish 807844ea search.cpp refine_eval: replaces static eval with the stored TT score when the stored
  bound shows it is a tighter estimate.
- 2019-02-06, Laser 1.7 PVS, quiescence: replaces static eval with the table score when its bound is tighter, in both
  main and quiescence search.
- 2025-06-13, Clockwork 6bf993b tt_adjusted_eval: replaces static eval where the TT bound allows and feeds the result
  to reverse futility pruning.

## Tapered_Eval
<!-- used-in -->
Used in: `eval.ts` header, cannotWin, endgameScale, evalWith; `explain-trace.ts` header; `explain.ts` header; `score.ts` header.
<!-- /used-in -->
- 1979-08, Berliner, *On the Construction of Evaluation Functions for Large Domains*, IJCAI-79: warns that a hard
  middlegame-endgame border creates horizon artifacts and advocates smooth interpolation by material.
- 1987-12, Stanback, *GNU Chess*, comp.sources.games v03i038–041: sets a 0–10 stage by non-pawn material and blends the
  king's opening and endgame tables at the root.
- 1998-02-22, Phalanx XII static.c score_position: blends middlegame and endgame sums linearly by total material
  between ENDMATERIAL and MIDMATERIAL.
- 2005-06-17, Fruit 2.1 material.cpp material_comp_info; eval.cpp eval: computes phase from 24 minus 1 per minor, 2 per
  rook and 4 per queen, mixing opening and endgame sums over 256.
- 2020-01-18, Stockfish 11 Score make_score: packs middlegame and endgame values in one integer, endgame in the high
  half, keeping additions exact.

## Tarrasch_Rule
<!-- used-in -->
Used in: `params.ts` PASSED_ROOK_BEHIND_MG; `pieces.ts` passers.
<!-- /used-in -->
- 1977-05-14, Tech II 614 `chess2.614` PLAUS4: in the endgame, rewards a root move placing a rook behind the front
  passed pawn of either side.
- 1994-03-08, Arasan 1.0 SCORING.CPP PawnStructure ROOK_BEHIND_PP: scores the nearest own rook or queen behind each own
  passer on its file with no enemy piece between.
- 2026-08-13, Weiss c735b8f EvalPassedPawns PassedRookBack: for each own passer on relative rank 4 or higher, one bonus
  when an own rook stands anywhere behind it on its file.

## Tempo
<!-- used-in -->
Used in: `eval.ts` header, evalWith; `explain-trace.ts` header; `params.ts` TEMPO_MG.
<!-- /used-in -->
- 1977, Chess 4.6 `EVPOSS` FTMBON: awards a bonus to the side to move in the regular evaluation.
- 2006-01-13 ⚠, Glaurung 1.0.2 eval.c evaluate: TEMPO_BONUS_MIDGAME 40 and TEMPO_BONUS_ENDGAME 10 for the side to move,
  a middlegame and endgame pair. The date is the file's.
- 2025-04-24, Stash 37 Initiative: a (middlegame, endgame) pair for the side to move, added before the phase blend.

## Threat_History
<!-- used-in -->
Used in: `history.ts` header, attackedAt, threatsAt; `movepick.ts` quietScore; `params.ts` THREAT_HISTORY, CAPTURE_THREATS; `search.ts` rewardQuiet.
<!-- /used-in -->
- 2021-11-19, Seer a3533047 `include/history_heuristic.h` threatened_info: adds a second from-to quiet history table
  for moves of pieces attacked by a lesser enemy piece.
- 2021-11-24, Koivisto 2bce075 SearchData th, mainThreat: quiet history keyed by side, the enemy main threat square,
  and from/to squares; the commit credits Seer.
- 2022-05-21, Ethereal 341c43f underlying_quiet_history, allAttackedSquares: indexes the butterfly table also by
  whether the opponent attacks the move's from-square and its to-square.

## Threat_by_Pawn_Push
<!-- used-in -->
Used in: `params.ts` THREAT_WEAK_PAWN_MG; `pieces.ts` threats.
<!-- /used-in -->
- 2015-02-03, Stockfish 18b08096 evaluate_threats PawnAttackThreat: a bonus per enemy piece that a safe single or
  double pawn push would attack, beyond current pawn attacks; credits Lyudmil Tsvetkov.
- 2020-10-09, Ethereal 12.75 evaluateThreats ThreatByPawnPush: the same count, over enemy pieces other than pawns.

## Time_Management
<!-- used-in -->
Used in: `params.ts` TM_SHARE, TM_MTG_SHARE, TM_INC_MOVES, TM_SD_RESERVE_CAP; `time.ts` header, setNodeLimit, setSoftNodes.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` CCTIM: projects remaining time from the moving average of recent moves and moves left to
  control, stepping search parameters accordingly.
- 1978, Gillogly, *Performance Analysis of the Technology Chess Program*, CMU-CS-78-189: from August 1972, Tech sets a
  per-move time limit, polls the clock inside the tree, and drops an interrupted iteration.
- 2023-07-06, Stormphrax e22013c DatagenHardNodeLimit: stops between iterations past a soft node limit with a hard node
  cap inside search (Berserk f5aaf80, 2026-08-29, exposes UCI `SoftNodes` with a 100x hard cap).
- 2024-03-14, Stockfish 23493de0 TimeManagement::init: in sudden death, reduces moves-to-go ahead on a low clock by one
  per 20 ms.
- 2024-06-11, Ethereal 0e47e9b tm_init: in cyclic controls, divides remaining time by moves to go plus a fixed pad
  (mtg + 5).
- 2024-12-22, Weiss 216d6c1 AspirationWindow: continues iterating when the last iteration changed the best move.
- 2025-04-16, Lynx ae1c2768 TimeManager.cs: deducts one communication overhead from the clock before computing move
  limits.
- 2026-08-13, Weiss c735b8f InitTimeManagement: sudden death uses 0.022 of clock with 50 increments ahead (capped at
  0.2 of clock), cyclic uses 0.7 over min(mtg, 50); Stockfish 19 (2026-09-05) tests node limits at the periodic clock
  check.

## Time_Management#Premature_Termination
<!-- used-in -->
Used in: `params.ts` TM_ONE_MOVE.
<!-- /used-in -->
- 1976-07-12, ITS as/chess 144 `chess.144`: skips the search and plays immediately when only one legal move exists at
  the root.
- 2005-08-07, Glaurung Mainz root.c root_search: with a single legal move, stops the search after its second iteration.
- 2021-07-15, Weiss d7d1334 IterativeDeepening: caps a forced single-move search at 500 ms.

## Time_Management#Soft_Bound
<!-- used-in -->
Used in: `params.ts` TM_MTG_SHARE, TM_HARD_MUL; `time.ts` header.
<!-- /used-in -->
- 1977, Chess 4.6 `EVALU8` BASE3, BA28A, BAS18: starts a new iteration only under a soft limit TIMIN and aborts search
  at a hard limit TIMAX, both checked at the root.
- 1990-06-10, Cray Blitz 49h `select.f` SELECT1: checks both a target time and an absolute limit inside the tree at
  fixed node intervals.
- 2008-09-01, Stockfish bb751d6c think, id_loop, poll: MaxSearchTime read after each iteration and
  AbsoluteMaxSearchTime polled inside the tree, imported from Glaurung's version 2.1.
- 2026-08-13, Weiss c735b8f InitTimeManagement: hard limit is 5 times the soft limit, capped at 0.8 of the clock.
- 2026-09-05, Stockfish 19 TimeManagement::init: in cyclic controls, maxScale tapers linearly with moves to go
  (1.3 + 0.11 × mtg).

## Transposition_Table
<!-- used-in -->
Used in: `search.ts` qsearch; `tt.ts` header.
<!-- /used-in -->
- 1967, Greenblatt, Eastlake & Crocker, *The Greenblatt Chess Program*, AFIPS FJCC 31: Mac Hack VI stores searched
  positions, depths, and exact or bound scores in a 32,000-entry hash table.
- 1973, Mac Hack C561 `c.561` HASHE1: stores full keys, moves, depths, and upper/lower bounds with in-core persistence
  across moves.
- 2021-11-05, Stockfish 45e5e65a qsearch: stores quiescence results as bounds at its own depth, not as exact scores.
- 2024-06-11, Ethereal 0e47e9b tt_store: preserves the existing entry's move when a new store carries no move.

## Transposition_Table#Aging
<!-- used-in -->
Used in: `params.ts` TT_AGE_STORE; `tt.ts` header, ttStore.
<!-- /used-in -->
- 1979-10 ⚠, Blitz 6.9 `store.f` STORE: stores the game move number in each entry and prefers replacing entries from
  earlier moves before comparing draft. Dated by CPW's ACM 1979 crosstable; OCR transcription.
- 1989-04-26, Cray Blitz 49h `store.f` STORE1: marks entries old at search start and replaces an old entry before
  checking depth (credited by Crafty 10.18 `main.c` for its 2-bit search id).
- 2015-08-15, Stockfish 9dbb3ae8 TranspositionTable::probe: replaces the slot with lowest depth minus 8 per search of
  age (credited by Ethereal aa3bc68, 2018-05-16).
- 2025-03-07, Berserk fe1363a TTPut: overwrites a same-key entry from an earlier search regardless of depth, and leaves
  an entry's age unchanged on probe.

## Transposition_Table#Bucket_Systems
<!-- used-in -->
Used in: `tt.ts` header, ttStore.
<!-- /used-in -->
- 1979-10 ⚠, Blitz 6.9 `store.f` STORE: probes up to 25 slots along a stride sequence in two passes, first for an empty
  or stale slot, then for lower draft. Dated by CPW's ACM 1979 crosstable; OCR transcription.
- 1989-04-26, Cray Blitz 49h `store.f` STORE1, `lookup.f` LOOKUP: probes eight slots an odd stride apart in one vector
  load, replacing same key, then stale, then shallowest.
- 2005-06-17, Fruit 2.1 trans.cpp trans_store: clusters four 16-byte entries per index and overwrites the one with
  greatest age × 256 − depth.
- 2014-06-28, Stockfish ccd823a4 TTCluster: packs three entries in a 32-byte cluster; credits Ron Britvich (Stockfish
  9dbb3ae8, 2015-08-15, combines cluster probing with depth − 8 × age replacement).
- 2026-09-27, Clockwork 8ee523a TTCluster: a 32-byte cluster of one word holding three 21-bit key fragments over three
  8-byte entries, matched by one SWAR compare.

## Transposition_Table#Depth-Preferred
<!-- used-in -->
Used in: `tt.ts` ttStore.
<!-- /used-in -->
- 1977, Chess 4.6 `CREATE` TRASAV, TRAPRI: overwrites a slot by a priority combining stored-move presence, iteration,
  and ply depth.
- 1989-04-26, Cray Blitz 49h `store.f` STORE1: replaces the shallowest probe only when it is not deeper than the new
  result, and keeps a deeper exact entry for the same position.
- 2015-08-15, Stockfish 9dbb3ae8 TranspositionTable::probe: replaces the slot whose depth minus 8 per search of age is
  least.
- 2024-06-11, Ethereal 0e47e9b tt_store: on a key match, drops a non-exact result more than 2 plies shallower than the
  stored entry.
- 2025-06-02, Stockfish c9af7674 TTEntry::save: decreases the stored entry's depth by one when a shallower same-key
  result is rejected (adopted in PlentyChess 7cb061e0, 2025-06-03).

## Transposition_Table#Transposition_Table_Cutoffs
<!-- used-in -->
Used in: `params.ts` TT_CUT_NODE; `search.ts` search.
<!-- /used-in -->
- 1977, Chess 4.6 `CREATE` TRACKT; `EVTRAP`: uses stored scores within the same iteration and ply; exact entries return
  and bounds return or narrow the window.
- 2005-06-17, Fruit 2.1 search_full.cpp full_search: returns immediately on a table bound only at non-PV nodes.
- 2014-11-12, Stockfish 4739037f search: drops PV-node cutoffs on exact entries to preserve exact principal variations.
- 2020-01-09, Stockfish bae019b5 search: restricts table cutoffs to positions with a fifty-move count under 90 plies.
- 2023-07-26, Ethereal 311d110 search: at a non-cut node, allows a TT cutoff on a fail low only.

## Unstoppable_Passer
<!-- used-in -->
Used in: `params.ts` PASSED_SQUARE_EG; `pieces.ts` passers.
<!-- /used-in -->
- 1973, Mac Hack C561 `c.561` SWCP1: tests whether a passed pawn lies outside the enemy king's square, accounting for
  side to move, and flags it for move ordering and quiescence pushes.
- 2005-06-17, Fruit 2.1 unstoppable_passer: against a defender with no pieces, awards 800 for a passer the enemy king
  cannot catch, counting a second-rank pawn from its third rank.
- 2022-08-09, Weiss 3e95de9 PassedSquare: when the enemy has no pieces, an endgame bonus for a passer nearer its
  promotion square than the enemy king is, less one move when the enemy is to move.

## Upcoming_Repetition_Detection
<!-- used-in -->
Used in: `cycle.ts` header, upcomingRepetition; `params.ts` UPCOMING_REP; `search.ts` search.
<!-- /used-in -->
- 1985, Psion Chess 2.13 `engine/makemove.c` (disassembly): detects when a move undoes the mover's prior move while the
  opponent can undo theirs, skipping the repeat when already even or ahead.
- 2013, van Kervinck, *A fast software-based method for upcoming cycle detection in search trees*: uses a cuckoo table
  of reversible-move keys to detect a one-move cycle back to an earlier position.
- 2014-04-17, Gull 3 `Gull.cpp` IsRepetition: skips a quiet move that undoes the mover's last move as a draw when the
  lower bound is at least zero.
- 2018-05-16, Stockfish 91a76331 search: raises alpha to draw before the TT probe when the side to move has a cycle
  into an earlier position (extended to horizon nodes in Stockfish e4f8a4fa, 2018-06-05; adopted in Stash 079fcba,
  2021-12-13).
- 2024-07-03, Stockfish 6b782211 Position::upcoming_repetition: reports only cycles the side to move can reach, as
  van Kervinck's paper specifies.

## Wrong_Color_Bishop_and_Rook_Pawn
<!-- used-in -->
Used in: `eval.ts` header, wrongBishop, cannotWin, evalWith; `explain-trace.ts` header.
<!-- /used-in -->
- 1994-07, Cray Blitz 49h `score.f` SCOREBRP: scores rook pawns on one file with the wrong-colored bishop as a draw
  when the defending king stands near the corner.
- 2005-06-17, Fruit 2.1 recog.cpp kbpk_draw: one rook pawn and a wrong-colored bishop against a bare king draws when
  the defending king is within one step of the queening square.
- 2020-01-18, Stockfish 11 Endgame<KBPsK>: draws when every pawn lies on one rook file, the bishop misses the queening
  square's color, and the defending king is within one step of it, regardless of other defender material.
