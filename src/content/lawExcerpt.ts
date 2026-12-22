/**
 * The provision a question's legal basis names, as a few lines to read under the answer.
 *
 * The one thing that decides whether this helps or harms is context. „9) posiadania broni
 * pneumatycznej" says nothing — it can close a list of what is forbidden just as well as a
 * list of what needs no permit. So a cited unit brings along the sentence that opens every
 * level above it, and the one that closes it after the list („…podlega karze grzywny").
 *
 * The other half is knowing when to stay silent. Under an answer an excerpt reads as its
 * proof, so wherever the text at hand is not certainly the cited one, or does not stand on its
 * own, the function returns null and the screen keeps just the link. Note the difference from
 * the jump in the act (`jumpScript`): a step the act doesn't have leaves the jump at the
 * deepest unit found, which is fine for a scroll position and wrong for a quotation — the
 * course cites § 4 ust. 2 pkt 4 of a regulation whose ust. 2 has no points and is about
 * something else.
 *
 * Even a correctly built excerpt may not support the answer, and no rule can tell. That is
 * what `lawExcerptAudit.json` is for: a screen goes through `approvedExcerpt`, never through
 * `lawExcerpt` directly.
 *
 * The module is pure — acts come in as a parameter, so it is tested without the bundle.
 */

import { type Act, allActs, resolveLaw } from './acts';
import audit from './lawExcerptAudit.json';
import { decodeEntities } from './search';
import type { AnswerOption } from './types';

export interface ExcerptLine {
  /** The unit's own mark: „2.", „9)", „a)". Empty where the text continues a unit. */
  label: string;
  text: string;
  /** Nesting level, for indentation. */
  depth: number;
  /** Part of the unit the basis names, as opposed to the context around it. */
  cited: boolean;
}

/** Stands for the units of a list left out before or after the cited one. */
export const GAP = '[…]';

/** Thrown inside this module only: something here can't be quoted as plain text. */
class Unquotable extends Error {}

interface Element {
  tag: string;
  classes: string[];
  id: string | null;
  children: (Element | string)[];
}

const TOKEN = /<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
const VOID_TAGS = new Set(['br', 'hr', 'img']);

/** The node as a unit of the act, or null for text and plain markup. */
const asUnit = (node: Element | string): Element | null =>
  typeof node !== 'string' && node.classes.includes('unit') ? node : null;

/**
 * The unit starting at `start`, parsed into a tree. Only that unit: the Penal Code is almost
 * half a megabyte, and a question needs one article of it.
 */
function parseUnit(html: string, start: number): Element | null {
  const stack: Element[] = [];
  let textFrom = start;
  TOKEN.lastIndex = start;

  for (let token = TOKEN.exec(html); token !== null; token = TOKEN.exec(html)) {
    const [whole, closing, name, attributes] = token;
    const tag = name.toLowerCase();
    const parent = stack[stack.length - 1];
    if (parent && token.index > textFrom) parent.children.push(html.slice(textFrom, token.index));
    textFrom = token.index + whole.length;

    if (closing) {
      // Markup that doesn't nest is not something to repair by guessing.
      if (stack.pop()?.tag !== tag) return null;
      if (stack.length === 0) return parent;
      continue;
    }
    const element: Element = {
      tag,
      classes: (/\bclass="([^"]*)"/.exec(attributes)?.[1] ?? '').split(/\s+/),
      id: /\bdata-id="([^"]*)"/.exec(attributes)?.[1] ?? null,
      children: [],
    };
    parent?.children.push(element);
    if (!VOID_TAGS.has(tag)) stack.push(element);
  }
  return null;
}

/** The top step of a path, provided the act has exactly one unit by that identifier. */
function topUnit(html: string, step: string): Element | null {
  const mark = `data-id="${step}"`;
  const at = html.indexOf(mark);
  if (at < 0 || html.indexOf(mark, at + mark.length) >= 0) return null;
  return parseUnit(html, html.lastIndexOf('<', at));
}

/** Raw text of an element, without footnote marks. */
function rawText(node: Element | string): string {
  if (typeof node === 'string') return node;
  // „ministrem2)" reads as a point number once the superscript is gone.
  if (node.classes.includes('przypis')) return '';
  // A provision with a wording to come carries both, and choosing between them is the act
  // screen's job (`versions.ts`); a digit in superscript would merge with the one before it.
  if (node.classes.includes('wersja') || node.tag === 'sup') throw new Unquotable();
  return node.children.map(rawText).join('');
}

const plain = (node: Element | string): string =>
  decodeEntities(rawText(node)).replace(/\s+/g, ' ').trim();

const heading = (unit: Element): string => {
  const element = unit.children.find((child) => typeof child !== 'string' && child.tag === 'h3');
  return element ? plain(element) : '';
};

type Part = { unit: Element } | { text: string; nested: boolean };

/** Direct sub-units, without reading any text — so an unquotable neighbour doesn't matter. */
function subUnits(node: Element): Element[] {
  return node.children.flatMap((child) => {
    if (typeof child === 'string') return [];
    return asUnit(child) ? [child] : subUnits(child);
  });
}

/** What a unit is made of, in order: its own paragraphs, list items and sub-units. */
function partsOf(unit: Element): Part[] {
  const parts: Part[] = [];
  const visit = (node: Element | string, nested: boolean): void => {
    const unitNode = asUnit(node);
    if (unitNode) {
      parts.push({ unit: unitNode });
      return;
    }
    if (typeof node !== 'string' && node.tag === 'h3') return;
    const isBlock =
      typeof node !== 'string' &&
      (node.tag === 'ul' || node.classes.includes('unit-inner') || containsBlock(node));
    if (isBlock) {
      for (const child of node.children) visit(child, nested || node.tag === 'ul');
      return;
    }
    const text = plain(node);
    if (text) parts.push({ text, nested });
  };
  for (const child of unit.children) visit(child, false);
  return parts;
}

function containsBlock(node: Element): boolean {
  return node.children.some(
    (child) =>
      typeof child !== 'string' &&
      (['div', 'ul', 'li'].includes(child.tag) || containsBlock(child)),
  );
}

/** A unit with everything below it. The top unit's own mark is dropped: the link carries it. */
function wholeUnit(unit: Element, depth: number, cited: boolean, top: boolean): ExcerptLine[] {
  const lines: ExcerptLine[] = [];
  const parts = partsOf(unit);
  // An article made of paragraphs has nothing for them to be nested under.
  const below = top && parts.length > 0 && 'unit' in parts[0] ? depth : depth + 1;
  let label = top ? '' : heading(unit);
  for (const part of parts) {
    if ('unit' in part) {
      // A unit that opens with a sub-unit has no line of its own to carry its mark.
      if (label) lines.push({ label, text: '', depth, cited });
      lines.push(...wholeUnit(part.unit, below, cited, false));
    } else {
      lines.push({ label, text: part.text, depth: depth + (part.nested ? 1 : 0), cited });
    }
    label = '';
  }
  return lines;
}

const SAME_PENALTY = /^Tej samej karze podlega/;
/** „Przepisy ust. 1 stosuje się odpowiednio…": a reference with no content of its own. */
const REFERENCE_ONLY = /^Przepis/;

/** The first text of a unit, sub-units aside. */
function opening(unit: Element): string {
  const first = partsOf(unit)[0];
  return first && 'text' in first ? first.text : '';
}

/**
 * The units a „Tej samej karze podlega" takes its penalty from, down to the one naming it.
 * The answer to such a question stands there, not in the cited unit.
 */
function penaltyContext(parent: Element | undefined, unit: Element, depth: number): ExcerptLine[] {
  const siblings = parent ? subUnits(parent) : [];
  const context: ExcerptLine[] = [];
  let at = siblings.indexOf(unit);
  do {
    at -= 1;
    if (at < 0) throw new Unquotable();
    context.unshift(...wholeUnit(siblings[at], depth, false, false));
  } while (SAME_PENALTY.test(opening(siblings[at])));
  return context;
}

function build(path: Element[]): ExcerptLine[] {
  const before: ExcerptLine[] = [];
  const after: ExcerptLine[] = [];
  let depth = 0;

  path.forEach((unit, level) => {
    const first = opening(unit);
    if (REFERENCE_ONLY.test(first)) throw new Unquotable();
    if (SAME_PENALTY.test(first)) before.push(...penaltyContext(path[level - 1], unit, depth));

    const next = path[level + 1];
    if (!next) {
      before.push(...wholeUnit(unit, depth, true, level === 0));
      return;
    }

    const parts = partsOf(unit);
    const at = parts.findIndex((part) => 'unit' in part && part.unit === next);
    const texts = (slice: Part[]) =>
      slice.flatMap((part) => ('text' in part ? [part.text] : [])).join(' ');
    const skips = (slice: Part[]) => slice.some((part) => 'unit' in part);
    const lead = texts(parts.slice(0, at));
    const tail = texts(parts.slice(at + 1));
    if (!lead && !tail) return;

    // Both sides: a list that just ends after point 1 reads as a list of one.
    if (lead) before.push({ label: level === 0 ? '' : heading(unit), text: lead, depth, cited: false });
    const gap: ExcerptLine = { label: '', text: GAP, depth: depth + 1, cited: false };
    if (lead && skips(parts.slice(0, at))) before.push(gap);
    if (tail) after.unshift({ label: '', text: tail, depth, cited: false });
    // One mark is enough when the list above goes on too: two in a row say nothing more.
    if (skips(parts.slice(at + 1))) {
      if (after[0]?.text === GAP) after.shift();
      after.unshift(gap);
    }
    depth += 1;
  });

  return [...before, ...after];
}

/**
 * Whether a basis names more than one provision („art. 9 ust. 6 i art. 30 ust. 2",
 * „pkt 2-6"). The link opens the first one and lets the reader scroll on; a quotation of the
 * first alone would pass for the whole basis.
 */
function namesSeveral(law: string): boolean {
  const marks = law.toLowerCase().match(/\b(?:art|ust|pkt|lit)\b|§/g) ?? [];
  const joint = '\\s*(?:[-–,]|\\bi\\b|\\boraz\\b|\\blub\\b)\\s*';
  const numbers = new RegExp(`\\d[a-z]?${joint}\\d`, 'i');
  const letters = new RegExp(`\\blit\\.?\\s*[a-z]${joint}[a-z]\\b`, 'i');
  return new Set(marks).size !== marks.length || numbers.test(law) || letters.test(law);
}

/**
 * The excerpt for a legal basis, or null when there is none that can be trusted.
 *
 * @param focus a path below the cited unit, for a basis that names a whole article where one
 *   point holds the answer. Comes from the audit, never from guessing.
 */
export function lawExcerpt(
  law: string,
  acts: Act[] = allActs(),
  focus?: string,
): ExcerptLine[] | null {
  if (namesSeveral(law)) return null;
  const target = resolveLaw(law, acts);
  if (!target?.readable || !target.ref) return null;
  const html = acts.find((act) => act.slug === target.slug)?.html ?? '';

  const [top, ...steps] = [target.ref, focus].filter(Boolean).join('/').split('/');
  const first = topUnit(html, top);
  if (!first) return null;

  const path = [first];
  for (const step of steps) {
    const matching = subUnits(path[path.length - 1]).filter((unit) => unit.id === step);
    if (matching.length !== 1) return null;
    path.push(matching[0]);
  }

  try {
    const lines = build(path);
    return lines.length > 0 ? lines : null;
  } catch (error) {
    if (error instanceof Unquotable) return null;
    throw error;
  }
}

/** Above this many characters an excerpt starts folded. */
export const PREVIEW_THRESHOLD = 600;
/** A folded excerpt ends with the line that reaches this many characters. */
const PREVIEW_LENGTH = 320;

/**
 * What a folded excerpt shows: whole lines, at least the start of the cited unit, and never
 * ending on „posiadają:" — an opening with nothing after it reads as if the text were cut off.
 */
export function excerptPreview(lines: ExcerptLine[]): ExcerptLine[] {
  const total = lines.reduce((sum, line) => sum + line.text.length, 0);
  if (total <= PREVIEW_THRESHOLD) return lines;

  let length = 0;
  let cited = false;
  for (const [index, line] of lines.entries()) {
    length += line.text.length;
    cited = cited || line.cited;
    if (cited && length >= PREVIEW_LENGTH && !line.text.endsWith(':')) {
      return lines.slice(0, index + 1);
    }
  }
  return lines;
}

/** The parts of a question an audit verdict depends on. */
interface Audited {
  question: string;
  law: string;
  options: AnswerOption[];
  correctId: string;
}

/**
 * A short digest of a question together with its excerpt.
 *
 * Covers everything looked at when deciding whether the excerpt supports the answer, and where
 * the folded view ends, so a verdict can't outlive what it was given for. Answer ids stay out:
 * the verdict is about texts, and sorting by text makes the course's own order irrelevant too.
 */
export function excerptFingerprint(question: Audited, lines: ExcerptLine[]): string {
  const answers = question.options
    .map((option) => `${option.id === question.correctId ? '+' : '-'}${option.text}`)
    .sort();
  const source = JSON.stringify([
    question.question,
    question.law,
    answers,
    lines.map((line) => [line.label, line.text, line.depth, line.cited]),
    excerptPreview(lines).length,
  ]);

  // cyrb53: 53 bits, no dependency. It guards against drift, not against an attacker.
  let high = 0xdeadbeef;
  let low = 0x41c6ce57;
  for (let i = 0; i < source.length; i += 1) {
    const code = source.charCodeAt(i);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  high = Math.imul(high ^ (high >>> 16), 2246822507) ^ Math.imul(low ^ (low >>> 13), 3266489909);
  low = Math.imul(low ^ (low >>> 16), 2246822507) ^ Math.imul(high ^ (high >>> 13), 3266489909);
  return (4294967296 * (2097151 & low) + (high >>> 0)).toString(36);
}

export interface ExcerptAudit {
  /** Question id → fingerprint of what was read and found to support the answer. */
  approved: Record<string, string>;
  /** The same for excerpts that don't: kept so that "no" is told apart from "never read". */
  rejected: Record<string, string>;
  /** Question id → the point that holds the answer, where the basis names only its parent. */
  focus: Record<string, string>;
}

export const EXCERPT_AUDIT: ExcerptAudit = audit;

/**
 * The excerpt to show under a question — only one that has been read against this very
 * question. After a content refresh a changed question or provision loses its excerpt by
 * itself, until it is checked again.
 */
export function approvedExcerpt(
  question: { id: string } & Partial<Audited>,
  acts: Act[] = allActs(),
  verdicts: ExcerptAudit = EXCERPT_AUDIT,
): ExcerptLine[] | null {
  const approved = verdicts.approved[question.id];
  if (!approved || !question.law || !question.options || !question.correctId) return null;

  const lines = lawExcerpt(question.law, acts, verdicts.focus[question.id]);
  return lines && excerptFingerprint(question as Audited, lines) === approved ? lines : null;
}
