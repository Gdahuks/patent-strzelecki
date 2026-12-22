import assert from 'node:assert/strict';
import { describe, it } from 'vitest';

import type { Act } from './acts';
import {
  type ExcerptLine,
  approvedExcerpt,
  excerptFingerprint,
  excerptPreview,
  lawExcerpt,
} from './lawExcerpt';

/** A unit as the bundle ships it: heading, then the inner block with text and sub-units. */
function unit(kind: string, id: string, heading: string, inner: string): string {
  return (
    `<div class="unit unit_${kind}" data-id="${kind}_${id}"><h3>${heading}</h3>` +
    `<div class="unit-inner">${inner}</div></div>`
  );
}
const text = (value: string) => `<div class="pro-text">${value}</div>`;
const point = (id: string, value: string) => unit('pint', id, `${id})`, text(value));

function act(html: string, refs: string[]): Act[] {
  return [
    {
      slug: 'uobia',
      short: 'UoBiA',
      lawPrefix: 'UoBiA',
      lawNames: [],
      lawDefault: true,
      eli: '',
      title: '',
      status: '',
      changed: '',
      html,
      url: '',
      sources: [],
      amendments: [],
      documents: [],
      index: refs.map((ref) => ({ ref, title: ref, kind: 'arti', hint: '' })),
    },
  ];
}

/** Lines in one readable form: indentation, label, text, and `*` on the cited ones. */
function shown(lines: ExcerptLine[] | null): string[] | null {
  return (
    lines?.map(
      (line) =>
        `${line.cited ? '*' : ' '}${'  '.repeat(line.depth)}${line.label ? `${line.label} ` : ''}${line.text}`,
    ) ?? null
  );
}

const PERMIT = act(
  unit(
    'arti',
    '11',
    'Art. 11.',
    text('Pozwolenia nie wymaga się w przypadku:') +
      point('1', 'gromadzenia broni;') +
      point('2', 'używania broni;') +
      point('3', 'posiadania broni pneumatycznej.'),
  ),
  ['arti_11'],
);

describe('context around a cited unit', () => {
  it('puts the opening sentence in front of a point and marks what was skipped', () => {
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 11, pkt 3', PERMIT)), [
      ' Pozwolenia nie wymaga się w przypadku:',
      '   […]',
      '*  3) posiadania broni pneumatycznej.',
    ]);
  });

  it('marks nothing as skipped before the first point', () => {
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 11, pkt 1', PERMIT)), [
      ' Pozwolenia nie wymaga się w przypadku:',
      '*  1) gromadzenia broni;',
      '   […]',
    ]);
  });

  it('narrows a whole article down to the point the audit names', () => {
    assert.deepEqual(
      lawExcerpt('UoBiA - Art. 11', PERMIT, 'pint_3'),
      lawExcerpt('UoBiA - Art. 11, pkt 3', PERMIT),
    );
    assert.equal(lawExcerpt('UoBiA - Art. 11', PERMIT, 'pint_9'), null);
  });

  it('gives a whole unit with everything below it when that is what the basis names', () => {
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 11', PERMIT)), [
      '*Pozwolenia nie wymaga się w przypadku:',
      '*  1) gromadzenia broni;',
      '*  2) używania broni;',
      '*  3) posiadania broni pneumatycznej.',
    ]);
  });

  it('carries the end of the sentence that stands after the list', () => {
    const acts = act(
      unit(
        'arti',
        '51',
        'Art. 51.',
        unit(
          'pass',
          '3',
          '3.',
          text('Kto posiada broń, nie mając przy sobie:') +
            point('1', 'legitymacji,') +
            point('2', 'świadectwa,') +
            point('3', 'karty,') +
            text('podlega karze grzywny.'),
        ),
      ),
      ['arti_51'],
    );
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 51, ust. 3, pkt 2', acts)), [
      ' 3. Kto posiada broń, nie mając przy sobie:',
      '   […]',
      '*  2) świadectwa,',
      '   […]',
      ' podlega karze grzywny.',
    ]);
  });

  it('collects the opening of every level above a letter', () => {
    const acts = act(
      unit(
        'arti',
        '10',
        'Art. 10.',
        unit('pass', '3', '3.', text('Co innego.')) +
          unit(
            'pass',
            '4',
            '4.',
            text('Pozwolenie uprawnia do posiadania:') +
              unit('pint', '1', '1)', text('do celów ochrony:') + unit('lett', 'a', 'a)', text('pistoletów,'))),
          ),
      ),
      ['arti_10'],
    );
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 10, ust. 4, pkt 1, lit. a', acts)), [
      ' 4. Pozwolenie uprawnia do posiadania:',
      '   1) do celów ochrony:',
      '*    a) pistoletów,',
    ]);
  });

  it('marks the rest of nested lists as skipped once, not once per level', () => {
    const letters = unit('lett', 'a', 'a)', text('pistoletów,')) + unit('lett', 'b', 'b)', text('gazu;'));
    const points = unit('pint', '1', '1)', text('do ochrony:') + letters) + point('2', 'do sportu.');
    const acts = act(unit('arti', '10', 'Art. 10.', text('Uprawnia do:') + points), ['arti_10']);
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 10, pkt 1, lit. a', acts)), [
      ' Uprawnia do:',
      '   1) do ochrony:',
      '*    a) pistoletów,',
      '     […]',
    ]);
  });

  it('reads the registry markup of a regulation, with its line breaks', () => {
    const acts = act(
      `<div class="unit unit_para pro-text false" data-bookmark="_002_z1_p5" data-id="para_5">
<h3 class="pro-none"><b class="b">§ 5.</b></h3>
<div class="unit-inner">
<div class="unit unit_pass pro-text false" data-bookmark="_002_z1_p5_1" data-id="pass_1">
<h3 class="pro-align-padding-right">1.</h3>
<div class="unit-inner">
<div class="pro-text" data-template="xText">Broń przechowuje się
                        w urządzeniach.
                     </div>
</div>
</div>
</div>
</div>`,
      ['para_5'],
    );
    assert.deepEqual(shown(lawExcerpt('UoBiA - § 5, ust. 1', acts)), [
      '*1. Broń przechowuje się w urządzeniach.',
    ]);
  });

  it('puts the paragraphs of a whole article side by side', () => {
    const acts = act(
      unit(
        'arti',
        '25',
        'Art. 25.',
        unit('para', '1', '§ 1.', text('Nie popełnia przestępstwa.')) +
          unit('para', '2', '§ 2.', text('W razie przekroczenia granic.')),
      ),
      ['arti_25'],
    );
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 25', acts)), [
      '*§ 1. Nie popełnia przestępstwa.',
      '*§ 2. W razie przekroczenia granic.',
    ]);
  });

  it('keeps the dashes of a unit as separate lines', () => {
    const acts = act(
      unit(
        'arti',
        '1',
        'Art. 1.',
        `${text('Skazanym za przestępstwo:')}<ul class="enum">` +
          `<li>${text('– przeciwko życiu,')}</li><li>${text('– w komunikacji.')}</li></ul>`,
      ),
      ['arti_1'],
    );
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 1', acts)), [
      '*Skazanym za przestępstwo:',
      '*  – przeciwko życiu,',
      '*  – w komunikacji.',
    ]);
  });
});

describe('a penalty stated in the unit before', () => {
  const penal = (first: string) =>
    act(
      unit(
        'arti',
        '51',
        'Art. 51.',
        first +
          unit('pass', '2', '2.', text('Tej samej karze podlega, kto:') + point('1', 'nie rejestruje broni;') + point('2', 'gubi broń.')),
      ),
      ['arti_51'],
    );
  const FIRST = unit('pass', '1', '1.', text('Kto zbywa broń, podlega karze aresztu.'));

  it('comes along with a point', () => {
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 51, ust. 2, pkt 2', penal(FIRST))), [
      ' 1. Kto zbywa broń, podlega karze aresztu.',
      ' 2. Tej samej karze podlega, kto:',
      '   […]',
      '*  2) gubi broń.',
    ]);
  });

  it('comes along with the whole paragraph', () => {
    assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 51, ust. 2', penal(FIRST)))?.slice(0, 2), [
      ' 1. Kto zbywa broń, podlega karze aresztu.',
      '*2. Tej samej karze podlega, kto:',
    ]);
  });

  it('gives nothing when there is no unit before to read it from', () => {
    assert.equal(lawExcerpt('UoBiA - Art. 51, ust. 2, pkt 2', penal('')), null);
  });
});

describe('no excerpt rather than a misleading one', () => {
  it('a step the act does not have', () => {
    // The link stops at the deepest unit it finds; an excerpt of that unit would be a
    // different provision than the one cited.
    assert.equal(lawExcerpt('UoBiA - Art. 11, pkt 9', PERMIT), null);
    assert.equal(lawExcerpt('UoBiA - Art. 11, ust. 1', PERMIT), null);
  });

  it('a point that sits one level deeper than the basis says', () => {
    const acts = act(
      unit('arti', '4', 'Art. 4.', unit('pass', '1', '1.', text('Bronią jest:') + point('1', 'pistolet.'))),
      ['arti_4'],
    );
    assert.equal(lawExcerpt('UoBiA - Art. 4, pkt 1', acts), null);
  });

  it('a basis naming more than one provision', () => {
    const lists = ['pkt 1 i pkt 2', 'pkt 1-3', 'pkt 1 i 2', 'pkt 1,2', 'pkt 1 lub 2'];
    for (const list of lists) {
      const law = `UoBiA - Art. 11, ${list}`;
      assert.equal(lawExcerpt(law, PERMIT), null, law);
    }
    assert.equal(lawExcerpt('UoBiA - Art. 11, pkt 1 i art. 30 ust. 2', PERMIT), null);
  });

  it('a basis naming more than one letter', () => {
    const letters = unit('lett', 'a', 'a)', text('pistoletów,')) + unit('lett', 'b', 'b)', text('gazu.'));
    const acts = act(
      unit('arti', '10', 'Art. 10.', text('Uprawnia do:') + unit('pint', '1', '1)', text('broni:') + letters)),
      ['arti_10'],
    );
    const cite = (list: string) => lawExcerpt(`UoBiA - Art. 10, pkt 1, ${list}`, acts);
    assert.ok(cite('lit. a'), 'a single letter is quoted');
    for (const list of ['lit. a i b', 'lit. a, b', 'lit. a lub b']) assert.equal(cite(list), null, list);
  });

  it('two units under the same identifier', () => {
    const acts = act(
      unit('arti', '4', 'Art. 4.', text('Bronią jest:') + point('1', 'pistolet;') + point('1', 'rewolwer.')),
      ['arti_4'],
    );
    assert.equal(lawExcerpt('UoBiA - Art. 4, pkt 1', acts), null);
  });

  it('a provision that only refers to another one', () => {
    const acts = act(
      unit('arti', '18', 'Art. 18.', unit('pass', '2', '2.', text('Przepisy ust. 1 stosuje się odpowiednio.'))),
      ['arti_18'],
    );
    assert.equal(lawExcerpt('UoBiA - Art. 18, ust. 2', acts), null);
  });

  it('a wording that is about to change, also in the opening sentence', () => {
    const wording = '<span class="wersja wersja-do" data-od="2028-05-19" data-poz="0">Bronią jest:</span>';
    const acts = act(unit('arti', '4', 'Art. 4.', text(wording) + point('1', 'pistolet.')), ['arti_4']);
    assert.equal(lawExcerpt('UoBiA - Art. 4, pkt 1', acts), null);
  });

  it('a superscript, which plain text would turn into another number', () => {
    const acts = act(unit('arti', '4', 'Art. 4.', text('Po godzinie 14<sup>00</sup>.')), ['arti_4']);
    assert.equal(lawExcerpt('UoBiA - Art. 4', acts), null);
  });

  it('a basis with no act or no unit', () => {
    assert.equal(lawExcerpt('', PERMIT), null);
    assert.equal(lawExcerpt('UoBiA', PERMIT), null);
    assert.equal(lawExcerpt('Charakterystyka', PERMIT), null);
  });
});

it('drops a footnote mark, which would read as a point number', () => {
  const note = '<abbr class="skrot przypis" data-term="Przypis 1" data-def="a > b"><sup>1)</sup></abbr>';
  const acts = act(unit('arti', '4', 'Art. 4.', text(`Minister${note}, określi &amp; ogłosi\n   zasady.`)), ['arti_4']);
  assert.deepEqual(shown(lawExcerpt('UoBiA - Art. 4', acts)), ['*Minister, określi & ogłosi zasady.']);
});

describe('preview of a long excerpt', () => {
  const line = (length: number, cited = true): ExcerptLine => ({ label: '', text: 'x'.repeat(length), depth: 0, cited });

  it('a short one is shown whole', () => {
    const lines = [line(300), line(300)];
    assert.deepEqual(excerptPreview(lines), lines);
  });

  it('a long one stops at a line boundary', () => {
    const lines = [line(200), line(200), line(200), line(200)];
    assert.equal(excerptPreview(lines).length, 2);
  });

  it('never stops at an opening sentence', () => {
    const lines = [{ ...line(400), text: `${'x'.repeat(400)}:` }, line(100), line(200)];
    assert.equal(excerptPreview(lines).length, 2);
  });

  it('never stops before the cited unit', () => {
    const lines = [line(400, false), line(100, false), line(200), line(200)];
    assert.equal(excerptPreview(lines).length, 3);
  });
});

describe('fingerprint', () => {
  const question = {
    question: 'Pytanie?',
    law: 'UoBiA - Art. 11, pkt 3',
    options: [
      { id: 'a', text: 'tak' },
      { id: 'b', text: 'nie' },
    ],
    correctId: 'a',
  };
  const lines = lawExcerpt(question.law, PERMIT)!;
  const base = excerptFingerprint(question, lines);

  it('is stable, also when the answers arrive in another order', () => {
    const reversed = { ...question, options: [...question.options].reverse() };
    assert.equal(excerptFingerprint(reversed, lines), base);
  });

  it('changes with the question, an answer, the correct one, the basis and the provision', () => {
    const variants = [
      excerptFingerprint({ ...question, question: 'Inne?' }, lines),
      excerptFingerprint({ ...question, options: [question.options[0], { id: 'b', text: 'może' }] }, lines),
      excerptFingerprint({ ...question, correctId: 'b' }, lines),
      excerptFingerprint({ ...question, law: 'UoBiA - Art. 11' }, lines),
      excerptFingerprint(question, lines.map((line) => ({ ...line, text: `${line.text}!` }))),
    ];
    assert.equal(new Set([base, ...variants]).size, 6);
  });

  it('lets an excerpt through only while the verdict matches', () => {
    const asked = { id: 'q', ...question };
    const verdicts = { approved: { q: base }, rejected: {}, focus: {} };

    assert.deepEqual(approvedExcerpt(asked, PERMIT, verdicts), lines);
    assert.equal(approvedExcerpt({ ...asked, question: 'Inne?' }, PERMIT, verdicts), null);
    const refused = { approved: {}, rejected: { q: base }, focus: {} };
    assert.equal(approvedExcerpt(asked, PERMIT, refused), null);
    assert.equal(approvedExcerpt(asked, PERMIT, { approved: {}, rejected: {}, focus: {} }), null);
  });
});
