// Builds the Cascader index and selection. A full path identifies a node. Values missing from
// current options are stored separately from checked. Based on rc-cascader 1.22.0 under MIT. See
// vendor/LICENSE.rc-cascader.
import { renderContentSearchText } from '../render-content.engine';
import type { RenderEmptyContent } from '../types';
import type {
  CascaderContent,
  CascaderFieldNames,
  CascaderInternalPath,
  CascaderOptionData,
  CascaderPathSegment,
  CascaderSearchConfig,
  CascaderSlots,
  CascaderStrategy,
  CascaderStyleSlots
} from './cascader.types';
import { inlineStyleText } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import { buildTreeEntities, conductTreeCheck } from '../tree/tree.engine';
import type { TreeDataNode } from '../tree/tree.types';

export const CASCADER_SHOW_PARENT = 'SHOW_PARENT';
export const CASCADER_SHOW_CHILD = 'SHOW_CHILD';

/** undefined uses the Ant icon. An allowClear object is passed to rc-select without inheritance. */
export function cascaderClearIcon(
  allowClear: boolean | { clearIcon?: CascaderContent; },
  context: CascaderContent | undefined
): CascaderContent | undefined {
  if (allowClear && typeof allowClear === 'object') {
    return allowClear.clearIcon || '×';
  }
  return context === undefined ? undefined : context || '×';
}

// Resolves each field name independently. Missing or empty names use defaults.
export function cascaderFields(fields?: CascaderFieldNames): Required<CascaderFieldNames> {
  return {
    label: fields?.label || 'label',
    value: fields?.value || 'value',
    children: fields?.children || 'children'
  };
}

// Includes the type and boundaries of each segment when identifying a path.
export function cascaderPathKey(path: CascaderInternalPath): string {
  const segments = path.map(value => [typeof value, String(value)]);
  return JSON.stringify(segments);
}

// Preserves the rc-cascader string exposed by tag snippets and data-path-key.
function cascaderPathValue(path: CascaderInternalPath): string {
  return path.join('__RC_CASCADER_SPLIT__');
}

// Normalizes a single path and a list of paths for traversal. An empty selection yields an empty list.
export function cascaderRawValues(
  value: CascaderInternalPath | readonly CascaderInternalPath[] | undefined
): CascaderInternalPath[] {
  if (!value?.length) {
    return [];
  }
  return Array.isArray(value[0]) ? [...value] as CascaderInternalPath[] : [value as CascaderInternalPath];
}

// Reads children from the field configured by the caller.
export function cascaderChildren<OptionType extends CascaderOptionData>(
  option: OptionType,
  fields: Required<CascaderFieldNames>
): readonly OptionType[] | undefined {
  return option[fields.children] as readonly OptionType[] | undefined;
}

// Gives explicit isLeaf precedence over the presence of children, including lazy loading.
export function cascaderLeaf(
  option: CascaderOptionData,
  fields: Required<CascaderFieldNames>
): boolean {
  return option.isLeaf ?? !cascaderChildren(option, fields)?.length;
}

// Resolves the node at each path level. After a missing branch, subsequent levels remain undefined.
export function cascaderPathOptions<OptionType extends CascaderOptionData>(
  path: CascaderInternalPath,
  options: readonly OptionType[],
  fields: Required<CascaderFieldNames>
): (OptionType | undefined)[] {
  let list: readonly OptionType[] | undefined = options;
  return path.map(value => {
    const option: OptionType | undefined = list?.find(option => option[fields.value] === value);
    list = option ? cascaderChildren(option, fields) : undefined;
    return option;
  });
}

// Builds the path index and check tree in one traversal using identical keys in both.
export function cascaderIndex<OptionType extends CascaderOptionData>(
  options: readonly OptionType[],
  fields: Required<CascaderFieldNames>
) {
  const paths = new Map<string, { path: CascaderPathSegment[]; options: OptionType[]; }>();
  type CheckNode = TreeDataNode & { pathValue: string; };

  // Registers the path before visiting descendants and copies node selection flags into the check tree.
  function walk(list: readonly OptionType[], parents: OptionType[]): CheckNode[] {
    return list.map(option => {
      const nodes = [...parents, option];
      const path = nodes.map(node => node[fields.value] as CascaderPathSegment);
      const key = cascaderPathKey(path);
      paths.set(key, { path, options: nodes });
      return {
        key,
        pathValue: cascaderPathValue(path),
        disabled: option.disabled,
        disableCheckbox: option.disableCheckbox,
        checkable: option.checkable as boolean | undefined,
        children: walk(cascaderChildren(option, fields) ?? [], nodes)
      };
    });
  }

  const tree = buildTreeEntities(walk(options, []));
  const entriesByValue = new Map<string, typeof tree.ordered>();
  const collidingValues = new Set<string>();
  for (const entry of tree.ordered) {
    const value = entry.node.pathValue;
    const group = entriesByValue.get(value);
    if (group) {
      group.push(entry);
      collidingValues.add(value);
    }
    else {
      entriesByValue.set(value, [entry]);
    }
  }

  // Keep the upstream object-key order for conduction, including integer keys for root paths.
  tree.ordered = Object.values(Object.fromEntries(entriesByValue)).flat();
  return { paths, tree, collidingValues };
}

export type CascaderIndex = ReturnType<typeof cascaderIndex>;

// Separates paths absent from options and runs conduction only for multiple selection.
export function cascaderChecks(
  paths: readonly CascaderInternalPath[],
  multiple: boolean,
  options: readonly CascaderOptionData[],
  fields: Required<CascaderFieldNames>,
  index: CascaderIndex
) {
  const missing: CascaderInternalPath[] = [];
  const existing: string[] = [];
  for (const path of paths) {
    if (cascaderPathOptions(path, options, fields).every(Boolean)) {
      existing.push(cascaderPathKey(path));
    }
    else {
      missing.push(path);
    }
  }
  const checks = multiple && paths.length
    ? conductTreeCheck(existing, index.tree)
    : { checked: existing, halfChecked: [] };
  return { checked: checks.checked.map(String), half: checks.halfChecked.map(String), missing };
}

// Filters checked by ancestry, honoring SHOW_CHILD and disabled boundaries.
export function cascaderStrategy(
  checked: readonly string[],
  strategy: CascaderStrategy,
  index: CascaderIndex
): string[] {
  const keys = new Set(checked);
  return checked.filter(key => {
    const entry = index.tree.entities.get(key);
    if (!entry || entry.node.disabled) {
      return true;
    }
    if (strategy === CASCADER_SHOW_CHILD) {
      return !entry.children.some(child => Boolean(child.key) && keys.has(String(child.key)));
    }
    return !entry.parent || entry.parent.node.disabled || !keys.has(String(entry.parent.key));
  });
}

// Converts tree checked state to paths using only the selected display strategy.
export function cascaderCheckedPaths(
  checked: readonly string[],
  strategy: CascaderStrategy,
  index: CascaderIndex
): CascaderInternalPath[] {
  const visibleKeys = cascaderStrategy(checked, strategy, index);
  return visibleKeys.map(readPath);

  // Rule 2: Valid checked values come from the same index as paths. Preserve the original entry
  // access if this input contract is violated.
  function readPath(key: string): CascaderInternalPath {
    const entry = index.paths.get(key);
    return entry!.path;
  }
}

// Recalculates conduction after selection or removes a path that was already missing.
export function toggleCascader(
  path: CascaderInternalPath,
  checks: ReturnType<typeof cascaderChecks>,
  strategy: CascaderStrategy,
  index: CascaderIndex
): CascaderInternalPath[] {
  const key = cascaderPathKey(path);
  const checked = checks.checked.includes(key);
  if (!checked && checks.missing.some(path => cascaderPathKey(path) === key)) {
    return [
      ...checks.missing.filter(path => cascaderPathKey(path) !== key),
      ...cascaderCheckedPaths(checks.checked, strategy, index)
    ];
  }

  const keys = checked ? checks.checked.filter(value => value !== key) : [...checks.checked, key];
  const next = conductTreeCheck(keys, index.tree, checked ? checks.half : undefined);
  const checkedKeys = next.checked.map(String);
  return [...checks.missing, ...cascaderCheckedPaths(checkedKeys, strategy, index)];
}

// Prepares selected path labels. Missing nodes use the original value, and snippets are retained
// as-is.
export function cascaderDisplay<OptionType extends CascaderOptionData>(
  paths: readonly CascaderInternalPath[],
  options: readonly OptionType[],
  fields: Required<CascaderFieldNames>,
  multiple: boolean
) {
  return paths.map(path => {
    const nodes = cascaderPathOptions(path, options, fields);
    const labels = nodes.map(
      (node, index) => (node?.[fields.label] ?? path[index]) as CascaderContent
    );
    const shown = multiple ? labels.slice(-1) : labels;
    const text = shown.every(label => typeof label === 'string' || typeof label === 'number')
      ? shown.join(' / ')
      : undefined;
    return {
      key: cascaderPathKey(path),
      pathValue: cascaderPathValue(path),
      path,
      options: nodes,
      labels,
      shown,
      text,
      disabled: Boolean(nodes.at(-1)?.disabled)
    };
  });
}

export interface CascaderRow<OptionType extends CascaderOptionData = CascaderOptionData> {
  key: string;
  pathValue: string;
  path: CascaderPathSegment[];
  options: OptionType[];
  option: OptionType;
  disabled: boolean;
  leaf: boolean;
  /** A plain path or a producer result, including an explicitly empty result. */
  searchLabel?: RenderEmptyContent;
}

// Builds search rows in option traversal order. With sort, applies the limit after sorting.
export function searchCascader<OptionType extends CascaderOptionData>(
  search: string,
  options: readonly OptionType[],
  fields: Required<CascaderFieldNames>,
  showSearch: false | CascaderSearchConfig<OptionType>,
  includeParents: boolean,
  prefixCls = 'ant-cascader'
): CascaderRow<OptionType>[] {
  if (!search) {
    return [];
  }
  const config: CascaderSearchConfig<OptionType> = showSearch || {};
  const limit = config.limit ?? 50;
  const renderer = config.render;
  const producer = typeof renderer === 'object' ? renderer : undefined;
  const renderFields = {
    label: fields.label,
    value: fields.value,
    key: fields.value,
    children: fields.children
  };
  const rows: CascaderRow<OptionType>[] = [];
  // The default filter matches labels case-insensitively.
  const filter = config.filter ?? ((text: string, path: OptionType[]) => path.some(
    option => {
      const value = renderContentSearchText(option[fields.label]);
      return value.toLowerCase().includes(text.toLowerCase());
    }
  ));
  // Traverses branches with inherited disabled state. Without sorting, traversal can stop as soon
  // as it reaches the limit.
  function walk(list: readonly OptionType[], parents: OptionType[], parentDisabled: boolean) {
    for (const option of list) {
      if (!config.sort && limit !== false && limit > 0 && rows.length >= limit) {
        return;
      }
      const pathOptions = [...parents, option];
      const children = cascaderChildren(option, fields);
      const disabled = parentDisabled || Boolean(option.disabled);
      if ((!children?.length || includeParents)
        && filter(search, pathOptions, { label: fields.label })) {
        const searchLabel = producer?.render(search, pathOptions, prefixCls, renderFields);
        const path = pathOptions.map(node => node[fields.value] as CascaderPathSegment);
        const row: CascaderRow<OptionType> = {
          key: cascaderPathKey(path),
          pathValue: cascaderPathValue(path),
          path,
          options: pathOptions,
          option,
          disabled,
          leaf: option.isLeaf ?? true
        };
        if (!showSearch) {
          // Without Ant Design's highlighter, rc-cascader joins the raw path labels.
          const labels = pathOptions.map(node => node[fields.label]);
          row.searchLabel = renderContentSearchText(labels, { separator: ' / ' });
        }
        else if (producer) {
          row.searchLabel = searchLabel;
        }
        rows.push(row);
      }
      if (children) walk(children, pathOptions, disabled);
    }
  }
  walk(options, [], false);
  if (config.sort) {
    // Rule 2: Each comparison reads sort from the original config.
    rows.sort((first, second) => config.sort!(first.options, second.options, search, fields));
  }
  return limit !== false && limit > 0 ? rows.slice(0, limit) : rows;
}

// Builds successive columns along the active path through the end of the existing branch.
export function cascaderColumns<OptionType extends CascaderOptionData>(
  options: readonly OptionType[],
  active: CascaderInternalPath,
  fields: Required<CascaderFieldNames>
): CascaderRow<OptionType>[][] {
  const columns: CascaderRow<OptionType>[][] = [];
  let nodes: OptionType[] = [];
  let list = options;
  for (let depth = 0; list.length; depth++) {
    const rows = list.map(option => {
      const pathOptions = [...nodes, option];
      const path = pathOptions.map(node => node[fields.value] as CascaderPathSegment);
      return {
        key: cascaderPathKey(path),
        pathValue: cascaderPathValue(path),
        path,
        options: pathOptions,
        option,
        disabled: Boolean(option.disabled),
        leaf: cascaderLeaf(option, fields)
      };
    });
    columns.push(rows);
    if (depth >= active.length) break;
    const row = rows.find(row => row.option[fields.value] === active[depth]);
    if (!row) break;
    nodes = row.options;
    list = cascaderChildren(row.option, fields) ?? [];
  }
  return columns;
}

/** Resolves the deepest available segment while keeping the active path through option updates. */
export function cascaderActiveRow<OptionType extends CascaderOptionData>(
  columns: readonly (readonly CascaderRow<OptionType>[])[],
  active: CascaderInternalPath,
  searchKey?: string | null
): CascaderRow<OptionType> | undefined {
  if (searchKey !== undefined) {
    return columns[0]?.find(row => row.key === searchKey);
  }

  for (let length = Math.min(active.length, columns.length); length > 0; length--) {
    const key = cascaderPathKey(active.slice(0, length));
    const row = columns[length - 1]?.find(item => item.key === key);
    if (row) {
      return row;
    }
  }
}

/** rc-cascader keyboard handling uses one search column. Arrow keys skip disabled items. */
export function navigateCascader(
  columns: readonly (readonly CascaderRow[])[],
  active: CascaderInternalPath,
  key: string,
  rtl: boolean,
  searchKey?: string | null
): { path?: CascaderPathSegment[]; searchRow?: CascaderRow; close?: boolean; } {
  const searching = searchKey !== undefined;
  const selected = cascaderActiveRow(columns, active, searchKey);
  const depth = searching || !selected ? 0 : selected.path.length - 1;
  const rows = columns[depth] ?? [];
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const offset = key === 'ArrowDown' ? 1 : -1;
    let position = selected ? rows.indexOf(selected) : offset < 0 ? rows.length : -1;
    for (let count = 0; count < rows.length; count++) {
      position = (position + offset + rows.length) % rows.length;
      const row = rows[position];
      if (!row.disabled) {
        return searching ? { searchRow: row } : { path: row.path };
      }
    }
  }
  if (!searching) {
    const previous = key === 'Backspace' || key === (rtl ? 'ArrowRight' : 'ArrowLeft');
    if (previous) {
      return selected && selected.path.length > 1
        ? { path: selected.path.slice(0, -1) }
        : { close: true };
    }
    if (key === (rtl ? 'ArrowLeft' : 'ArrowRight') && selected) {
      const child = columns[depth + 1]?.find(row => !row.disabled);
      if (child) {
        return { path: child.path };
      }
    }
  }
  return {};
}

// Marks non-overlapping matches while preserving the original label text and case.
export function cascaderHighlight(label: string | number, search: string) {
  const text = String(label);
  if (!search) {
    return [{ text, match: false }];
  }
  const lower = text.toLowerCase();
  const term = search.toLowerCase();
  const parts: { text: string; match: boolean; }[] = [];
  let position = 0;
  for (;;) {
    const next = lower.indexOf(term, position);
    if (next < 0) break;
    parts.push({ text: text.slice(position, next), match: false });
    parts.push({ text: text.slice(next, next + term.length), match: true });
    position = next + term.length;
  }
  parts.push({ text: text.slice(position), match: false });
  return parts;
}

// Merges class or style layers separately for each control and popup part.
export function mergeCascaderSlots(
  values: (CascaderSlots<string> | undefined)[],
  separator: string
) {
  // Joins nonempty layers in input order and omits an empty result.
  const join = (parts: (string | undefined)[]) =>
    parts.filter(Boolean).join(separator) || undefined;
  // Normalizes the popup string shorthand to the root slot value.
  const popup = (value: CascaderSlots<string> | undefined) =>
    typeof value?.popup === 'string' ? { root: value.popup } : value?.popup;
  return {
    root: join(values.map(value => value?.root)),
    prefix: join(values.map(value => value?.prefix)),
    suffix: join(values.map(value => value?.suffix)),
    input: join(values.map(value => value?.input)),
    placeholder: join(values.map(value => value?.placeholder)),
    content: join(values.map(value => value?.content)),
    item: join(values.map(value => value?.item)),
    itemContent: join(values.map(value => value?.itemContent)),
    itemRemove: join(values.map(value => value?.itemRemove)),
    popup: {
      root: join(values.map(value => popup(value)?.root)),
      list: join(values.map(value => popup(value)?.list)),
      listItem: join(values.map(value => popup(value)?.listItem))
    }
  };
}

/** Merges flat CSS properties and preserves the source's independent popup slot replacement. */
export function mergeCascaderStyles(
  context: CascaderStyleSlots | undefined,
  contextRoot: CSSStyle | undefined,
  local: CascaderStyleSlots | undefined,
  localRoot: CSSStyle | undefined
) {
  const parts = [
    'prefix', 'suffix', 'input', 'placeholder', 'content', 'item', 'itemContent', 'itemRemove'
  ] as const;
  const styles: Partial<Record<typeof parts[number], string>> = {};
  for (const part of parts) {
    styles[part] = inlineStyleText(context?.[part], local?.[part]) || undefined;
  }

  const inheritedPopup = typeof context?.popup === 'string'
    ? { root: context.popup } : context?.popup;
  const localPopup = typeof local?.popup === 'string' ? { root: local.popup } : local?.popup;

  /** Retains CSS text cascades and applies the source replacement for object slots. */
  function popupStyle(part: 'root' | 'list' | 'listItem') {
    const inherited = inheritedPopup?.[part];
    const authored = localPopup?.[part];
    const clearsObject = authored === undefined && typeof inherited === 'object'
      && localPopup && Object.hasOwn(localPopup, part);
    if (typeof authored === 'object' || clearsObject) {
      return inlineStyleText(authored) || undefined;
    }

    return inlineStyleText(inherited, authored) || undefined;
  }

  return {
    ...styles,
    root: inlineStyleText(context?.root, contextRoot, local?.root, localRoot) || undefined,
    popup: { root: popupStyle('root'), list: popupStyle('list'), listItem: popupStyle('listItem') }
  };
}
