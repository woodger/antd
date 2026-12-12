/** Ant Design 6.6.8 / rc-select 1.10.1; MIT, vendor/LICENSE.ant-design and vendor/LICENSE.rc-select. */
import type { RenderEmptyContent } from '../types';
import type {
  SelectAllowClear, SelectMenuItemIconInfo, SelectRenderNode, SelectSuffixInfo, SelectTagRemoveIcon
} from './select-icons.types';

type SearchIconConfig = boolean | { searchIcon?: RenderEmptyContent };
type IconDefinition<Info> = { producer: true; value: (info: Info) => RenderEmptyContent }
  | { producer: false; value: RenderEmptyContent };

export interface SelectSuffixInput {
  suffix?: SelectRenderNode<SelectSuffixInfo>;
  suffixIcon?: RenderEmptyContent;
  loadingIcon?: RenderEmptyContent;
  showSearch?: SearchIconConfig;
  context?: {
    suffixIcon?: RenderEmptyContent;
    loadingIcon?: RenderEmptyContent;
    showSearch?: SearchIconConfig;
  };
  info: SelectSuffixInfo;
  hasFeedback?: boolean;
}

export interface SelectSuffixDefaults {
  down: RenderEmptyContent;
  search: RenderEmptyContent;
  loading: RenderEmptyContent;
}

export interface SelectSuffixResolution {
  content: RenderEmptyContent;
  appendFeedback: boolean;
  /** Root show-arrow depends on nullish, and Affix depends on the truth. */
  hasSuffix: boolean;
  visible: boolean;
}

export interface SelectIconResolution {
  content: RenderEmptyContent;
  /** Only undefined-result TransBtn creates an internal fallback span. */
  fallback: boolean;
}

export interface SelectMenuIconResolution extends SelectIconResolution {
  visible: boolean;
}

export interface SelectClearInput {
  allowClear?: boolean | SelectAllowClear | null;
  contextAllowClear?: boolean | SelectAllowClear | null;
  combobox?: boolean;
  disabled?: boolean;
  displayCount: number;
  searchValue: string;
}

export interface SelectClearResolution {
  visible: boolean;
  content: RenderEmptyContent;
  label: string;
}

// Preserve explicit falsy overrides when resolving icon precedence.
function firstDefined<Content>(...values: Content[]): Content | undefined {
  return values.find(value => value !== undefined);
}

// Choose the search affordance from the current input state.
function searchIcon(config: SearchIconConfig | undefined): RenderEmptyContent {
  if (config === false) {
    return null;
  }
  return typeof config === 'object' ? config.searchIcon : undefined;
}

// Keep icon producers distinct from static content until rendering.
function iconDefinition<Info>(
  own: SelectRenderNode<Info>,
  context: SelectRenderNode<Info>,
  fallback: RenderEmptyContent
): IconDefinition<Info> {
  const value = own !== undefined ? own : context;
  if (value === undefined) {
    return { producer: false, value: fallback };
  }
  return typeof value === 'function' ? { producer: true, value } : { producer: false, value };
}

/** Resolves the authored suffix without substituting fallback icons for its return value. */
export function resolveSelectSuffixOverride(
  suffix: NonNullable<SelectRenderNode<SelectSuffixInfo>>,
  info: SelectSuffixInfo
): SelectSuffixResolution {
  const content = typeof suffix === 'function' ? suffix({
    searchValue: info.searchValue,
    open: info.open,
    focused: info.focused,
    showSearch: info.showSearch,
    loading: info.loading
  }) : suffix;
  return resolveSelectSuffixContent(content);
}

/** BaseSelect adds show-arrow for any nonnullish result, while Affix needs truthy content. */
export function resolveSelectSuffixContent(content: RenderEmptyContent): SelectSuffixResolution {
  return {
    content,
    appendFeedback: false,
    hasSuffix: content !== null && content !== undefined,
    visible: Boolean(content)
  };
}

// Resolve the suffix from the configured content and current interaction state.
export function resolveSelectSuffix(
  input: SelectSuffixInput,
  defaults: SelectSuffixDefaults
): SelectSuffixResolution {
  const raw = input.suffix;
  if (raw !== null && raw !== undefined) {
    return resolveSelectSuffixOverride(raw, input.info);
  }

  const local = input.suffixIcon;
  const appendFeedback = Boolean(input.hasFeedback);
  if (local === null && !appendFeedback) {
    return { content: null, appendFeedback: false, hasSuffix: false, visible: false };
  }

  let content: RenderEmptyContent;
  if (local !== undefined) {
    content = local;
  }
  else if (input.info.loading) {
    content = firstDefined(
      input.loadingIcon,
      input.context?.loadingIcon,
      defaults.loading
    );
  }
  else if (input.info.open && input.info.showSearch) {
    content = firstDefined(
      searchIcon(input.showSearch),
      searchIcon(input.context?.showSearch),
      defaults.search
    );
  }
  else {
    content = firstDefined(input.context?.suffixIcon, defaults.down);
  }

  // Source Fragment preserves Affix even with false/0/empty content.
  return {
    content: local === null ? false : content,
    appendFeedback,
    hasSuffix: true,
    visible: true
  };
}

// Evaluate the menu icon against the option's selection state.
export function resolveSelectMenuIcon<Value extends string | number>(
  own: SelectRenderNode<SelectMenuItemIconInfo<Value>>,
  context: SelectRenderNode<SelectMenuItemIconInfo<Value>>,
  fallbackContent: RenderEmptyContent,
  info: SelectMenuItemIconInfo<Value>
): SelectMenuIconResolution {
  const { producer, value: render } = iconDefinition(own, context, fallbackContent);
  if (render && !producer && !info.isSelected) {
    return { visible: false, content: undefined, fallback: false };
  }

  const content = producer ? render({
    value: info.value, disabled: info.disabled, isSelected: info.isSelected
  }) : render;
  return { visible: true, content: content === undefined ? info.isSelected ? '✓' : null : content,
    fallback: content === undefined };
}

/** Resolves the Select remove icon after applying local and provider precedence. */
export function resolveSelectRemoveIcon(
  own: SelectRenderNode<undefined>,
  context: SelectRenderNode<undefined>,
  fallbackContent: RenderEmptyContent
): SelectIconResolution {
  return resolveRemoveIconDefinition(iconDefinition(own, context, fallbackContent));
}

/** Resolves path and tree tag icons while treating direct snippets as static content. */
export function resolveSelectTagRemoveIcon(
  icon: SelectTagRemoveIcon,
  fallbackContent: RenderEmptyContent
): SelectIconResolution {
  if (icon && typeof icon === 'object' && 'render' in icon) {
    // Supply the current option state when the producer is evaluated.
    return resolveRemoveIconDefinition({ producer: true, value: info => icon.render(info) });
  }

  const content = icon === undefined ? fallbackContent : icon;
  return resolveRemoveIconDefinition({ producer: false, value: content });
}

/** Keeps the TransBtn fallback wrapper specific to an undefined producer result. */
function resolveRemoveIconDefinition(
  { producer, value: render }: IconDefinition<undefined>
): SelectIconResolution {
  const content = producer ? render(undefined) : render ?? '×';
  return { content: content === undefined ? '×' : content, fallback: content === undefined };
}

/** TransBtn derives the fallback glyph classes from every class of the remove control. */
export function selectRemoveFallbackClass(prefix: string, className?: string): string {
  const buttonClasses = [`${prefix}-selection-item-remove`, className].filter(Boolean).join(' ');
  return buttonClasses.split(/\s+/).map(name => name + '-icon').join(' ');
}

// Combine local and provider clear settings with the editor's current contents.
export function resolveSelectClear(
  input: SelectClearInput,
  defaultIcon: RenderEmptyContent,
  defaultLabel = 'Clear'
): SelectClearResolution {
  const allowClear = input.allowClear ?? input.contextAllowClear;
  if (!allowClear || input.disabled || !(input.displayCount || input.searchValue)
    || input.combobox && input.searchValue === '') {
    return { visible: false, content: null, label: '' };
  }

  const config = typeof allowClear === 'object' ? allowClear : undefined;
  return { visible: true, content: (allowClear === true ? defaultIcon : config?.clearIcon) || '×',
    label: config?.label ?? defaultLabel };
}
