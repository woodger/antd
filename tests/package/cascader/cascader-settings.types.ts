import { expectTypeOf } from 'vitest';
import { Cascader } from '@woodger/antd';
import type { CascaderPanelProps, CascaderProps } from '@woodger/antd';

expectTypeOf<CascaderProps['maxCount']>().toEqualTypeOf<number | undefined>();
expectTypeOf<CascaderProps['maxLength']>().toEqualTypeOf<number | undefined>();
expectTypeOf<CascaderProps['showScrollBar']>().toEqualTypeOf<boolean | 'optional' | undefined>();
expectTypeOf<CascaderProps['popupStyle']>().toEqualTypeOf<CascaderProps['style']>();
expectTypeOf<'maxCount' extends keyof CascaderPanelProps ? true : false>().toEqualTypeOf<false>();

Cascader(undefined, {
  multiple: true,
  options: [{ value: 'north', label: 'North' }],
  maxCount: 1,
  maxLength: 2,
  showScrollBar: 'optional',
  popupStyle: { zIndex: 12 },
  styles: ({ props }) => {
    expectTypeOf(props.maxCount).toEqualTypeOf<number | undefined>();
    expectTypeOf(props.maxLength).toEqualTypeOf<number | undefined>();
    expectTypeOf(props.showScrollBar).toEqualTypeOf<boolean | 'optional' | undefined>();
    expectTypeOf(props.popupStyle).toEqualTypeOf<CascaderProps['popupStyle']>();
    return {};
  }
});
