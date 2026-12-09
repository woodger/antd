import type { SelectLabelValue } from '@woodger/antd';

interface ModeProfile {
  name: string;
  mode: 'multiple' | 'tags';
  first: string;
  defaultValue?: string | number | SelectLabelValue<string | number>;
  labelInValue?: boolean;
}

export const selectModeOptions = [
  { value: 0, label: 'Zero' },
  { value: '', label: 'Empty' },
  { value: 'bravo', label: 'Bravo' }
];

export const selectModeProfiles: readonly ModeProfile[] = [
  { name: 'default-zero', mode: 'multiple', first: 'Zero', defaultValue: 0 },
  { name: 'selected-empty', mode: 'multiple', first: 'Empty' },
  {
    name: 'labeled-default', mode: 'multiple', first: 'Zero',
    defaultValue: { value: 0, label: 'Authored Zero' }, labelInValue: true
  },
  { name: 'tags', mode: 'tags', first: 'Zero', defaultValue: 0 }
];
