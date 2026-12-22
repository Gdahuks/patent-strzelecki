/**
 * What an act's text doesn't cover yet, said so that the reader can tell whether it matters.
 *
 * The Sejm Chancellery adds amendments to the consolidated text with a delay, so for a while
 * the app shows a wording the law has already moved past. The act's card used to say only
 * how many amendments were missing, which sounded alarming and answered nothing. The bundle
 * knows which units a missing amendment touches, and the app knows which provisions its own
 * questions cite, so the card can say what is missing and whether any question depends on it.
 *
 * It never says "this won't be on the exam": that isn't something the app can know.
 *
 * Pure — questions and today's date (`dayKey`) come in as parameters.
 */

import { type Act, resolveLaw } from './acts';
import { formatDay } from '../engine/dates';
import { plural } from '../engine/plural';

/** Above this many units the list stops being readable and becomes a count. */
const LISTED_UNITS = 5;

/** `arti_15a` and `arti_60_1` (art. 60¹), or the same for a regulation's paragraphs. */
const UNIT = /^(arti|para)_(\d+[a-z]*)(?:_(\d+))?$/;

export interface MissingNote {
  text: string;
  /** Whether something the learner is asked about may have changed, or can't be ruled out. */
  matters: boolean;
}

function unitNumber(ref: string): string | null {
  const found = UNIT.exec(ref);
  if (!found) return null;
  return found[2] + [...(found[3] ?? '')].map((digit) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]).join('');
}

/** „3, 7 i 15a" */
function enumerate(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} i ${items[items.length - 1]}`;
}

/** Units in reading order: 3, 7, 15, 15a — the bundle sorts them as strings. */
function inOrder(refs: Iterable<string>): string[] {
  return [...new Set(refs)].sort((a, b) => a.localeCompare(b, 'pl', { numeric: true }));
}

/**
 * How many questions cite any of the given units of an act.
 *
 * A basis can name several provisions („art. 9 ust. 6 i art. 30 ust. 2") and `resolveLaw`
 * returns the first one only, so every article number in the text counts, also when the basis
 * opens with another act. Too many is the safe direction here: the sentence that matters is
 * "no question cites it".
 */
export function questionsCiting(
  act: Act,
  units: readonly string[],
  questions: readonly { law: string | null }[],
  acts: Act[],
): number {
  const wanted = new Set(units);

  return questions.filter(({ law }) => {
    if (!law) return false;
    const target = resolveLaw(law, acts);
    if (target?.slug === act.slug) {
      if (target.ref && wanted.has(target.ref.split('/')[0])) return true;
    } else if (!act.lawPrefix || !law.includes(act.lawPrefix)) {
      // The prefix is empty for an act no question cites, e.g. the Code of Petty Offences.
      return false;
    }
    return [...law.toLowerCase().matchAll(/(art\.?|§)\s*(\d+[a-z]*)/g)].some(([, mark, number]) =>
      wanted.has(`${mark === '§' ? 'para' : 'arti'}_${number}`),
    );
  }).length;
}

/** The line for an act's card, or null when the text covers everything. */
export function missingNote(
  act: Act,
  questions: readonly { law: string | null }[],
  acts: Act[],
  today: string,
): MissingNote | null {
  const missing = act.amendments ?? [];
  if (missing.length === 0) return null;

  // One amendment the scraper couldn't read makes the whole list incomplete, and an incomplete
  // list would pass for a full one.
  const read = missing.every(
    (it) => it.changed?.length && it.changed.every((ref) => UNIT.test(ref)),
  );
  const units = read ? inOrder(missing.flatMap((it) => it.changed ?? [])) : [];
  const paragraphs = units.length > 0 && units.every((ref) => ref.startsWith('para_'));

  const days = inOrder(missing.map((it) => it.date).filter(Boolean));
  const dated = missing.every((it) => it.date);
  const inForce = days.length > 0 && days[0] <= today;
  const oneUnit = units.length === 1;
  const oneChange = missing.length === 1 && (oneUnit || !read);

  let what: string;
  if (!read) {
    what = missing.length === 1 ? 'nowelizacji' : `${missing.length} nowelizacji`;
  } else if (units.length > LISTED_UNITS) {
    what = `zmian w ${units.length} ${paragraphs ? 'paragrafach' : 'artykułach'}`;
  } else {
    const numbers = enumerate(units.map((ref) => unitNumber(ref) ?? ref));
    what = `${oneChange ? 'zmiany' : 'zmian'} w ${paragraphs ? '§' : 'art.'} ${numbers}`;
  }

  let sentence = `Brakuje tu ${what}.`;
  if (dated && days.length === 1) {
    const when = oneChange
      ? inForce ? 'która obowiązuje od' : 'która wejdzie w życie'
      : inForce ? 'które obowiązują od' : 'które wejdą w życie';
    sentence = `Brakuje tu ${what}, ${when} ${formatDay(days[0])}.`;
  } else if (dated) {
    // The first one, not the last: from that day on the text shown is out of date.
    sentence += ` Pierwsza ${inForce ? 'obowiązuje od' : 'wejdzie w życie'} ${formatDay(days[0])}.`;
  }
  if (!read) return { text: sentence, matters: true };

  const count = questionsCiting(act, units, questions, acts);
  const unitWord = paragraphs
    ? oneUnit ? 'ten paragraf' : 'te paragrafy'
    : oneUnit ? 'ten artykuł' : 'te artykuły';
  const cited =
    count === 0
      ? `Żadne pytanie w aplikacji nie powołuje się na ${unitWord}.`
      : `Na ${unitWord} ${plural(count, 'powołuje się', 'powołują się', 'powołuje się')} ${count} `
        + `${plural(count, 'pytanie', 'pytania', 'pytań')} w aplikacji.`;

  return { text: `${sentence} ${cited}`, matters: count > 0 };
}

/** „Dz.U. 2026 poz. 1646" */
function journalLabel(eli: string): string {
  const found = /^DU\/(\d{4})\/(\d+)$/.exec(eli);
  return found ? `Dz.U. ${found[1]} poz. ${found[2]}` : eli;
}

/** The message the page posts when the link in a note is tapped, by amendment position. */
const MESSAGE = 'nowelizacja:';

/**
 * Puts a note under the heading of every unit a missing amendment changes.
 *
 * The number leads to the amending act, the one thing a reader who cares can do about it. A
 * unit the amendment adds isn't in the text, so it has no heading to put a note under — the
 * card still names it.
 */
export function withMissingNotes(html: string, act: Act, today: string): string {
  let out = html;

  // Each note goes right under the heading, so the latest goes in first and the earliest ends
  // up on top.
  const latestFirst = (act.amendments ?? [])
    .map((amendment, position) => ({ amendment, position }))
    .filter(({ amendment }) => amendment.date)
    .sort((a, b) => b.amendment.date.localeCompare(a.amendment.date));

  latestFirst.forEach(({ amendment, position }) => {
    const past = amendment.date <= today;
    const day = formatDay(amendment.date);
    const link =
      `<span class="nowela-link" role="link" onclick="window.ReactNativeWebView.postMessage(`
      + `'${MESSAGE}${position}')">${journalLabel(amendment.eli)} ↗</span>`;
    const published = amendment.announced
      ? `, ogłoszonym ${formatDay(amendment.announced)}`
      : '';

    for (const ref of amendment.changed ?? []) {
      const at = out.indexOf(`data-id="${ref}"`);
      const heading = at < 0 ? -1 : out.indexOf('</h3>', at);
      if (heading < 0) continue;

      const name = ref.startsWith('para_') ? 'Ten paragraf' : 'Ten artykuł';
      const note = past
        ? `${name} zmienił się ${day}. Tu widzisz tekst sprzed zmiany. Zmianę znajdziesz w `
        : `${name} zmieni się ${day}. Tu nie ma jeszcze tej zmiany. Znajdziesz ją w `;
      const end = heading + '</h3>'.length;
      out = `${out.slice(0, end)}<div class="nowela">${note}${link}${published}.</div>${out.slice(end)}`;
    }
  });

  return out;
}

/** The address behind a tapped note, or null for any other message of the act screen. */
export function parseMissingMessage(raw: string, act: Act): string | null {
  const found = /^nowelizacja:(\d+)$/.exec(raw);
  return found ? (act.amendments?.[Number(found[1])]?.url ?? null) : null;
}
