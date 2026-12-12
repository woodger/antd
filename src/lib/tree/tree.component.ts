import TreeRoot from './Tree.svelte';
import { createTree } from './tree-data-model';
import type { TreeDataNode } from './tree.types';

const Tree: typeof TreeRoot & {
  useTree: typeof createTree;
} = Object.assign(TreeRoot, { useTree: createTree });
type Tree<Data extends object = TreeDataNode> = TreeRoot<Data>;

export default Tree;
