// Collects declarative column props within one table. Sibling order follows the declaration
// markers after a keyed move and follows registration order during server rendering.
import { getContext, setContext, untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import type { TableColumnInput } from './table.types';

export interface TableColumnDeclaration {
  readonly definition: object;
  readonly marker: HTMLTemplateElement | undefined;
  readonly parent?: TableColumnDeclaration;
  readonly group?: boolean;
}

interface TableColumnScope {
  parent?: TableColumnDeclaration;
  add: (entry: TableColumnDeclaration) => () => void;
}

const columnScopeKey = Symbol('ant-table-column-declarations');

/** Gives declarations the registry for the nearest table or group. */
export function provideTableColumnScope(scope: TableColumnScope) {
  setContext(columnScopeKey, scope);
}

/** Reads the active declaration scope. Standalone declarations have no output. */
export function useTableColumnScope(): TableColumnScope | undefined {
  return getContext(columnScopeKey);
}

/** Builds the column inputs and watches only the hidden declaration markup for moves. */
export function createTableColumnDeclarations<Row extends object>() {
  const entries = new SvelteSet<TableColumnDeclaration>();
  let orderRevision = $state(0);
  const columns = $derived.by(() => {
    void orderRevision;
    return collectColumnTree<Row>(entries);
  });

  /** Adds one declaration for the lifetime of its Svelte instance. */
  function add(entry: TableColumnDeclaration) {
    untrack(() => entries.add(entry));

    /** Removes the declaration before projecting the next column tree. */
    return () => {
      untrack(() => entries.delete(entry));
    };
  }

  /** Keyed movement changes DOM order without recreating a declaration component. */
  function observe(element: HTMLDivElement) {
    const observer = new MutationObserver(() => { orderRevision += 1; });
    observer.observe(element, { childList: true, subtree: true });

    return () => observer.disconnect();
  }

  return {
    add,
    observe,
    get columns() {
      return columns;
    }
  };
}

/** Retains group ownership while ordering each level independently. */
function collectColumnTree<Row extends object>(
  entries: ReadonlySet<TableColumnDeclaration>
): readonly TableColumnInput<Row>[] {
  const levels = new Map<TableColumnDeclaration | undefined, TableColumnDeclaration[]>();

  for (const entry of entries) {
    const siblings = levels.get(entry.parent) ?? [];
    siblings.push(entry);
    levels.set(entry.parent, siblings);
  }

  /** Reads one group level in its current declaration order. */
  function readLevel(parent?: TableColumnDeclaration): TableColumnInput<Row>[] {
    const siblings = levels.get(parent) ?? [];
    const ordered = siblings.every(entry => entry.marker)
      ? siblings.toSorted(compareMarkers) : siblings;

    return ordered.map(entry => {
      // The context carries declarations for this table's row type across Svelte snippets.
      const column = entry.definition as TableColumnInput<Row>;
      return entry.group ? { ...column, children: readLevel(entry) } : column;
    });
  }

  return readLevel();
}

/** Uses marker order when both declarations share a DOM tree. The stable sort retains SSR order. */
function compareMarkers(left: TableColumnDeclaration, right: TableColumnDeclaration) {
  const first = left.marker;
  const second = right.marker;
  if (!first || !second) {
    return 0;
  }

  const position = first.compareDocumentPosition(second);
  if (position & Node.DOCUMENT_POSITION_DISCONNECTED) {
    return 0;
  }
  if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
    return -1;
  }
  return position & Node.DOCUMENT_POSITION_PRECEDING ? 1 : 0;
}
