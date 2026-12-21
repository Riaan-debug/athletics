import { PROGRAMME, disciplineById, programmeRows } from "../src/lib/catalogue.ts";
import { drawEntries } from "../src/lib/draw.ts";
import { summarizeJumps } from "../src/lib/highjump.ts";
import { formatMark, parseMark } from "../src/lib/marks.ts";
import { scoreEvent, type ScoreInput } from "../src/lib/scoring.ts";

let failed = 0;

function assert(condition: boolean, message: string) {
  if (!condition) {
    failed += 1;
    console.error(`FAIL ${message}`);
  }
}

function finish(rows: ScoreInput[], record: number | null, better: "lower" | "higher" = "lower") {
  return scoreEvent(rows, { better, record });
}

const placed = finish(
  [
    { id: 1, status: "ok", mark: 14.8 },
    { id: 2, status: "ok", mark: 15.4 },
    { id: 3, status: "ok", mark: 15.9 },
    { id: 4, status: "ok", mark: 16.2 },
  ],
  15.2,
);
assert(placed.get(1)?.points === 7 && placed.get(1)?.place === 1 && placed.get(1)?.record === true, "record replaces 1st");
assert(placed.get(2)?.points === 5 && placed.get(2)?.place === 2 && placed.get(2)?.record === false, "2nd stays 5");
assert(placed.get(3)?.points === 4 && placed.get(3)?.place === 3, "3rd is 4");
assert(placed.get(4)?.points === 1 && placed.get(4)?.place === 4, "4th is participation");

const bothBeatOld = finish(
  [
    { id: 1, status: "ok", mark: 14.8 },
    { id: 2, status: "ok", mark: 15.0 },
  ],
  15.2,
);
assert(bothBeatOld.get(1)?.points === 7, "best mark scores 7");
assert(bothBeatOld.get(2)?.points === 5, "a slower mark that still beats the old record stays 2nd");

const tiedRecord = finish(
  [
    { id: 1, status: "ok", mark: 14.8 },
    { id: 2, status: "ok", mark: 14.8 },
    { id: 3, status: "ok", mark: 16 },
  ],
  15.2,
);
assert(tiedRecord.get(1)?.points === 7 && tiedRecord.get(1)?.place === 1, "tie for the record");
assert(tiedRecord.get(2)?.points === 7 && tiedRecord.get(2)?.place === 1, "both tied athletes score 7");
assert(tiedRecord.get(3)?.points === 4 && tiedRecord.get(3)?.place === 3, "next place after a tie for 1st is 3rd");

const equalRecord = finish([{ id: 1, status: "ok", mark: 15.2 }], 15.2);
assert(equalRecord.get(1)?.points === 6 && equalRecord.get(1)?.record === false, "equalling the record is 1st, not a new record");

const noRecord = finish([{ id: 1, status: "ok", mark: 14.8 }], null);
assert(noRecord.get(1)?.points === 6 && noRecord.get(1)?.record === false, "no loaded record means no 7");

const statusRows = finish(
  [
    { id: 1, status: "dns", mark: null },
    { id: 2, status: "ok", mark: 11.5 },
    { id: 3, status: "dnf", mark: null },
    { id: 4, status: "dq", mark: 12 },
    { id: 5, status: "ok", mark: null },
  ],
  12,
);
assert(statusRows.get(1)?.points === 0 && statusRows.get(4)?.points === 0, "DNS and DQ score 0");
assert(statusRows.get(2)?.points === 7 && statusRows.get(2)?.place === 1, "the finisher can still set the record");
assert(statusRows.get(3)?.points === 1 && statusRows.get(3)?.place === null, "DNF scores participation");
assert(statusRows.get(5)?.points === 1 && statusRows.get(5)?.place === null, "a competed blank mark is participation");

const secondTie = finish(
  [
    { id: 1, status: "ok", mark: 12 },
    { id: 2, status: "ok", mark: 13 },
    { id: 3, status: "ok", mark: 13 },
    { id: 4, status: "ok", mark: 14 },
  ],
  null,
);
assert(secondTie.get(1)?.place === 1 && secondTie.get(1)?.points === 6, "clear 1st");
assert(secondTie.get(2)?.place === 2 && secondTie.get(3)?.place === 2, "tie for 2nd");
assert(secondTie.get(2)?.points === 5 && secondTie.get(3)?.points === 5, "both 2nds score 5");
assert(secondTie.get(4)?.place === 4 && secondTie.get(4)?.points === 1, "the next place after a 2nd-place tie is 4th");

const thrown = scoreEvent(
  [
    { id: 1, status: "ok", mark: 20 },
    { id: 2, status: "ok", mark: 18 },
    { id: 3, status: "ok", mark: 18 },
    { id: 4, status: "ok", mark: 10 },
  ],
  { better: "higher", record: 19 },
);
assert(thrown.get(1)?.points === 7, "a better throw is a record");
assert(thrown.get(2)?.points === 5 && thrown.get(3)?.points === 5 && thrown.get(4)?.points === 1, "throw places follow the higher mark");

const jumped = scoreEvent(
  [
    { id: 1, status: "ok", mark: 1.05, failAt: 1, failTotal: 4 },
    { id: 2, status: "ok", mark: 1.05, failAt: 0, failTotal: 3 },
  ],
  { better: "higher", record: 1 },
);
assert(jumped.get(2)?.place === 1 && jumped.get(1)?.place === 2, "fewer failures wins the high jump countback");
assert(jumped.get(1)?.points === 7 && jumped.get(2)?.points === 7, "both athletes at the record height score 7");

const card = summarizeJumps([1, 1.05, 1.1], ["O", "XO", "XXX"]);
assert(card.mark === 1.05 && card.failAt === 1 && card.failTotal === 4 && card.attempted, "high jump card keeps the best clearance");
const passed = summarizeJumps([1, 1.05], ["-", "XXO"]);
assert(passed.mark === 1.05 && passed.failAt === 2 && passed.failTotal === 2, "a pass is not a failure");

assert(parseMark("12,34") === 12.34, "comma decimals");
assert(parseMark("1:05.20") === 65.2, "minute times");
assert(parseMark("1:05,2") === 65.2, "comma seconds");
assert(parseMark("X") === null && parseMark("") === null && parseMark("-1") === null, "fouls and blanks are not marks");
assert(formatMark(65.2, "time") === "1:05.20", "format times over a minute");
assert(formatMark(12.3, "time") === "12.30", "format sprint times");
assert(formatMark(4.5, "distance") === "4.50", "format distances");

const lanes = drawEntries(
  [
    { id: 1, seed: 13 },
    { id: 2, seed: 12 },
    { id: 3, seed: null },
  ],
  "track",
);
const laneOf = Object.fromEntries(lanes.map((slot) => [slot.entryId, slot.lane]));
assert(laneOf[2] === 4 && laneOf[1] === 5 && laneOf[3] === 3, "fastest seed gets the middle lane");
const pack = drawEntries(
  Array.from({ length: 9 }, (_, index) => ({ id: index + 1, seed: 11 + index })),
  "track",
);
assert(new Set(pack.map((slot) => slot.heat)).size === 2, "nine runners make two heats");
assert(pack.find((slot) => slot.entryId === 1)?.lane === 4, "the fastest runner is in lane 4");
assert(Math.max(...[1, 2].map((heat) => pack.filter((slot) => slot.heat === heat).length)) <= 8, "heats stay within eight lanes");
const order = drawEntries(
  [
    { id: 1, seed: 4 },
    { id: 2, seed: 5 },
    { id: 3, seed: null },
  ],
  "throw",
);
assert(order.map((slot) => slot.entryId).join(",") === "3,1,2", "field order is worst seed first");

assert(PROGRAMME.U6.includes("60m") && PROGRAMME.U6.includes("80m"), "under 6 runs 60m and 80m");
assert(PROGRAMME.U11.includes("dt"), "discus is on the programme");
assert(PROGRAMME.U12.includes("jt") && PROGRAMME.U13.includes("jt"), "javelin is on the older programme");
assert(disciplineById("150m") && !PROGRAMME.U6.includes("150m"), "150m can be added but is not an under 6 default");
assert(programmeRows().length === 130, `full programme has 130 events, found ${programmeRows().length}`);

if (failed > 0) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("rules ok");
