import type { Snippet } from 'svelte';
import type {
  TabsDefaultTabBar, TabsDefaultTabBarContent, TabsProps, TabsRenderTabBar, TabsTabBarContent,
  TabsTabBarProps, TabsTabBarRenderer
} from '@woodger/antd';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type DefaultBar = (props: TabsTabBarProps, wrap?: Snippet<[bar: Snippet]>) => TabsDefaultTabBarContent;

export type TabsBarProducerContracts = [
  Assert<Equal<TabsRenderTabBar, Snippet<[TabsTabBarProps, TabsDefaultTabBar]>>>,
  Assert<Equal<TabsDefaultTabBar, Snippet<[TabsTabBarProps]>>>,
  Assert<Equal<TabsProps['renderTabBar'], TabsRenderTabBar | TabsTabBarRenderer | undefined>>,
  Assert<Equal<TabsTabBarRenderer['render'],
    (props: TabsTabBarProps, defaultTabBar: DefaultBar) => TabsTabBarContent>>
];
