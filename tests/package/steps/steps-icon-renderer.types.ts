import type { Snippet } from 'svelte';
import type {
  StepsIconContent, StepsIconInfo, StepsIconNode, StepsIconProps, StepsIconRender,
  StepsIconRenderer, StepsIconRendererInfo, StepsProps
} from '@woodger/antd';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

export type StepsIconRendererContracts = [
  Assert<Equal<StepsIconRender, Snippet<[Snippet, StepsIconInfo]>>>,
  Assert<Equal<StepsProps['iconRender'], StepsIconRender | StepsIconRenderer | undefined>>,
  Assert<Equal<Parameters<StepsIconRenderer['render']>, [Snippet, StepsIconRendererInfo]>>,
  Assert<Equal<StepsIconRendererInfo['item'], StepsIconInfo['item']>>,
  Assert<Equal<Parameters<StepsIconRendererInfo['components']['Icon']>, [props?: StepsIconProps]>>,
  Assert<Equal<ReturnType<StepsIconRendererInfo['components']['Icon']>, StepsIconNode>>,
  Assert<Equal<StepsIconProps['children'], StepsIconContent>>
];
