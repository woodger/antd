// Exercises Card's tab size defaults and the precedence of an explicit override.
import type { CardProps, ComponentSize } from '@woodger/antd';

export interface CardTabSizeCase {
  id: string;
  componentSize?: ComponentSize;
  props: Pick<CardProps, 'size' | 'tabProps'>;
}

export const cardTabSizeItems = [
  { key: 'alpha', label: 'Alpha' },
  { key: 'beta', label: 'Beta' }
];

export const cardTabSizeCases = [
  { id: 'default', props: {} },
  { id: 'undefined', props: { tabProps: { size: undefined } } },
  { id: 'small', props: { size: 'small', tabProps: {} } },
  { id: 'small-undefined', props: { size: 'small', tabProps: { size: undefined } } },
  {
    id: 'provider-undefined',
    componentSize: 'large',
    props: { size: 'small', tabProps: { size: undefined } }
  },
  {
    id: 'provider-omitted',
    componentSize: 'large',
    props: { size: 'small', tabProps: {} }
  },
  { id: 'medium-override', props: { size: 'small', tabProps: { size: 'medium' } } },
  { id: 'large-override', props: { size: 'small', tabProps: { size: 'large' } } }
] as const satisfies readonly CardTabSizeCase[];

/** Reads the public modifier when the Tabs heading exists in the server render. */
export function readCardTabSize(html: string) {
  const classes = /class="([^"]*\bant-card-head-tabs\b[^"]*)"/.exec(html)?.[1];
  if (classes === undefined) {
    throw new Error('Missing the Card Tabs heading');
  }

  return classes.split(/\s+/).find(name => /^ant-tabs-(small|large)$/.test(name)) ?? null;
}
