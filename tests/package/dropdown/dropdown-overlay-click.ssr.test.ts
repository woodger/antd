import type { DropdownProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/DropdownOverlayClickFixture.svelte';
import reference from '../../browser/fixtures/ant-design-dropdown-overlay-click-reference.json';
import registry from '../../porting-registry';

it('exposes a native Dropdown click handler and renders on the server without routing events', () => {
  expectTypeOf<DropdownProps['onOverlayClick']>()
    .toEqualTypeOf<((event: MouseEvent) => void) | undefined>();

  const { body } = render(Fixture, { props: { profile: 'local' } });
  expect(body).toContain('>Outer</button>');
  expect(body).toMatch(/id="overlay-click-events"[^>]*>\[\]<\/output>/);
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});
