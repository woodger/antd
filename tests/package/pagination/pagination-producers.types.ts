import type {
  PaginationItemInfo, PaginationItemType, PaginationProps, PaginationSizeChangerInfo,
  RenderEmptyContent, TablePaginationConfig
} from '@woodger/antd';
import type { Snippet } from 'svelte';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type ItemArguments = [number, PaginationItemType, Snippet, PaginationItemInfo];
type TotalArguments = [number, [number, number]];
type SizeArguments = [PaginationSizeChangerInfo];
type Renderer<Args extends unknown[]> = Snippet<Args>
  | { render(...args: Args): RenderEmptyContent; } | undefined;
type SizeRenderer = NonNullable<PaginationProps['components']>['sizeChanger'];

export type PaginationProducerContracts = [
  Assert<Equal<PaginationProps['itemRender'], Renderer<ItemArguments>>>,
  Assert<Equal<PaginationProps['showTotal'], Renderer<TotalArguments>>>,
  Assert<Equal<SizeRenderer, Renderer<SizeArguments>>>,
  Assert<Equal<TablePaginationConfig['itemRender'], Renderer<ItemArguments>>>,
  Assert<Equal<TablePaginationConfig['showTotal'], Renderer<TotalArguments>>>,
  Assert<Equal<TablePaginationConfig['components'], PaginationProps['components']>>
];
