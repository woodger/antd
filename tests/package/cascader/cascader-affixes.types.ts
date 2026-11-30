import { expectTypeOf } from 'vitest';
import { Cascader } from '@woodger/antd';
import type {
  CascaderProps, SelectAllowClear, SelectRenderNode, SelectRootComponent, SelectSuffixInfo
} from '@woodger/antd';

expectTypeOf<CascaderProps['suffix']>().toEqualTypeOf<SelectRenderNode<SelectSuffixInfo>>();
expectTypeOf<CascaderProps['allowClear']>().toEqualTypeOf<boolean | SelectAllowClear | undefined>();
expectTypeOf<NonNullable<CascaderProps['components']>['root']>()
  .toEqualTypeOf<SelectRootComponent | undefined>();

Cascader(undefined, {
  options: [{ value: 1, label: 'North' }],
  components: { root: 'button', input: 'textarea' },
  allowClear: { label: 'Erase path' },
  suffix(info) {
    expectTypeOf(info).toEqualTypeOf<SelectSuffixInfo>();
    return info.loading ? 'Loading…' : info.searchValue;
  }
});
