import type { TourContent, TourPanelInfo, TourProps, TourStepProps } from '@woodger/antd';
import type { Snippet } from 'svelte';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type Renderer<Args extends unknown[]> = Snippet<Args>
  | { render(...args: Args): TourContent; } | undefined;
type ActionArgs = [Snippet, { current: number; total: number; }];
type PanelArgs = [TourPanelInfo, number];

export type TourRendererContracts = [
  Assert<Equal<TourProps['indicatorsRender'], Renderer<[number, number]>>>,
  Assert<Equal<TourProps['actionsRender'], Renderer<ActionArgs>>>,
  Assert<Equal<TourStepProps['renderPanel'], Renderer<PanelArgs>>>,
  Assert<Equal<TourPanelInfo['renderPanel'], Renderer<PanelArgs>>>,
  Assert<Equal<TourPanelInfo['styles'], TourStepProps<string>['styles']>>
];
