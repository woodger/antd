import { expectTypeOf } from 'vitest';
import type {
  AutoComplete, AutoCompleteSemanticInfo, GetProps, Select, SelectPopupAlign, SelectSemanticInfo
} from '@woodger/antd';

type AlignmentKeys = 'placement' | 'popupAlign' | 'builtinPlacements' | 'direction';
type SelectAlignment = Pick<GetProps<typeof Select<string>>, AlignmentKeys>;
type AutoCompleteAlignment = Pick<GetProps<typeof AutoComplete>, AlignmentKeys>;

expectTypeOf<SelectAlignment>().toEqualTypeOf<AutoCompleteAlignment>();
expectTypeOf<SelectAlignment['popupAlign']>().toEqualTypeOf<SelectPopupAlign | undefined>();
expectTypeOf<SelectAlignment['builtinPlacements']>()
  .toEqualTypeOf<Readonly<Record<string, SelectPopupAlign>> | undefined>();
expectTypeOf<Pick<SelectSemanticInfo['props'], AlignmentKeys>>().toEqualTypeOf<SelectAlignment>();
expectTypeOf<Pick<AutoCompleteSemanticInfo['props'], AlignmentKeys>>()
  .toEqualTypeOf<AutoCompleteAlignment>();
expectTypeOf<Extract<'_experimental', keyof SelectPopupAlign>>().toEqualTypeOf<never>();
