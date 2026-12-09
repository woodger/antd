import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  Tooltip, type AvatarGroupMax, type FloatButtonProps, type FormTooltipProps, type MenuTooltip,
  type PopconfirmProps, type PopoverProps, type RateProps, type SliderTooltipConfig,
  type TableSorterTooltipProps, type TooltipProps, type TooltipTrigger, type TypographyEllipsisConfig
} from '@woodger/antd';
import { renderDirectAction } from '../../browser/fixtures/direct-action.server';

it('publishes the direct action on the supported tooltip and popover owners', () => {
  type Action = TooltipTrigger | readonly TooltipTrigger[] | undefined;
  type MenuOptions = Exclude<MenuTooltip, false>;
  type RateTooltip = NonNullable<RateProps['tooltips']>[number];
  type RateOptions = Exclude<RateTooltip, string>;
  type FloatOptions = Extract<FloatButtonProps['tooltip'], { action?: unknown }>;
  type EllipsisOptions = Extract<TypographyEllipsisConfig['tooltip'], { action?: unknown }>;

  expectTypeOf<TooltipProps['action']>().toEqualTypeOf<Action>();
  expectTypeOf<PopoverProps['action']>().toEqualTypeOf<Action>();
  expectTypeOf<PopconfirmProps['action']>().toEqualTypeOf<Action>();
  expectTypeOf<SliderTooltipConfig['action']>().toEqualTypeOf<Action>();
  expectTypeOf<EllipsisOptions['action']>().toEqualTypeOf<Action>();
  expectTypeOf<NonNullable<AvatarGroupMax['popover']>['action']>().toEqualTypeOf<Action>();
  expectTypeOf<RateOptions['action']>().toEqualTypeOf<Action>();
  expectTypeOf<FloatOptions['action']>().toEqualTypeOf<Action>();
  expectTypeOf<FormTooltipProps['action']>().toEqualTypeOf<Action>();
  expectTypeOf<MenuOptions['action']>().toEqualTypeOf<Action>();
  expectTypeOf<TableSorterTooltipProps['action']>().toEqualTypeOf<Action>();

  const { body } = renderDirectAction('popover-click');

  expect(body).toContain('id="direct-action-trigger"');
  expect(body).not.toMatch(/\saction=/);
});

it.each([
  ['omitted', {}, false], ['reset', { action: undefined }, true], ['empty', { action: [] }, true]
] as const)('passes %s action and the authored trigger to semantic callbacks in SSR', (_, options, own) => {
  const seen: object[] = [];
  const children = createRawSnippet(() => ({ render: () => '<button type="button">Trigger</button>' }));

  const { body } = render(Tooltip, { props: {
    ...options,
    children,
    title: 'Hint',
    trigger: 'click',
    classNames: ({ props }) => {
      seen.push({ trigger: props.trigger, own: Object.hasOwn(props, 'action'), action: props.action });
      return { root: 'semantic-hint' };
    },
    onOpenChange: () => { throw new Error('An SSR render should not request visibility'); }
  } });

  expect(body).toContain('>Trigger</button>');
  expect(body).toContain('semantic-hint');
  expect(body).not.toMatch(/\saction=/);
  expect(seen).toContainEqual({ trigger: 'click', own, action: 'action' in options ? options.action : undefined });
});
