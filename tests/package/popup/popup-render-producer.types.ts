import type { Snippet } from 'svelte';
import type {
  DropdownProps, MenuPopupRender, MenuPopupRenderInfo, MenuProps, RenderEmptyContent,
  SubMenuProps, TabsMoreProps, TabsMoreRenderInfo
} from '@woodger/antd';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type Renderer<Args extends unknown[]> = Snippet<Args> | { render: (...args: Args) => RenderEmptyContent; };

export type PopupRendererContracts = [
  Assert<Equal<DropdownProps['popupRender'], Renderer<[origin?: Snippet]> | undefined>>,
  Assert<Equal<MenuPopupRender, Renderer<[Snippet<[children?: Snippet]>, MenuPopupRenderInfo]>>>,
  Assert<Equal<MenuProps['popupRender'], MenuPopupRender | undefined>>,
  Assert<Equal<SubMenuProps['popupRender'], MenuPopupRender | undefined>>,
  Assert<Equal<TabsMoreProps['popupRender'], Renderer<[Snippet, TabsMoreRenderInfo]> | undefined>>
];
