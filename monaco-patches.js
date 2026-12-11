// Build-time patches for Monaco's diff editor.
//
// 1. Diff precision (Smart / Word / Character) and ignoring all whitespace (see diffModeValue).
// 2. No stale layout after a whole-document paste (see pasteFrom / pasteTo).
//
// Each patch checks that the code it replaces still exists, so a Monaco upgrade fails the
// build loudly instead of silently dropping the fix.
//
// --- 1. Diff precision and whitespace ---
//
// After computing a character diff, Monaco widens it for readability: a change that covers
// more than about a third of a word is grown to the whole word, and matches of 2 characters
// or fewer between two changes are absorbed into one change ("smart", Monaco's default).
//   - "char": skip those steps, so only the characters that really differ are highlighted
//     ("jk09nm" vs "jl08lm" marks k/l and 9n/8l, not the whole word).
//   - "word": grow every change to the whole words it touches.
// Ignoring all whitespace compares lines with every whitespace character removed, so lines
// that differ only in spacing or indentation count as equal, and drops whitespace-only
// highlights inside changed lines. (Monaco itself only ignores leading/trailing whitespace.)
//
// The diff runs in a web worker that only receives the diff editor options, so the mode is
// encoded in a reserved range of maxComputationTime values (about 12.4 days, so in practice no
// time limit). A new value also makes Monaco recompute and re-cache the diff when the mode
// changes. The range must stay within Monaco's accepted values: the diff editor clamps
// maxComputationTime to 0..1073741824 and would silently replace anything larger.

const MODE_BASE = 1073741800;
const PRECISION_CODES = { smart: 0, word: 1, char: 2 };

/**
 * maxComputationTime value for a diff mode; 0 (no time limit, Monaco's normal behaviour)
 * for smart precision without whitespace ignoring.
 * @param {"smart" | "word" | "char"} precision
 * @param {boolean} ignoreAllWhitespace
 */
export function diffModeValue(precision, ignoreAllWhitespace) {
  const flags = PRECISION_CODES[precision] * 2 + (ignoreAllWhitespace ? 1 : 0);
  return flags === 0 ? 0 : MODE_BASE + flags;
}

/** Injected JS: decodes the mode from `options` into __ldFlags (0 = Monaco's normal behaviour). */
const DECODE = `const __ldMs = options.maxComputationTimeMs, __ldFlags = __ldMs >= ${MODE_BASE} && __ldMs <= ${MODE_BASE + 5} ? __ldMs - ${MODE_BASE} : 0;`;

const TARGET = "/editor/common/diff/defaultLinesDiffComputer/defaultLinesDiffComputer.js";

const FROM = `        diffs = extendDiffsToEntireWordIfAppropriate(slice1, slice2, diffs, (seq, idx) => seq.findWordContaining(idx));
        if (options.extendToSubwords) {
            diffs = extendDiffsToEntireWordIfAppropriate(slice1, slice2, diffs, (seq, idx) => seq.findSubWordContaining(idx), true);
        }
        diffs = removeShortMatches(slice1, slice2, diffs);
        diffs = removeVeryShortMatchingTextBetweenLongDiffs(slice1, slice2, diffs);`;

const TO = `        ${DECODE}
        const __ldPrecision = __ldFlags >> 1;
        if (__ldPrecision === 2) {
            // char: keep the raw character diff
        }
        else if (__ldPrecision === 1) {
            // word: every change grows to the whole words it touches
            diffs = extendDiffsToEntireWordIfAppropriate(slice1, slice2, diffs, (seq, idx) => seq.findWordContaining(idx), true);
            diffs = removeShortMatches(slice1, slice2, diffs);
        }
        else {
${FROM}
        }
        if (__ldFlags & 1) {
            const __ldBlank = (seq, range) => /^\\s*$/.test(seq.getText(range));
            diffs = diffs.filter((d) => !(__ldBlank(slice1, d.seq1Range) && __ldBlank(slice2, d.seq2Range)));
        }`;

const HASH_FROM = `        const originalLinesHashes = originalLines.map((l) => getOrCreateHash(l.trim()));
        const modifiedLinesHashes = modifiedLines.map((l) => getOrCreateHash(l.trim()));`;

const HASH_TO = `        ${DECODE}
        const __ldKey = __ldFlags & 1 ? (l) => l.replace(/\\s+/g, "") : (l) => l.trim();
        const originalLinesHashes = originalLines.map((l) => getOrCreateHash(__ldKey(l)));
        const modifiedLinesHashes = modifiedLines.map((l) => getOrCreateHash(__ldKey(l)));`;

// --- 2. No stale layout after a whole-document paste ---
//
// After every edit the diff editor waits 200 ms before recomputing, and meanwhile shifts the
// previous diff to fit the new text. When a whole document is pasted into a side, that shifted
// diff still holds the old alignment spacers, so the new text is drawn below them and jumps up
// when the real diff arrives. For an edit that replaces a side's entire text with several lines,
// drop the old diff at once (both sides render as plain text in their natural place) and
// recompute without the delay.

const VIEW_MODEL = "/editor/browser/widget/diffEditor/diffEditorViewModel.js";

/** @param {"modified" | "original"} side */
const pasteFrom = (side) => `        this._register(model.${side}.onDidChangeContent((e) => {
            const diff = this._diff.get();
            if (diff) {
                const textEdits = TextEditInfo.fromModelContentChanges(e.changes);
                apply${side === "modified" ? "Modified" : "Original"}Edits(this._lastDiff, textEdits, model.original, model.modified);
            }
            this._isDiffUpToDate.set(false, undefined);
            debouncer.schedule();
        }));`;

/** @param {"modified" | "original"} side */
const pasteTo = (side) => `        this._register(model.${side}.onDidChangeContent((e) => {
            const wholeDocument = e.changes.length === 1 && e.changes[0].text.length === model.${side}.getValueLength() && e.changes[0].text.split("\\n").length > 2;
            const diff = this._diff.get();
            if (diff && wholeDocument) {
                this._diff.set(undefined, undefined);
            }
            else if (diff) {
                const textEdits = TextEditInfo.fromModelContentChanges(e.changes);
                apply${side === "modified" ? "Modified" : "Original"}Edits(this._lastDiff, textEdits, model.original, model.modified);
            }
            this._isDiffUpToDate.set(false, undefined);
            debouncer.schedule(wholeDocument ? 0 : undefined);
        }));`;

/**
 * @param {string} code
 * @param {string} from
 * @param {string} to
 * @param {string} id
 */
function replaceOnce(code, from, to, id) {
  if (!code.includes(from)) {
    throw new Error(`monaco-patches: expected code not found in ${id}. Monaco changed; update monaco-patches.js.`);
  }
  return code.replace(from, to);
}

/**
 * @param {string} id
 * @param {string} code
 * @returns {string | null}
 */
export function patchMonacoSource(id, code) {
  const file = id.replaceAll("\\", "/").split("?")[0];
  if (file.endsWith(TARGET)) return replaceOnce(replaceOnce(code, FROM, TO, id), HASH_FROM, HASH_TO, id);
  if (file.endsWith(VIEW_MODEL)) {
    code = replaceOnce(code, pasteFrom("modified"), pasteTo("modified"), id);
    return replaceOnce(code, pasteFrom("original"), pasteTo("original"), id);
  }
  return null;
}

/**
 * Vite plugin; must be used for the main bundle and the worker bundle.
 * @returns {import("vite").Plugin}
 */
export function monacoPatches() {
  return {
    name: "monaco-patches",
    enforce: "pre",
    transform(code, id) {
      const out = patchMonacoSource(id, code);
      return out === null ? null : { code: out, map: null };
    },
  };
}
