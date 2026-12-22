import assert from 'node:assert/strict';
import { describe, it } from 'vitest';

import type { Act, Amendment } from './acts';
import {
  missingNote,
  parseMissingMessage,
  questionsCiting,
  withMissingNotes,
} from './missingAmendments';

const TODAY = '2026-12-23';
const DAY_BEFORE = '2026-12-22';

function amendment(partial: Partial<Amendment> = {}): Amendment {
  return {
    eli: 'DU/2026/1646',
    url: 'https://example.test/1646.pdf',
    date: '2026-12-23',
    announced: '2026-12-08',
    changed: ['arti_3'],
    ...partial,
  };
}

function uobia(amendments: Amendment[]): Act {
  const ref = (n: string) => ({ ref: `arti_${n}`, title: `Art. ${n}.`, kind: 'arti', hint: '' });
  return {
    slug: 'uobia',
    short: 'Ustawa o broni i amunicji',
    lawPrefix: 'UoBiA',
    lawNames: [],
    lawDefault: true,
    html:
      '<div class="unit unit_arti" data-id="arti_3"><h3>Art. 3.</h3><p>Przepisy</p></div>'
      + '<div class="unit unit_arti" data-id="arti_30"><h3>Art. 30.</h3><p>Broń</p></div>',
    index: ['3', '7', '9', '10', '15a', '30'].map(ref),
    amendments,
  } as unknown as Act;
}

function note(amendments: Amendment[], laws: (string | null)[] = [], today = TODAY) {
  const act = uobia(amendments);
  return missingNote(act, laws.map((law) => ({ law })), [act], today);
}

describe('the line on an act card', () => {
  it('says nothing when the text covers everything', () => {
    assert.equal(note([]), null);
    // An older bundle can lack the field altogether.
    assert.equal(note(undefined as unknown as Amendment[]), null);
  });

  it('names the change and says no question cites it', () => {
    assert.deepEqual(note([amendment()], ['UoBiA art. 30', null]), {
      text:
        'Brakuje tu zmiany w art. 3, która obowiązuje od 23.12.2026. '
        + 'Żadne pytanie w aplikacji nie powołuje się na ten artykuł.',
      matters: false,
    });
  });

  it('speaks of the future until the day it comes into force', () => {
    assert.match(note([amendment()], [], DAY_BEFORE)!.text, /która wejdzie w życie 23\.12\.2026\./);
  });

  it('counts the questions and declines the noun', () => {
    const cited = (n: number) => note([amendment()], Array<string>(n).fill('UoBiA art. 3'))!;

    assert.equal(cited(1).matters, true);
    assert.match(cited(1).text, /Na ten artykuł powołuje się 1 pytanie w aplikacji\.$/);
    assert.match(cited(3).text, /Na ten artykuł powołują się 3 pytania w aplikacji\.$/);
    assert.match(cited(5).text, /Na ten artykuł powołuje się 5 pytań w aplikacji\.$/);
  });

  it('lists several articles in reading order', () => {
    assert.equal(
      note([amendment({ changed: ['arti_15a', 'arti_3', 'arti_7'] })])!.text,
      'Brakuje tu zmian w art. 3, 7 i 15a, które obowiązują od 23.12.2026. '
        + 'Żadne pytanie w aplikacji nie powołuje się na te artykuły.',
    );
  });

  it('counts articles when the list would be too long', () => {
    const units = ['1', '2', '3', '4', '5', '6'].map((n) => `arti_${n}`);
    const { text } = note([amendment({ changed: units })])!;
    assert.match(text, /^Brakuje tu zmian w 6 artykułach, które/);
  });

  it('puts each of two changes next to its own date', () => {
    const later = amendment({ eli: 'DU/2027/5', date: '2027-02-01', changed: ['arti_7'] });
    for (const list of [[amendment(), later], [later, amendment()]]) {
      assert.equal(
        note(list)!.text,
        'Brakuje tu zmiany w art. 3, która obowiązuje od 23.12.2026, i zmiany w art. 7, '
          + 'która wejdzie w życie 1.02.2027. '
          + 'Żadne pytanie w aplikacji nie powołuje się na te artykuły.',
      );
    }
    // The same article changed twice.
    assert.match(
      note([amendment(), { ...later, changed: ['arti_3'] }])!.text,
      /w art\. 3, która obowiązuje.*w art\. 3, która wejdzie.*na ten artykuł\.$/,
    );
  });

  it('two amendments on one day share the date', () => {
    const other = amendment({ eli: 'DU/2026/1700', changed: ['arti_7'] });
    assert.match(
      note([amendment(), other])!.text,
      /^Brakuje tu zmian w art\. 3 i 7, które obowiązują od 23\.12\.2026\. Żadne/,
    );
  });

  it('counts the amendments when there are three dates', () => {
    const on = (date: string, unit: string) => amendment({ date, changed: [unit] });
    const list = [on('2027-03-01', 'arti_9'), amendment(), on('2027-02-01', 'arti_7')];

    assert.equal(
      note(list)!.text,
      'Brakuje tu 3 nowelizacji. Najwcześniejsza obowiązuje od 23.12.2026. '
        + 'Żadne pytanie w aplikacji nie powołuje się na zmienione artykuły.',
    );
    const before = note(list, [], DAY_BEFORE)!;
    assert.match(before.text, /Najwcześniejsza wejdzie w życie 23\.12\.2026\./);
    assert.match(
      note(list, ['UoBiA art. 7'])!.text,
      /Na zmienione artykuły powołuje się 1 pytanie w aplikacji\.$/,
    );
  });

  it('counts unread amendments with different dates', () => {
    assert.deepEqual(note([amendment(), amendment({ date: '2027-02-01', changed: [] })]), {
      text: 'Brakuje tu 2 nowelizacji. Najwcześniejsza obowiązuje od 23.12.2026.',
      matters: true,
    });
  });

  it('never claims "no question" when the units are unknown', () => {
    // Empty units mean the amendment could not be read, and a bundle older than the code has
    // no such field. One unread amendment also spoils the list from the other.
    for (const units of [[], undefined]) {
      assert.deepEqual(note([amendment({ changed: units })]), {
        text: 'Brakuje tu nowelizacji, która obowiązuje od 23.12.2026.',
        matters: true,
      });
    }
    assert.deepEqual(note([amendment(), amendment({ changed: [] })]), {
      text: 'Brakuje tu 2 nowelizacji, które obowiązują od 23.12.2026.',
      matters: true,
    });
  });

  it('says nothing about dates when one of them is missing', () => {
    const both = note([amendment(), amendment({ date: '' })])!;
    assert.match(both.text, /^Brakuje tu zmian w art\. 3\. Żadne/);
  });

  it('ignores the over-inclusive list the scraper keeps for its own check', () => {
    // DU/2026/902 changes only art. 269b of the Penal Code; `units` also names an article it
    // quotes and a paragraph number that repeats in every article.
    const wide = { ...amendment({ changed: ['arti_7'] }), units: ['arti_3', 'arti_7', 'para_1'] };
    assert.match(note([wide], ['UoBiA art. 3 § 1'])!.text, /^Brakuje tu zmiany w art\. 7,.*Żadne/);
  });

  it('writes a superscript article number as a superscript', () => {
    assert.match(note([amendment({ changed: ['arti_60_1'] })])!.text, /w art\. 60¹,/);
  });
});

describe('questions citing a unit', () => {
  const act = uobia([]);
  const count = (law: string, unit: string) => questionsCiting(act, [unit], [{ law }], [act]);

  it('sees a unit named second in the basis', () => {
    assert.equal(count('UoBiA art. 9 ust. 6 i art. 30 ust. 2', 'arti_30'), 1);
  });

  it('sees an act named second in the basis', () => {
    const penal = { ...uobia([]), slug: 'kodeks-karny', lawPrefix: 'KK', lawDefault: false };
    const law = 'UoBiA - Art. 5, ust. 2 KK - Art. 263, § 2';
    assert.equal(questionsCiting(penal, ['arti_263'], [{ law }], [act, penal]), 1);
  });

  it('does not count another act for one that has no prefix', () => {
    // The Code of Petty Offences ships with an empty `lawPrefix`.
    const petty = { ...uobia([]), slug: 'kodeks-wykroczen', lawPrefix: '', lawDefault: false };
    const questions = [{ law: 'UoBiA - Art. 30' }];
    assert.equal(questionsCiting(petty, ['arti_30'], questions, [act, petty]), 0);
  });

  it('does not take art. 30 for art. 3', () => {
    assert.equal(count('UoBiA art. 30', 'arti_3'), 0);
  });
});

describe('the note in the act text', () => {
  it('stands under the heading of the changed article only', () => {
    const act = uobia([amendment()]);
    const html = withMissingNotes(act.html, act, TODAY);

    assert.equal(html.split('class="nowela"').length, 2);
    assert.ok(
      html.replace(/<[^>]+>/g, '').startsWith(
        'Art. 3.Ten artykuł zmienił się 23.12.2026. Tu widzisz tekst sprzed zmiany. Zmianę '
          + 'znajdziesz w Dz.U. 2026 poz. 1646 ↗, ogłoszonym 8.12.2026.Przepisy',
      ),
    );
  });

  it('before the date, and without a publication date', () => {
    const act = uobia([amendment({ announced: '' })]);
    const html = withMissingNotes(act.html, act, DAY_BEFORE);

    assert.match(html, /Ten artykuł zmieni się 23\.12\.2026\. Tu nie ma jeszcze tej zmiany\./);
    assert.match(html, /1646 ↗<\/span>\.<\/div>/);
  });

  it('leaves the text alone when the unit is not in it or nothing is known', () => {
    for (const units of [['arti_99'], [], undefined]) {
      const act = uobia([amendment({ changed: units })]);
      assert.equal(withMissingNotes(act.html, act, TODAY), act.html);
    }
  });

  it('puts the earlier of two changes on top', () => {
    const later = amendment({ eli: 'DU/2027/5', date: '2027-02-01' });
    for (const list of [[amendment(), later], [later, amendment()]]) {
      const act = uobia(list);
      const html = withMissingNotes(act.html, act, TODAY);
      assert.ok(html.indexOf('zmienił się 23.12.2026') < html.indexOf('zmieni się 1.02.2027'));
      assert.ok(html.includes('zmienił się 23.12.2026') && html.includes('zmieni się 1.02.2027'));
    }
  });

  it('a tap leads to the amending act', () => {
    const act = uobia([amendment()]);
    const message = /postMessage\('([^']+)'\)/.exec(withMissingNotes(act.html, act, TODAY))?.[1];

    assert.equal(parseMissingMessage(message ?? '', act), 'https://example.test/1646.pdf');
    assert.equal(parseMissingMessage('{"type":"przyszle"}', act), null);
    assert.equal(parseMissingMessage('nowelizacja:7', act), null);
    assert.equal(parseMissingMessage('nowelizacja:', act), null);
  });
});
