import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'vitest';

import type { Act } from './acts';
import { EXCERPT_AUDIT, excerptFingerprint, lawExcerpt } from './lawExcerpt';
import type { ContentBundle } from './types';

/**
 * Every excerpt that can be built from the real bundle has been checked against its question.
 *
 * The app already stays silent without a current verdict (`approvedExcerpt`), so nothing wrong
 * can reach the screen. What that alone would hide is the opposite: after a content refresh
 * excerpts would vanish one by one with nobody noticing. Red here means: read the listed
 * questions against their provisions and record the verdicts.
 *
 * `LAW_EXCERPTS_DUMP=/path/out.json npx vitest run src/content/lawExcerptAudit.package.test.ts`
 * writes everything needed for that — it is course content, so keep it out of the repository.
 *
 * The test **skips itself** when there's no bundle, like the other `*.package.test.ts`.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIRECTORY = join(ROOT, 'assets/content');
const PRESENT =
  existsSync(join(DIRECTORY, 'acts.json')) && existsSync(join(DIRECTORY, 'content.json'));

const read = <T>(name: string) => JSON.parse(readFileSync(join(DIRECTORY, name), 'utf8')) as T;

function candidates() {
  const acts = read<Act[]>('acts.json');
  return read<ContentBundle>('content.json').questions.flatMap((question) => {
    const lines = question.law
      ? lawExcerpt(question.law, acts, EXCERPT_AUDIT.focus[question.id])
      : null;
    return lines ? [{ question, lines, fingerprint: excerptFingerprint(question, lines) }] : [];
  });
}

describe.skipIf(!PRESENT)('verdicts on the excerpts of the real bundle', () => {
  const { approved, rejected } = EXCERPT_AUDIT;

  it('cover every excerpt in its current form', () => {
    const all = candidates();
    const verdict = (id: string) => approved[id] ?? rejected[id];
    const unread = all.filter(({ question, fingerprint }) => verdict(question.id) !== fingerprint);

    const dump = process.env.LAW_EXCERPTS_DUMP;
    if (dump) {
      assert.ok(relative(ROOT, resolve(dump)).startsWith('..'), 'to treść kursu, zapisz poza repo');
      const rows = all.map((entry) => ({ ...entry, unread: unread.includes(entry) }));
      writeFileSync(dump, JSON.stringify(rows, null, 1));
    }

    assert.deepEqual(unread.map(({ question }) => `${question.id} (${question.law})`), []);
  });

  it('are given once each and only for excerpts that exist', () => {
    const existing = new Set(candidates().map(({ question }) => question.id));
    const ids = [...Object.keys(approved), ...Object.keys(rejected)];

    assert.equal(new Set(ids).size, ids.length, 'the same question is approved and rejected');
    assert.deepEqual(ids.filter((id) => !existing.has(id)), []);
    assert.deepEqual(Object.keys(EXCERPT_AUDIT.focus).filter((id) => !approved[id]), []);
  });
});
