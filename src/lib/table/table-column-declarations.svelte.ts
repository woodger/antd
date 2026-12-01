// Collects declarative column props within one table. Sibling order follows the declaration
// markers after a keyed move and follows registration order during server rendering.
import { getContext, setContext } from 'svelte';
import {
  createDeclarationRegistry, orderDeclarations, type DeclarationMarker
} from '../utils/declaration-order.svelte';
import type { TableColumnInput } from './table.types';

export interface TableColumnDeclaration extends DeclarationMarker {
  readonly definition: object;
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
  const declarations = createDeclarationRegistry<TableColumnDeclaration>();
  const columns = $derived(collectColumnTree<Row>(declarations.entries));

  return {
    add: declarations.add,
    observe: declarations.observe,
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
    const ordered = orderDeclarations(siblings);

    return ordered.map(entry => {
      // The context carries declarations for this table's row type across Svelte snippets.
      const column = entry.definition as TableColumnInput<Row>;
      return entry.group ? { ...column, children: readLevel(entry) } : column;
    });
  }

  return readLevel();
}
