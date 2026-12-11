import { expect, expectTypeOf, it } from 'vitest';
import type {
  PopconfirmProps, PopoverProps, RenderEmptyContent, SliderTooltipConfig, TooltipProps
} from '@woodger/antd';
import reference from '../../browser/fixtures/ant-design-popup-body-reference.json' with { type: 'json' };
import { renderPopupBody } from '../../browser/fixtures/popup-body.server';
import { popupBodyServerProfiles, popupBodyServerStates } from '../../browser/popup/popup-body-driver';

it.each(['tooltip-cache', 'popover-cache'] as const)(
  'renders the %s trigger without invoking or mounting its direct body on the server', profile => {
    expectTypeOf<TooltipProps['popup']>()
      .toEqualTypeOf<RenderEmptyContent | { render: () => RenderEmptyContent }>();
    expectTypeOf<PopoverProps['popup']>().toEqualTypeOf<TooltipProps['popup']>();
    expectTypeOf<PopconfirmProps['popup']>().toEqualTypeOf<TooltipProps['popup']>();
    expectTypeOf<SliderTooltipConfig['popup']>().toEqualTypeOf<TooltipProps['popup']>();

    let calls = 0;
    const { body } = renderPopupBody(profile, { onProduce: () => { calls += 1; } });

    expect(calls).toBe(0);
    expect(body).toContain('id="popup-body-trigger"');
    expect(body).not.toContain('data-popup-draft');
    expect(body).not.toContain('default-container');
  }
);

for (const profile of popupBodyServerProfiles) {
  it.each(popupBodyServerStates)(
    `matches ${profile} producer evaluation and body output during %s SSR`, serverState => {
      let calls = 0;
      const { body } = renderPopupBody(profile, { serverState, onProduce: () => { calls += 1; } });

      expect({ calls, mounted: body.includes('DirectSSRToken') })
        .toEqual(reference.server[profile][serverState]);
    }
  );
}
