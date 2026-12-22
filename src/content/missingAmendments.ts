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

/** „zmiany w art. 3" or „zmian w 6 artykułach", in the genitive that „Brakuje tu" takes. */
function changesIn(units: string[], single: boolean): string {
  const paragraphs = units.every((ref) => ref.startsWith('para_'));
  if (units.length > LISTED_UNITS) {
    return `zmian w ${units.length} ${paragraphs ? 'paragrafach' : 'artykułach'}`;
  }
  const numbers = enumerate(units.map((ref) => unitNumber(ref) ?? ref));
  return `${single ? 'zmiany' : 'zmian'} w ${paragraphs ? '§' : 'art.'} ${numbers}`;
}

/** „, która obowiązuje od 23.12.2026" */
function since(date: string, today: string, single: boolean): string {
  const inForce = date <= today;
  const verb = single
    ? inForce ? 'która obowiązuje od' : 'która wejdzie w życie'
    : inForce ? 'które obowiązują od' : 'które wejdą w życie';
  return `, ${verb} ${formatDay(date)}`;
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
  const days = missing.every((it) => it.date) ? inOrder(missing.map((it) => it.date)) : [];
  const count = missing.length === 1 ? 'nowelizacji' : `${missing.length} nowelizacji`;
  // Three dates in one sentence are too many to follow. The act's text has them, except for
  // articles an amendment adds: those have no heading there to carry a note.
  const summary = days.length > (read ? 2 : 1);

  let sentence: string;
  if (summary) {
    const verb = days[0] <= today ? 'obowiązuje od' : 'wejdzie w życie';
    sentence = `Brakuje tu ${count}. Najwcześniejsza ${verb} ${formatDay(days[0])}.`;
  } else if (!read) {
    const when = days.length > 0 ? since(days[0], today, missing.length === 1) : '';
    sentence = `Brakuje tu ${count}${when}.`;
  } else {
    // Every change next to its own date. "Zmian w art. 3 i 7. Pierwsza obowiązuje od…" read as
    // if art. 3 were the first one, and hid that these are two separate changes.
    const groups = (days.length > 0 ? days : [null]).map((day) => {
      const group = missing.filter((it) => day === null || it.date === day);
      const units = inOrder(group.flatMap((it) => it.changed ?? []));
      const single = group.length === 1 && units.length === 1;
      return changesIn(units, single) + (day ? since(day, today, single) : '');
    });
    sentence = `Brakuje tu ${groups.join(', i ')}.`;
  }
  if (!read) return { text: sentence, matters: true };

  const units = inOrder(missing.flatMap((it) => it.changed ?? []));
  const noun = units.every((ref) => ref.startsWith('para_')) ? 'paragraf' : 'artykuł';
  const plurals = noun === 'paragraf' ? 'paragrafy' : 'artykuły';
  const which = summary
    ? units.length === 1 ? `zmieniony ${noun}` : `zmienione ${plurals}`
    : units.length === 1 ? `ten ${noun}` : `te ${plurals}`;
  const cited = questionsCiting(act, units, questions, acts);
  const verdict =
    cited === 0
      ? `Żadne pytanie w aplikacji nie powołuje się na ${which}.`
      : `Na ${which} ${plural(cited, 'powołuje się', 'powołują się', 'powołuje się')} ${cited} `
        + `${plural(cited, 'pytanie', 'pytania', 'pytań')} w aplikacji.`;

  return { text: `${sentence} ${verdict}`, matters: cited > 0 };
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
