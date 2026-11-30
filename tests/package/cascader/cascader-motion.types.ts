import { expectTypeOf } from 'vitest';
import type { Cascader, CascaderPanelProps, CascaderSemantic, GetProps } from '@woodger/antd';

type Props = GetProps<typeof Cascader>;

expectTypeOf<Props['animation']>().toEqualTypeOf<string | undefined>();
expectTypeOf<Props['transitionName']>().toEqualTypeOf<string | undefined>();
expectTypeOf<Props['choiceTransitionName']>().toEqualTypeOf<string | undefined>();
expectTypeOf<CascaderSemantic['props']['animation']>().toEqualTypeOf<Props['animation']>();
expectTypeOf<CascaderSemantic['props']['transitionName']>().toEqualTypeOf<Props['transitionName']>();
expectTypeOf<CascaderSemantic['props']['choiceTransitionName']>()
  .toEqualTypeOf<Props['choiceTransitionName']>();
expectTypeOf<'transitionName' extends keyof CascaderPanelProps ? true : false>()
  .toEqualTypeOf<false>();
expectTypeOf<'choiceTransitionName' extends keyof CascaderPanelProps ? true : false>()
  .toEqualTypeOf<false>();
