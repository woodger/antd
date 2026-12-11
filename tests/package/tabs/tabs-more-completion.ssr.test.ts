import { expect, expectTypeOf, it } from 'vitest';
import type { TabsMoreProps } from '@woodger/antd';
import { renderTabsMoreCompletion } from '../../browser/fixtures/tabs-more-completion.server';

it('publishes the delegated settings and keeps the initial callback in the browser', () => {
  expectTypeOf<TabsMoreProps['focusDelay']>().toEqualTypeOf<number | undefined>();
  expectTypeOf<TabsMoreProps['blurDelay']>().toEqualTypeOf<number | undefined>();
  expectTypeOf<TabsMoreProps['defaultPopupVisible']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<TabsMoreProps['afterOpenChange']>()
    .toEqualTypeOf<((open: boolean) => void) | undefined>();

  const { body } = renderTabsMoreCompletion('trigger-default');

  expect(body).toContain('id="tabs-more-completion-tabs-more"');
  expect(body).toContain('id="tabs-more-completion-events" hidden="">[]</output>');
  expect(body).not.toContain('id="tabs-more-completion-body"');
});
