import { expectTypeOf } from 'vitest';
import { Cascader, CascaderPanel } from '@woodger/antd';
import type {
  CascaderAutoProps, CascaderOption, CascaderPanelAutoProps, CascaderPanelProps,
  CascaderPath, CascaderProps, CascaderValue, GetProps
} from '@woodger/antd';

type Region = { value: number; code: string; label: string; children?: readonly Region[]; };
type District = { code: number | null; caption: string; nodes?: readonly District[]; };
type NullableOption = { value: number | null; label: string; };
declare const regions: readonly Region[];
declare const districts: readonly District[];
declare const nullable: readonly NullableOption[];
declare const nullableOptions: readonly CascaderOption<number | null>[];
declare const broadOptions: readonly CascaderOption[];
declare const field: string;

Cascader(undefined, {
  options: regions,
  onChange(value, selected) {
    expectTypeOf(value).toEqualTypeOf<readonly number[] | undefined>();
    expectTypeOf(selected).toEqualTypeOf<(Region | undefined)[] | undefined>();
  }
});
Cascader(undefined, {
  options: regions,
  // @ts-expect-error The canonical numeric field rejects text.
  value: ['west']
});
Cascader(undefined, {
  options: regions,
  fieldNames: { value: '' },
  defaultValue: [17],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<CascaderPath<number> | undefined>();
  }
});

Cascader(undefined, {
  options: districts,
  fieldNames: { value: 'code', label: 'caption', children: 'nodes' },
  value: [null, 17],
  onChange(value, selected) {
    expectTypeOf(value).toEqualTypeOf<readonly (number | null)[] | undefined>();
    expectTypeOf(selected).toEqualTypeOf<(District | undefined)[] | undefined>();
  }
});
Cascader(undefined, {
  options: districts,
  fieldNames: { value: 'code' },
  // @ts-expect-error The selected alias rejects text despite allowing null.
  defaultValue: ['west']
});

Cascader.Panel(undefined, {
  options: regions,
  fieldNames: { value: 'code' },
  multiple: true,
  defaultValue: [['west']],
  onChange(value, selected) {
    expectTypeOf(value).toEqualTypeOf<readonly (readonly string[])[]>();
    expectTypeOf(selected).toEqualTypeOf<(Region | undefined)[][]>();
  }
});
CascaderPanel(undefined, {
  options: regions,
  fieldNames: { value: 'code' },
  multiple: true,
  // @ts-expect-error The explicit string field takes precedence over the numeric default.
  value: [[17]]
});
CascaderPanel(undefined, {
  options: nullable,
  defaultValue: [null],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<readonly (number | null)[] | undefined>();
  }
});
CascaderPanel(undefined, {
  options: nullableOptions,
  fieldNames: { value: 'value' },
  defaultValue: [null],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<CascaderPath<number | null> | undefined>();
  }
});

Cascader(undefined, {
  options: regions,
  fieldNames: { value: field },
  value: ['retained', 31],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<CascaderPath | undefined>();
  }
});
Cascader(undefined, {
  options: broadOptions,
  value: ['retained', 31],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<CascaderPath | undefined>();
  }
});

expectTypeOf<CascaderPath>().toEqualTypeOf<readonly (string | number)[]>();
expectTypeOf<CascaderOption['value']>().toEqualTypeOf<string | number | undefined>();
expectTypeOf<CascaderProps<Region>['value']>().toEqualTypeOf<CascaderPath | undefined>();
expectTypeOf<GetProps<typeof Cascader.Panel<Region, true>>>()
  .toEqualTypeOf<CascaderPanelProps<Region, true>>();
expectTypeOf<GetProps<typeof Cascader<Region, true, 'code'>>>()
  .toEqualTypeOf<CascaderProps<Region, true, 'code'>>();

const single = {
  options: districts,
  fieldNames: { value: 'code' },
  defaultValue: [17, null],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<CascaderPath<number | null> | undefined>();
  }
} satisfies CascaderAutoProps<District, 'code'>;

const multiple = {
  options: regions,
  fieldNames: { value: 'code' },
  multiple: true,
  defaultValue: [['west']],
  onChange(value) {
    expectTypeOf(value).toEqualTypeOf<CascaderValue<true, string>>();
  }
} satisfies CascaderPanelAutoProps<Region, 'code'>;

Cascader(undefined, single);
Cascader.Panel(undefined, multiple);
