import InputNumberView, { inputNumberValueSetter } from './InputNumber.svelte';
import type { InputNumberProps, InputNumberValue } from './input-number.types';

/** Passes the owner's value setter metadata to the Svelte control. */
function renderInputNumber<Value extends InputNumberValue = number>(
  anchor: unknown,
  props: InputNumberProps<Value>
) {
  const hasValueSetter = Reflect.getOwnPropertyDescriptor(props, 'value')?.set !== undefined;
  const inputProps = new Proxy(props, {
    get(target, key) {
      if (key === inputNumberValueSetter) {
        return hasValueSetter;
      }

      return Reflect.get(target, key);
    },
    set(target, key, value) {
      // Accessor-based bindings keep the original props as their receiver.
      return Reflect.set(target, key, value);
    }
  });

  return InputNumberView<Value>(anchor, inputProps);
}

// Preserve the view's generic Svelte instance type and template binding declarations.
const InputNumber = renderInputNumber as typeof InputNumberView;
type InputNumber<Value extends InputNumberValue = number> = InputNumberView<Value>;

export default InputNumber;
