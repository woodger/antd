// Prepares Breadcrumb items and links. Nested routes are built from accumulated path values in
// their original order.
import type { DropdownMenuEntry, DropdownMenuProps } from '../dropdown/dropdown.types';
import type {
  BreadcrumbContent, BreadcrumbItem, BreadcrumbMenuEntry, BreadcrumbMenuProps
} from './breadcrumb.types';

// Distinguishes empty content from significant numeric zero.
export function breadcrumbHasContent(value: BreadcrumbContent | undefined): boolean {
  return value !== undefined && value !== null && value !== false && value !== '';
}

/** Reads a passive menu title without invoking a Snippet that can own interactive elements. */
export function breadcrumbPlainText(content: BreadcrumbContent): string | undefined {
  if (typeof content === 'function') return undefined;

  if (Array.isArray(content)) {
    let text = '';
    for (const child of content) {
      const part = breadcrumbPlainText(child);
      if (part === undefined) return undefined;
      text += part;
    }
    return text;
  }

  return typeof content === 'string' || typeof content === 'number' ? String(content) : '';
}

// Preserves authored Snippets and arrays. Parameters apply to the scalar title.
export function breadcrumbName(
  title: BreadcrumbContent | undefined,
  params: Record<string, unknown>
): BreadcrumbContent | null {
  if (!breadcrumbHasContent(title)) {
    return null;
  }
  if (typeof title === 'function' || Array.isArray(title)) {
    return title;
  }

  const keys = Object.keys(params).join('|');
  const text = String(title);
  const parameterPattern = new RegExp(`:(${keys})`, 'g');

  return text.replace(
    parameterPattern,
    (replacement, key: string) => String(params[key] || replacement)
  );
}
// Prepares a separate snapshot of the accumulated path for each item. A separator has no heading.
export function breadcrumbEntries(
  items: readonly BreadcrumbItem[],
  params: Record<string, unknown>,
  includeDefaultTitles = true
) {
  const paths: string[] = [];
  return items.map((item, index) => {
    let path = item.path;
    if (path !== undefined) {
      path = (path || '').replace(/^\//, '');
      for (const key of Object.keys(params))
        path = path.replace(`:${key}`, String(params[key]));
      paths.push(path);
    }
    return {
      item,
      index,
      paths: [...paths],
      href: paths.length && path !== undefined ? `#/${paths.join('/')}` : item.href,
      title: includeDefaultTitles && item.type !== 'separator'
        ? breadcrumbName(item.title, params) : null
    };
  });
}
// Forwards only the entry's data and aria attributes.
export function breadcrumbAttributes(item: BreadcrumbItem): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => key.startsWith('data-') || key.startsWith('aria-'))
  );
}

/** Delegates menu configuration to Dropdown and resolves the breadcrumb's top-level commands. */
export function breadcrumbDropdownMenu(
  menu: BreadcrumbMenuProps | undefined,
  href: string | undefined
): DropdownMenuProps {
  const { items = [], ...options } = menu ?? {};
  const entries = items.map((item, index) => breadcrumbDropdownEntry(item, index, href));

  return { ...options, items: entries };
}

/** Keeps nested entries in the Dropdown menu tree and resolves the path of a top-level command. */
function breadcrumbDropdownEntry(
  item: BreadcrumbMenuEntry,
  index: number,
  parentHref: string | undefined
): DropdownMenuEntry {
  const key = String(item.key ?? index);
  if (item.type === 'divider' || item.type === 'group' || 'children' in item) {
    return { ...item, key };
  }

  const { title, label, path, ...command } = item;
  const content = label ?? title;
  const text = typeof content === 'boolean' ? '' : content ?? '';
  const href = path ? `${parentHref ?? ''}${path}` : undefined;

  return {
    ...command,
    key,
    label: typeof text === 'function' || Array.isArray(text) ? text : String(text),
    href
  };
}
