import type { Component, ComponentProps, createContext } from 'svelte';
import { expectTypeOf } from 'vitest';
import type {
  Breakpoint, Button, GetProp, GetProps, GetRef, Grid, GridBreakpoint, GridScreenMap, Input,
  InputOTP, InputPassword, InputSearch, Select, Slider, SliderProps, TextArea, Tooltip, TooltipRef,
  InputSearchProps, TextAreaProps, InputPasswordProps, InputOTPProps
} from '@woodger/antd';

type Callback = (count: number) => 'done';
type Props = { readonly count?: 0 | null; select?: Callback | false };
type Context = ReturnType<typeof createContext<Props>>;
type NumericSelect = typeof Select<number, 'multiple'>;
type RangeSlider = typeof Slider<true>;

expectTypeOf<GetProps<Props>>().toEqualTypeOf<Props>();
expectTypeOf<GetProps<Context>>().toEqualTypeOf<Props>();
expectTypeOf<GetProps<Readonly<Context>>>().toEqualTypeOf<Props>();
expectTypeOf<GetProps<ReturnType<typeof createContext<string | null>>>>()
  .toEqualTypeOf<string | null>();
expectTypeOf<GetProps<typeof Input>>().toEqualTypeOf<ComponentProps<typeof Input>>();
expectTypeOf<GetProps<typeof Select>>().toEqualTypeOf<ComponentProps<typeof Select>>();
expectTypeOf<GetProps<RangeSlider>>().toEqualTypeOf<SliderProps<true>>();

expectTypeOf<GetProp<Context, 'count'>>().toEqualTypeOf<0>();
expectTypeOf<GetProp<Props, 'select'>>().toEqualTypeOf<Callback | false>();
expectTypeOf<GetProp<Props, 'select', 'Return'>>().toEqualTypeOf<'done'>();
expectTypeOf<GetProp<Props, 'select', 'Default' | 'Return'>>()
  .toEqualTypeOf<Callback | false | 'done'>();
expectTypeOf<GetProp<Props, 'count', 'Return'>>().toBeNever();
expectTypeOf<GetProp<NumericSelect, 'value'>>().toEqualTypeOf<number[]>();
expectTypeOf<GetProp<RangeSlider, 'onChange'>>().toEqualTypeOf<(value: number[]) => void>();

type InputExports = {
  focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all' }): void;
  blur(): void;
  select(): void;
  setSelectionRange(start: number, end: number, direction?: 'forward' | 'backward' | 'none'): void;
};
type ButtonElement = HTMLButtonElement | HTMLAnchorElement;

expectTypeOf<GetRef<typeof Tooltip>>().toEqualTypeOf<TooltipRef>();
expectTypeOf<GetRef<typeof Input>>().toEqualTypeOf<InputExports>();
expectTypeOf<Extract<keyof typeof Input, 'OTP' | 'Password' | 'Search' | 'TextArea'>>().toBeNever();
expectTypeOf<Input>().toEqualTypeOf<ReturnType<typeof Input>>();
expectTypeOf<GetProps<typeof InputOTP>>().toEqualTypeOf<InputOTPProps>();
expectTypeOf<GetProps<typeof InputPassword>>().toEqualTypeOf<InputPasswordProps>();
expectTypeOf<GetProps<typeof InputSearch>>().toEqualTypeOf<InputSearchProps>();
expectTypeOf<GetProps<typeof TextArea>>().toEqualTypeOf<TextAreaProps>();
expectTypeOf<GetRef<typeof Button<'/settings'>>>().toEqualTypeOf<ButtonElement>();
expectTypeOf<GetRef<typeof Tooltip | typeof Button<'/settings'>>>()
  .toEqualTypeOf<TooltipRef | ButtonElement>();
expectTypeOf<GetRef<Component<{ id: string }>>>().toBeNever();

expectTypeOf<Breakpoint>().toEqualTypeOf<'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'xxxl'>();
expectTypeOf<Breakpoint>().toEqualTypeOf<GridBreakpoint>();
expectTypeOf<Parameters<typeof Grid.useBreakpoint>>().toEqualTypeOf<[]>();
expectTypeOf<ReturnType<typeof Grid.useBreakpoint>>().toEqualTypeOf<Readonly<GridScreenMap>>();

// @ts-expect-error The selected key must belong to the resolved props.
export type UnknownProp = GetProp<typeof Input, 'missingProp'>;
// @ts-expect-error Only the published extraction modes are accepted.
export type UnknownMode = GetProp<Props, 'select', 'Arguments'>;
// @ts-expect-error Ref extraction requires a component declaration.
export type NonComponentRef = GetRef<Props>;
