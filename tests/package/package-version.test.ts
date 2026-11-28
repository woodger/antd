import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { version } from '@woodger/antd';

it('exports the installed release version at the package entry point', () => {
  const manifestPath = new URL('../../package.json', import.meta.url);
  const manifestText = readFileSync(manifestPath, 'utf8');
  const manifest: unknown = JSON.parse(manifestText);

  expect(manifest).toHaveProperty('version', version);
});
