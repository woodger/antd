import type { DropdownProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/DropdownOpenCompletionFixture.svelte';
import reference from '../../browser/fixtures/ant-design-dropdown-open-completion-reference.json';
import registry from '../../porting-registry';

it('exposes the completion callback and defers reporting open until the browser mounts', () => {
  expectTypeOf<DropdownProps['afterOpenChange']>()
    .toEqualTypeOf<((open: boolean) => void) | undefined>();

  const { body } = render(Fixture, { props: { profile: 'initially-open' } });
  expect(body).toContain('id="completion-trigger"');
  expect(body).not.toContain('id="completion-content"');
  expect(body).toMatch(/id="completion-events"[^>]*>\[\]<\/output>/);
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});
