// Prepares Dropdown inputs and slots for Menu and performs command text searches.
import type {
  DropdownConfig, DropdownMenuClickInfo, DropdownMenuEntry, DropdownMenuProps, DropdownPlacement,
  DropdownProps, DropdownSemantic, DropdownSlots
} from './dropdown.types';
import { captureRenderContent } from '../render-content.engine';
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type { MenuClickInfo, MenuItem, MenuItemType } from '../menu/menu.types';
import { getTooltipActions } from '../tooltip/tooltip.engine';
import type { TooltipTrigger } from '../tooltip/tooltip.types';

const menuSlots = ['item', 'itemTitle', 'itemIcon', 'itemContent'] as const;
const dropdownSlots = ['root', ...menuSlots] as const;

/** rc-dropdown gives context-menu triggers a click-only closing action by default. */
export function getDropdownActions(
  trigger: TooltipTrigger | readonly TooltipTrigger[],
  showAction?: readonly TooltipTrigger[],
  hideAction?: readonly TooltipTrigger[]
) {
  const defaults = typeof trigger === 'string' ? [trigger] : trigger;
  const hide = hideAction ?? (defaults.includes('contextMenu') ? ['click'] : undefined);
  return getTooltipActions(defaults, showAction, hide);
}

// The first item with this key remains in the rendering list.
export function normalizeDropdownItems<T extends DropdownMenuEntry>(items: readonly T[]): T[] {
  const seen = new Set<string>();

  return items.filter((item) => {
    if (item === null || item.key === undefined) {
      return true;
    }

    const key = String(item.key);
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

/** Dropdown commands are activated via click even when working with a keyboard. */
export function isDropdownClick(info: MenuClickInfo): info is DropdownMenuClickInfo {
  return 'button' in info.domEvent;
}

/** Leaves system keyboard shortcuts and IME to the current focus holder. */
export function isDropdownMenuKey(event: KeyboardEvent) {
  return !event.defaultPrevented && !event.isComposing
    && !event.ctrlKey && !event.altKey && !event.metaKey;
}

/** Uses the local popup prefix for an animation suffix, as rc-dropdown does. */
export function resolveDropdownMotionName(
  prefix: string,
  options?: Pick<DropdownProps, 'animation' | 'transitionName'>
) {
  const { animation, transitionName } = options ?? {};
  return animation ? `${prefix}-${animation}` : transitionName;
}

/** Names the phase before CSS accounts for the actual placement. */
export function getDropdownMotionName(prefix: string, placement: DropdownPlacement) {
  return `${prefix}-slide-${getDropdownSlideDirection(placement)}`;
}

/** Chooses the slide direction that starts at the edge next to the trigger. */
export function getDropdownSlideDirection(placement: string) {
  if (placement.startsWith('top')) return 'down';
  if (placement.startsWith('left')) return 'right';
  if (placement.startsWith('right')) return 'left';
  return 'up';
}

/** Prepares Menu parameters, saving the keys and the initial data of the items. */
export function toDropdownMenuItems(items: readonly DropdownMenuEntry[]): MenuItemType[] {
  return normalizeDropdownItems(items).map(toMenuItem);
}

/** Retains menu inputs while preserving the identity of authored Snippets and handlers. */
export function captureDropdownMenu(menu: DropdownMenuProps): DropdownMenuProps {
  return { ...menu, items: menu.items?.map(captureMenuEntry) };
}

/** Copies the visible labels and children before a reactive row can change while hidden. */
function captureMenuEntry(item: DropdownMenuEntry): DropdownMenuEntry {
  if (!item) return item;
  if (item.type === 'divider') return { ...item };

  const label = captureRenderContent(item.label);
  if (item.type === 'group') {
    return { ...item, label, children: item.children?.map(captureMenuEntry) };
  }
  if ('children' in item) {
    return { ...item, label, children: item.children.map(captureMenuEntry) };
  }

  return { ...item, label };
}

/** Narrows the events of the teams and recursively connects them to the common Menu tree. */
function toMenuItem(item: DropdownMenuEntry): MenuItemType {
  if (!item || item.type === 'divider') {
    return item;
  }
  if (item.type === 'group') {
    return { ...item, children: item.children && toDropdownMenuItems(item.children) };
  }

  const handler = item.onClick;
  const onClick = handler && ((info: MenuClickInfo) => {
    if (isDropdownClick(info)) handler(info);
  });
  if ('children' in item) {
    return { ...item, onClick, children: toDropdownMenuItems(item.children) };
  }
  return { ...item, onClick };
}

/** The native attributes of the commands belong to Dropdown and pass through Menu data. */
export function getDropdownCommandAttributes(item: MenuItem) {
  return {
    href: 'href' in item && typeof item.href === 'string' ? item.href : undefined,
    target: 'target' in item && typeof item.target === 'string' ? item.target : undefined,
    rel: 'rel' in item && typeof item.rel === 'string' ? item.rel : undefined,
    textValue: 'textValue' in item && typeof item.textValue === 'string' ? item.textValue : undefined
  };
}

/** Root slots belong to the panels, the rest are applied to all Menu levels. */
export function dropdownSemantics(
  config: DropdownConfig | undefined,
  props: DropdownProps,
  providerProps: DropdownProps
) {
  // The provider sees effective defaults. Local callbacks retain the owner's raw options.
  const providerInfo = { props: providerProps };
  const localInfo = { props };
  const providerClasses = resolveDropdownSlots(config?.classNames, providerInfo);
  const localClasses = resolveDropdownSlots(props.classNames, localInfo);
  const { root: providerRootStyle, ...providerStyles } =
    resolveDropdownSlots(config?.styles, providerInfo) ?? {};
  const { root: localRootStyle, ...localStyles } = resolveDropdownSlots(props.styles, localInfo) ?? {};

  const { root: rootClass, ...classes } = mergeDropdownClasses(providerClasses, localClasses);
  const styles = mergeDropdownStyles(providerStyles, localStyles);
  const rootStyle = inlineStyleText(providerRootStyle, config?.style, localRootStyle) || undefined;

  return {
    rootClass,
    rootStyle,
    classNames: { ...classes, subMenu: classes },
    styles: { ...styles, subMenu: styles }
  };
}

/** Reuse the layer's callback input for both classes and styles. */
function resolveDropdownSlots<Value>(
  value: DropdownSemantic<Value> | undefined,
  info: { props: DropdownProps }
) {
  return typeof value === 'function' ? value(info) : value;
}

/** Appends slot classes in provider and local order. */
function mergeDropdownClasses(
  inherited: DropdownSlots | undefined,
  local: DropdownSlots | undefined
): DropdownSlots {
  const merged = { ...inherited, ...local };
  if (!inherited || !local) return merged;

  for (const slot of dropdownSlots) {
    const inheritedValue = inherited[slot];
    if (inheritedValue && Object.hasOwn(local, slot)) {
      merged[slot] = [inheritedValue, local[slot]].filter(Boolean).join(' ');
    }
  }
  return merged;
}

/** Preserves explicit property clears through the merge with ConfigProvider.menu. */
function mergeDropdownStyles(
  inherited: DropdownSlots<CSSStyle>, local: DropdownSlots<CSSStyle>
): DropdownSlots<CSSStyle> {
  const styles = { ...inherited, ...local };

  for (const slot of menuSlots) {
    const inheritedValue = inherited[slot];
    if (inheritedValue && Object.hasOwn(local, slot)) {
      styles[slot] = mergeInlineStyleLayers(inheritedValue, local[slot]);
    }
  }

  return styles;
}

// A single letter is looking after the current paragraph, so that the re-input will cross the matches.
export function getDropdownMatch(
  commands: readonly { key: string; text: string; }[],
  current: string | null,
  query: string
): string | null {
  const search = query.trim().toLocaleLowerCase();
  if (!search || !commands.length) {
    return null;
  }

  const currentIndex = commands.findIndex((item) => item.key === current);
  const start = currentIndex < 0 ? 0 : currentIndex + (Array.from(search).length === 1 ? 1 : 0);

  for (let offset = 0; offset < commands.length; offset++) {
    const item = commands[(start + offset) % commands.length];
    if (item.text.trim().toLocaleLowerCase().startsWith(search)) {
      return item.key;
    }
  }
  return null;
}
