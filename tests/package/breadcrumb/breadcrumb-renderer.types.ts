import type { Snippet } from 'svelte';
import type { BreadcrumbContent, BreadcrumbItem, BreadcrumbItemRenderer, BreadcrumbProps }
  from '@woodger/antd';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type ExampleParams = { id: number; group: string; };
type RenderArgs = [BreadcrumbItem, ExampleParams, readonly BreadcrumbItem[], readonly string[]];

export type BreadcrumbRendererContracts = [
  Assert<Equal<BreadcrumbProps<ExampleParams>['itemRender'],
    Snippet<RenderArgs> | BreadcrumbItemRenderer<ExampleParams> | undefined>>,
  Assert<Equal<Parameters<BreadcrumbItemRenderer<ExampleParams>['render']>, RenderArgs>>,
  Assert<Equal<ReturnType<BreadcrumbItemRenderer<ExampleParams>['render']>, BreadcrumbContent>>
];
