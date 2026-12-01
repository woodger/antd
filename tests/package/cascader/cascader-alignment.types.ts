import { expectTypeOf } from 'vitest';
import type {
  Cascader, CascaderOption, CascaderPanelProps, CascaderPopupAlign, CascaderSemantic, GetProps
} from '@woodger/antd';

type Props = GetProps<typeof Cascader<CascaderOption, false>>;

expectTypeOf<Props['popupAlign']>().toEqualTypeOf<CascaderPopupAlign | undefined>();
expectTypeOf<Props['builtinPlacements']>()
  .toEqualTypeOf<Readonly<Record<string, CascaderPopupAlign>> | undefined>();
expectTypeOf<CascaderSemantic['props']['popupAlign']>().toEqualTypeOf<Props['popupAlign']>();
expectTypeOf<CascaderSemantic['props']['builtinPlacements']>()
  .toEqualTypeOf<Props['builtinPlacements']>();
expectTypeOf<'popupAlign' extends keyof CascaderPanelProps ? true : false>().toEqualTypeOf<false>();
