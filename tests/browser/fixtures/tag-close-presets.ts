import type { TagConfig, TagProps } from '@woodger/antd';
import reference from './ant-design-tag-close-reference.json';
import { closeProvider } from './close-description-cases';

export interface TagCloseValues extends Pick<
  TagProps, 'closeIcon' | 'closable' | 'href' | 'target' | 'disabled' | 'color'
> {
  closeSnippet?: boolean;
  objectSnippet?: boolean;
  watchAfterClose?: boolean;
}

export interface TagCloseStep {
  kind: 'close' | 'root' | 'key';
  key?: string;
  repeat?: boolean;
  cancelled?: boolean;
}

export interface TagCloseCase extends TagCloseValues {
  name: string;
  provider?: TagConfig & TagCloseValues;
  innerProvider?: TagConfig;
  componentDisabled?: boolean;
  preventClose?: boolean;
  preventClick?: boolean;
  childrenLink?: boolean;
  direction?: 'ltr' | 'rtl';
  patch?: TagCloseValues;
  steps: TagCloseStep[];
}

/** The server and client must use the same close configuration during hydration. */
export function getTagHydrationCase(name: string | null): TagCloseCase {
  if (name === 'close-description') {
    return { name, provider: closeProvider, closable: true, steps: [] };
  }

  const sample = reference.cases.find(entry => entry.name === name);
  if (!sample) {
    throw new Error(`Unknown Tag hydration case: ${name}`);
  }

  // JSON imports widen the recorded step kinds and direction to string.
  return sample as TagCloseCase;
}
