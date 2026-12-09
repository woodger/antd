import type {
  CheckableTagGroupProps,
  CheckableTagOption,
  CheckableTagValue,
  TagConfig,
  ThemeConfig
} from '@woodger/antd';

export interface TagGroupValues {
  options?: (CheckableTagValue | CheckableTagOption)[];
  value?: CheckableTagValue | CheckableTagValue[] | null;
  defaultValue?: CheckableTagValue | CheckableTagValue[] | null;
  multiple?: boolean;
  disabled?: boolean;
  class?: string;
  rootClassName?: string;
  style?: string;
  classNames?: { root?: string; item?: string; };
  styles?: { root?: string; item?: string; };
  functions?: boolean;
  uncontrolled?: boolean;
}

export interface TagGroupCase extends TagGroupValues {
  name: string;
  provider?: TagConfig;
  contextFunctions?: boolean;
  componentDisabled?: boolean;
  direction?: 'ltr' | 'rtl';
  token?: ThemeConfig['token'];
  dark?: boolean;
  compact?: boolean;
  rich?: boolean;
  accept?: boolean;
  patch?: TagGroupValues;
  steps?: ({ click: number; } | { space: number; } | { patch: boolean; })[];
  snapshots: unknown[];
}

export type TagGroupSelection = CheckableTagGroupProps['value'];

interface ModeOption {
  value: CheckableTagValue;
  label: string;
}

interface TagGroupModeProfile {
  name: string;
  initial: ModeOption;
  addition: ModeOption;
  others?: readonly ModeOption[];
}

export const tagGroupModeProfiles: readonly TagGroupModeProfile[] = [
  {
    name: 'text',
    initial: { value: 'AB', label: 'AB' },
    addition: { value: 'C', label: 'C' },
    others: [{ value: 'A', label: 'A' }, { value: 'B', label: 'B' }]
  },
  {
    name: 'zero',
    initial: { value: 0, label: 'Zero' },
    addition: { value: 8, label: 'Eight' }
  },
  {
    name: 'number',
    initial: { value: 7, label: 'Seven' },
    addition: { value: 8, label: 'Eight' }
  },
  {
    name: 'empty',
    initial: { value: '', label: 'Empty key' },
    addition: { value: 'next', label: 'Next key' }
  }
];

/** Keeps item order and labels identical in the raw source and native mode-switch fixtures. */
export function tagGroupModeOptions(profile: TagGroupModeProfile): ModeOption[] {
  return [profile.initial, ...(profile.others ?? []), profile.addition];
}
