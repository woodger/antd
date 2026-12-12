// Record public callback order and object sharing without serializing the trigger or the popup.
interface SemanticInput {
  props: object;
}

export interface SemanticCall {
  callback: string;
  info: number;
  props: number;
  fields: string[];
}

/** Track one overlay instance across provider-only and locally configured renders. */
export function createOverlaySemanticProbe() {
  const ids = new WeakMap<object, number>();
  let next = 0;
  const calls: SemanticCall[] = [];

  /** Give shared references the same index, without keeping old renders alive. */
  function identity(value: object) {
    const previous = ids.get(value);
    if (previous !== undefined) return previous;

    const id = next++;
    ids.set(value, id);
    return id;
  }

  /** Distinguish absent fields from explicit undefined values and installed callbacks. */
  function record(callback: string, input: SemanticInput) {
    const { props } = input;
    const fields = Object.keys(props)
      .filter(key => key === 'classNames' || key === 'styles' || key === 'arrow')
      .sort()
      .map(key => `${key}:${typeof Reflect.get(props, key)}`);

    calls.push({ callback, info: identity(input), props: identity(props), fields });
  }

  /** Use the same two slots at each level, with distinct names in the trace. */
  function layer(name: string) {
    return {
      /** Record the input before the style callbacks run. */
      classNames(input: SemanticInput) {
        record(name + '.classNames', input);
        return { root: 'semantic-' + name };
      },
      /** Observe whether the corresponding class callback already received this object. */
      styles(input: SemanticInput) {
        record(name + '.styles', input);
        return { root: { opacity: 0.9 } };
      }
    };
  }

  return { calls, provider: layer('provider'), local: layer('local') };
}
