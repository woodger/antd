import type { ButtonType } from '@woodger/antd';

interface CaptionState {
  id: string;
  last?: string;
  separate?: boolean;
  icon?: boolean;
  loading?: boolean;
  providerSpace?: boolean;
  localSpace?: boolean;
  type?: ButtonType;
}

export const buttonSpacingStates: readonly CaptionState[] = [
  { id: 'single-caption' },
  { id: 'longer', last: '定位' },
  { id: 'restored' },
  { id: 'two-children', separate: true },
  { id: 'single-again' },
  { id: 'with-icon', icon: true },
  { id: 'loading', loading: true },
  { id: 'loading-complete' },
  { id: 'provider-off', providerSpace: false },
  { id: 'local-on', providerSpace: false, localSpace: true },
  { id: 'text', type: 'text' },
  { id: 'link-variant', type: 'link' },
  { id: 'outlined' }
];

export const buttonSpacingProfiles = [
  { id: 'button', prefix: 'ant-btn', link: false },
  { id: 'rtl-link', prefix: 'caption-btn', link: true }
] as const;

/** Reads label text and the CSS applied to its actual rendered glyphs. */
export function readButtonSpacing(root: Element, prefix: string) {
  const first = root.querySelector('[data-spacing-part="first"]');
  const last = root.querySelector('[data-spacing-part="last"]');
  if (!first || !last) throw new Error('Missing caption parts');

  const css = getComputedStyle(first);
  const spacing = Number.parseFloat(css.letterSpacing) || 0;
  const fontSize = Number.parseFloat(css.fontSize);
  return {
    tag: root.localName,
    label: `${first.textContent}${last.textContent}`,
    spaced: root.classList.contains(`${prefix}-two-chinese-chars`),
    spacingEm: Math.round(100 * spacing / fontSize) / 100,
    loading: root.classList.contains(`${prefix}-loading`),
    icon: Boolean(root.querySelector('[data-spacing-icon]'))
  };
}
