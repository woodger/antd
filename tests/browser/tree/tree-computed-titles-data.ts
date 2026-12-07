// Даёт общий формат для подписей, где пустые значения и авторское содержимое различаются.
import type { TreeSelectLabel, TreeSelectLabeledValue, TreeSelectValue } from '@woodger/antd';

export const computedTitleProfiles = ['tree', 'plain', 'labeled', 'single'] as const;
export type ComputedTitleProfile = typeof computedTitleProfiles[number];
export const computedTitleViewport = { width: 1200, height: 760 };

/** Сохраняет null, undefined, false и 0 в измеряемой форме. */
export function readComputedLabel(label: TreeSelectLabel): unknown {
  if (label === undefined) {
    return { kind: 'undefined' };
  }
  if (typeof label === 'function') {
    return { kind: 'glyph' };
  }
  if (label === null || typeof label === 'string' || typeof label === 'number'
    || typeof label === 'boolean') {
    return label;
  }

  return label.map(readComputedLabel);
}

/** Считывает значения и подписи при labelInValue. */
export function readComputedRecords(records: readonly TreeSelectLabeledValue[]) {
  return records.map(record => ({ value: record.value, label: readComputedLabel(record.label) }));
}

/** Считывает одно значение или массив значений из публичного onChange. */
export function readComputedValue(value: TreeSelectValue): unknown {
  if (value == null || typeof value === 'string' || typeof value === 'number') {
    return value ?? null;
  }
  if ('value' in value) {
    return { value: value.value, label: readComputedLabel(value.label) };
  }

  return value.map(readComputedValue);
}

/** Сверяет SSR-панель Tree, состав скрытых тегов и отметку авторского символа. */
export function readComputedTitleMarkup(body: string, profile: ComputedTitleProfile) {
  const html = body.replace(/<!--[\s\S]*?-->/g, '');
  const summary = /data-computed-summary="([^"]*)"/.exec(html)?.[1];
  const titles = [...html.matchAll(/class="ant-tree-title[^"]*"[^>]*>([\s\S]*?)<\/span>/g)]
    .map(match => match[1].replace(/<[^>]*>/g, '').trim());
  const glyphs = [...html.matchAll(/data-computed-glyph="([^"]+)"/g)].map(match => match[1]);
  const input = /<input\b(?=[^>]*aria-label="Computed selection")[^>]*>/.exec(html)?.[0];
  const inputValue = input && /\bvalue="([^"]*)"/.exec(input)?.[1];
  const content = /class="ant-select-content\b[^"]*"[^>]*>([^<]*)/.exec(html)?.[1].trim();
  return {
    summary: summary ? JSON.parse(summary.replaceAll('&quot;', '"')) : null,
    titles,
    glyphs,
    single: profile === 'single' ? inputValue || content || '' : null
  };
}
