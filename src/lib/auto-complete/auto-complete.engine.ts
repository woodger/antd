// Resolves AutoComplete matches and the keyboard target on the shared Select list.
import { renderContentSearchText } from '../render-content.engine';
import type { SelectDataFields, SelectDataRow, SelectDataValue } from '../select/select-data.types';

/** A native Snippet group label is excluded from search. Other fields follow upstream matching. */
export function autoCompleteMatchesData(
  search: string,
  option: object,
  fields: SelectDataFields,
  group: boolean
) {
  const field = group ? fields.label === 'children' ? 'label' : fields.label : fields.value;
  const value: unknown = Reflect.get(option, field);
  const text = renderContentSearchText(value ?? '', { separator: '', omitSnippets: group });
  return text.toUpperCase().includes(search.toUpperCase());
}

// Wraps around available items and returns -1 when there are no options.
export function autoCompleteNext<Value extends SelectDataValue, Data extends object>(
  entries: readonly SelectDataRow<Value, Data>[],
  current: number,
  offset: number
): number {
  for (let step = 1; step <= entries.length; step++) {
    const index = ((current + offset * step) % entries.length + entries.length) % entries.length;
    if (!entries[index].group && !entries[index].data.disabled) {
      return index;
    }
  }
  return -1;
}
