import { getContext, setContext } from 'svelte';
import type { RadioChangeEvent, RadioValue } from './radio.types';

interface RadioGroupContext<Value extends RadioValue = RadioValue> {
  readonly value: Value | undefined;
  readonly defaultValue: Value | undefined;
  readonly name: string;
  readonly formFieldId?: string;
  readonly disabled: boolean;
  readonly required: boolean;
  readonly optionType?: 'default' | 'button';
  readonly block?: boolean;
  register(input: HTMLInputElement, value: Value): () => void;
  prepareSelection(value: Value, event: RadioChangeEvent<Value>): (() => void) | undefined;
}

const groupKey = Symbol('ant-design-radio-group');
const optionTypeKey = Symbol('ant-design-radio-option-type');

export function provideRadioGroup<Value extends RadioValue>(group: RadioGroupContext<Value>) {
  setContext(groupKey, group);
}

export function useRadioGroup(): RadioGroupContext | undefined {
  return getContext(groupKey);
}

/** Isolates radio Table from the field RadioGroup, inside of which the table is located. */
export function isolateRadioContext() {
  setContext(groupKey, undefined);
  setContext(optionTypeKey, undefined);
}

export function provideRadioOptionType(value: 'button') {
  setContext(optionTypeKey, value);
}

export function useRadioOptionType(): 'button' | undefined {
  return getContext(optionTypeKey);
}
