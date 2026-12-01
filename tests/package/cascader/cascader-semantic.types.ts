import { expectTypeOf } from 'vitest';
import { Cascader } from '@woodger/antd';
import type {
  CascaderConfig, CascaderFieldNames, CascaderOption, CascaderPath, CascaderProps,
  CascaderSearchConfig, CascaderSemantic, CascaderSemanticInfo, CascaderSemanticValue, CascaderStyles,
  SelectInputComponent
} from '@woodger/antd';

type District = { value: string; code: number | null; caption: string; };
type Region = { value: number; slug: string; label: string; };
declare const districts: readonly District[];
declare const regions: readonly Region[];

const districtClasses: CascaderSemanticValue<string, CascaderSemanticInfo<District, false, 'code'>> =
  ({ props }) => ({ root: props.options?.[0]?.caption });

Cascader(undefined, {
  options: districts, fieldNames: { value: 'code' }, classNames: districtClasses
});

Cascader(undefined, {
  options: districts,
  fieldNames: { value: 'code', label: 'caption' },
  value: [0, null],
  classNames({ props }) {
    expectTypeOf(props.options?.[0]?.caption).toEqualTypeOf<string | undefined>();
    expectTypeOf(props.options?.[0]?.code).toEqualTypeOf<number | null | undefined>();
    expectTypeOf(props.value).toEqualTypeOf<CascaderPath<number | null> | undefined>();
    expectTypeOf(props.fieldNames).toEqualTypeOf<CascaderFieldNames<'code'> | undefined>();
    expectTypeOf(props.showSearch).toEqualTypeOf<boolean | CascaderSearchConfig<District> | undefined>();
    expectTypeOf(props).toExtend<CascaderSemantic['props']>();
    return { root: props.options?.[0]?.caption };
  },
  styles({ props }) {
    expectTypeOf(props.defaultValue).toEqualTypeOf<CascaderPath<number | null> | undefined>();
    expectTypeOf(props.onChange).toEqualTypeOf<CascaderProps<District, false, 'code'>['onChange']>();
    return { root: { '--district': props.options?.[0]?.code } };
  }
});

Cascader(undefined, {
  options: regions,
  fieldNames: { value: 'slug' },
  multiple: true,
  value: [['zero']],
  styles({ props }) {
    expectTypeOf(props.multiple).toEqualTypeOf<true | undefined>();
    expectTypeOf(props.value).toEqualTypeOf<readonly CascaderPath<string>[] | undefined>();
    expectTypeOf(props.onChange).toEqualTypeOf<CascaderProps<Region, true, 'slug'>['onChange']>();
    // @ts-expect-error Multiple mode with an aliased key requires an array of string paths.
    const scalar: typeof props.value = [17];
    void scalar;
    return { popup: { root: { '--region': props.options?.[0]?.slug } } };
  }
});

Cascader<{ value: 0; label: string; }, false, 'value', HTMLTextAreaElement>(undefined, {
  components: { input: 'textarea' },
  classNames({ props }) {
    expectTypeOf(props.components?.input)
      .toEqualTypeOf<SelectInputComponent<HTMLTextAreaElement> | undefined>();
    expectTypeOf(props.value).toEqualTypeOf<CascaderPath<0> | undefined>();
    expectTypeOf(props.nativeElement).toBeUnknown();
    expectTypeOf(props.inputElement).toBeUnknown();
    return {};
  }
});

const sharedClasses: CascaderSemanticValue<string> = ({ props }) => {
  expectTypeOf(props.options?.[0]).toEqualTypeOf<CascaderOption<string | number | null> | undefined>();
  expectTypeOf(props.fieldNames).toBeUnknown();
  return { root: props.disabled ? 'disabled' : 'enabled' };
};
const sharedStyles: CascaderStyles = ({ props }) => ({ root: { padding: props.disabled ? 0 : 4 } });
const provider: CascaderConfig = { classNames: sharedClasses, styles: sharedStyles };

Cascader(undefined, {
  options: regions,
  multiple: true,
  fieldNames: { value: 'slug' },
  classNames: provider.classNames,
  styles: provider.styles
});
