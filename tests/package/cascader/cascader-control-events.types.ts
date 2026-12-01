import type { CascaderPanelProps, CascaderProps, CascaderTriggerInfo } from '@woodger/antd';
import { expectTypeOf } from 'vitest';

expectTypeOf<CascaderProps['onKeyDown']>().toEqualTypeOf<((event: KeyboardEvent) => void) | undefined>();
expectTypeOf<CascaderProps['onKeyUp']>().toEqualTypeOf<((event: KeyboardEvent) => void) | undefined>();
expectTypeOf<CascaderProps['onMouseDown']>().toEqualTypeOf<((event: MouseEvent) => void) | undefined>();
expectTypeOf<CascaderProps['onClick']>().toEqualTypeOf<((event: MouseEvent) => void) | undefined>();
expectTypeOf<CascaderTriggerInfo['onClick']>().toEqualTypeOf<(event?: MouseEvent) => void>();
expectTypeOf<'onKeyDown' extends keyof CascaderPanelProps ? true : false>().toEqualTypeOf<false>();
