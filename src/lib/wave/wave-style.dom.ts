// Shares a custom Wave stylesheet among the mounted controls and running effects in a DOM root.
import template from '../vendor/wave-prefix.css.js';

export interface WaveStyleScope {
  prefix: string;
  nonce?: string;
}

interface WaveStyleEntry {
  element: HTMLStyleElement;
  users: number;
}

const stylesByHost = new WeakMap<HTMLElement | ShadowRoot, Map<string, WaveStyleEntry>>();

/** Adapts the class selectors while preserving the target color and the inherited token bridge. */
function getWavePrefixCss(prefix: string) {
  const selector = CSS.escape(prefix);
  const colorProperty = CSS.escape(`--${prefix.replace(/\./g, '')}-color`);

  return template
    .replace(/(\.|" ?)ant-wave(?![\w-])/g, (_match, marker: string) => `${marker}${selector}`)
    .replace('var(--ant-wave-color, var(--ant-color-primary))',
      () => `var(${colorProperty}, var(--ant-wave-color, var(--ant-color-primary)))`);
}

/** Retains the runtime rules until the last control or effect for this prefix and nonce releases them. */
export function retainWaveStyle(node: HTMLElement, { prefix, nonce }: WaveStyleScope) {
  if (prefix === 'ant-wave') {
    return undefined;
  }

  const document = node.ownerDocument;
  const root = node.getRootNode();
  const host = root instanceof ShadowRoot ? root : document.head;
  let entries = stylesByHost.get(host);
  if (!entries) {
    entries = new Map();
    stylesByHost.set(host, entries);
  }

  const key = JSON.stringify([prefix, nonce]);
  let entry = entries.get(key);
  if (!entry) {
    const element = document.createElement('style');
    element.dataset.antWaveStyle = prefix;
    if (nonce !== undefined) {
      element.nonce = nonce;
    }
    element.textContent = getWavePrefixCss(prefix);
    host.append(element);

    entry = { element, users: 0 };
    entries.set(key, entry);
  }

  entry.users++;

  // The effect owns an independent lease so a provider rename cannot stop its transition.
  return () => {
    entry.users--;
    if (entry.users === 0) {
      entry.element.remove();
      entries.delete(key);
    }
  };
}
