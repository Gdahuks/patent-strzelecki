import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'vitest';

/**
 * The legal basis under a practice answer reaches 50 dp only while its wrapper is flattened
 * away: accessibility bounds are clipped to the native parent, and a view that has nothing
 * but a margin never becomes one. A background, a border, an id or a layout handler on that
 * wrapper would make it the parent, clip the link back to 18 dp, and nothing would say so
 * except the next Play pre-launch report. Read as text, like `pressableRoles.test.ts`, since
 * the screen pulls in React Native.
 */

const SCREEN = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'app',
  'practice',
  '[mode]',
  '[sets].tsx',
);

describe('the wrapper around the legal basis in practice', () => {
  const source = readFileSync(SCREEN, 'utf8');

  it('carries nothing but a margin', () => {
    assert.match(source, /^ {2}law: \{ marginTop: \d+ \},$/m);
  });

  it('is a bare View with that style and no other props', () => {
    const uses = source.match(/<View\b[^>]*styles\.law\b[^>]*>/g) ?? [];
    assert.deepEqual(uses, ['<View style={styles.law}>']);
  });
});
