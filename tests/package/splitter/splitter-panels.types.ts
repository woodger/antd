import { expectTypeOf } from 'vitest';
import type {
  GetProps, GetRef, Splitter, SplitterPanelProps, SplitterProps, SplitterPanel
} from '@woodger/antd';

expectTypeOf<GetProps<typeof Splitter>>().toEqualTypeOf<SplitterProps>();
expectTypeOf<GetProps<typeof SplitterPanel>>().toEqualTypeOf<SplitterPanelProps>();
expectTypeOf<GetRef<typeof Splitter>>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<Splitter>().toEqualTypeOf<ReturnType<typeof Splitter>>();
