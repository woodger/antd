import { expect, expectTypeOf, it } from 'vitest';
import type { DropdownProps, TableFilterDropdownOptions, TabsMoreProps } from '@woodger/antd';
import { renderDropdownAnimation } from '../../browser/fixtures/dropdown-animation.server';

it('publishes the animation suffix and defers a closed custom popup on the server', () => {
  expectTypeOf<DropdownProps['animation']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<TableFilterDropdownOptions['animation']>().toEqualTypeOf<DropdownProps['animation']>();
  expectTypeOf<TabsMoreProps['animation']>().toEqualTypeOf<DropdownProps['animation']>();

  const { body } = renderDropdownAnimation('dropdown-priority');

  expect(body).toContain('id="animation-trigger"');
  expect(body).not.toContain('id="animation-editor"');
  expect(body).not.toContain('ant-dropdown-probe-appear');
});
