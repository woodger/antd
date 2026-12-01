// Defines the search text TreeSelect after entering, paste and Enter. Breaking affects the opening
// of the list. Ant Design 6.6.8 / @rc-component/select 1.10.1; MIT, vendor/LICENSE.rc-select.
import { splitSelectTokens } from '../select/select-token.engine';
import type { SelectTokenSeparators } from '../select/select.types';

/** TreeSelect tokenization affects search and visibility; it does not select nodes. */
export type TreeSelectTokenSeparators = SelectTokenSeparators;

export {
  restoreSelectPastedText as treeSelectPastedSearch,
  selectUsesNewlineTokens as treeSelectTokenWithEnter
} from '../select/select-token.engine';

// Cleans the result when partitioned and informs whether a onSearch notification is required.
export function treeSelectTokenSearch(text: string, options: {
  previousSearch: string;
  separators?: TreeSelectTokenSeparators;
  composing?: boolean;
  fromTyping?: boolean;
}) {
  const { previousSearch, separators, composing, fromTyping = true } = options;
  // rc-tree-select consumes maxCount and does not forward it to BaseSelect search.
  const words = composing ? null : splitSelectTokens(text, separators);
  const split = words !== null;
  const search = split ? '' : text;
  return { search, notifySearch: search !== previousSearch, split,
    open: split ? false : text && fromTyping ? true : undefined };
}
