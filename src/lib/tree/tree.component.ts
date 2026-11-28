import TreeRoot from './Tree.svelte';
import DirectoryTree from './DirectoryTree.svelte';
import { createTree } from './tree-data-model';
import type { TreeDataNode } from './tree.types';

const Tree: typeof TreeRoot & {
  DirectoryTree: typeof DirectoryTree;
  useTree: typeof createTree;
} = Object.assign(TreeRoot, { DirectoryTree, useTree: createTree });
type Tree<Data extends object = TreeDataNode> = TreeRoot<Data>;

export default Tree;
