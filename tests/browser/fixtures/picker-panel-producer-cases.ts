export const pickerPanelProducerFamilies = ['date', 'date-range', 'time', 'time-range'] as const;
export type PickerPanelProducerFamily = typeof pickerPanelProducerFamilies[number];
export type PickerPanelOutput = 'origin' | 'wrap' | 'replace' | 'empty';
export type PickerFooterOutput =
  | 'markup' | 'zero' | 'false' | 'true' | 'null' | 'undefined' | 'empty-string' | 'empty-array' | 'nan';

export interface PickerPanelProducerCase {
  id: string;
  family: PickerPanelProducerFamily;
  panel: PickerPanelOutput;
  footer: PickerFooterOutput;
  confirm: boolean;
  lifecycle?: 'ambient' | 'renderer';
}

export const pickerPanelProducerCases: PickerPanelProducerCase[] = [
  ...pickerPanelProducerFamilies.map(family => ({
    id: family + '-wrap', family, panel: 'wrap' as const, footer: 'markup' as const,
    confirm: true, lifecycle: 'ambient' as const
  })),
  { id: 'date-range-swap', family: 'date-range', panel: 'wrap', footer: 'markup',
    confirm: true, lifecycle: 'renderer' },
  ...(['zero', 'false', 'true', 'null', 'undefined', 'empty-string', 'empty-array', 'nan'] as const)
    .map(footer => ({
      id: 'date-footer-' + footer, family: 'date' as const, panel: 'origin' as const, footer, confirm: false
    })),
  { id: 'time-confirm-without-extra', family: 'time', panel: 'origin', footer: 'false', confirm: true },
  { id: 'date-range-replace', family: 'date-range', panel: 'replace', footer: 'markup', confirm: true },
  { id: 'time-range-empty', family: 'time-range', panel: 'empty', footer: 'markup', confirm: true }
];

export const pickerPanelProducerValue = '2025-02-18T14:30:00';
export const pickerPanelProducerClock = '2025-02-21T12:00:00.000Z';
export const pickerPanelProducerViewport = { width: 1160, height: 780 };

/** Reads the panel slots even after closing, when the popup is retained but inert. */
export function readPickerPanelProducer() {
  const panel = document.querySelector('.ant-picker-panel-container');
  const popup = panel?.closest('.ant-picker-dropdown');
  const footer = panel?.querySelector('.ant-picker-footer');
  const extra = footer?.querySelector('.ant-picker-footer-extra');
  const layout = Boolean(panel?.querySelector('.ant-picker-panel-layout'));
  return {
    panel: Boolean(panel),
    shown: Boolean(popup && !popup.classList.contains('ant-picker-dropdown-hidden') && !popup.hasAttribute('hidden')),
    layout,
    marker: panel?.querySelector('[data-panel-producer]')?.textContent?.trim() ?? null,
    replacement: panel && !layout ? panel.textContent?.trim() ?? '' : null,
    footer: Boolean(footer),
    extra: extra?.textContent?.trim() ?? null,
    confirm: Boolean(footer?.querySelector('.ant-picker-ok'))
  };
}

/** Produces the non-markup cases in the source and package fixtures. */
export function pickerFooterScalar(output: PickerFooterOutput) {
  switch (output) {
    case 'zero': return 0;
    case 'false': return false;
    case 'true': return true;
    case 'null': return null;
    case 'empty-string': return '';
    case 'empty-array': return [];
    case 'nan': return Number.NaN;
    default: return undefined;
  }
}
