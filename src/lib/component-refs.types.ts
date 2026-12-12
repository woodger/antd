// Exposes the named Ant Design ref types through the existing Svelte bindings.
import type Affix from './affix/Affix.svelte';
import type AvatarGroup from './avatar/AvatarGroup.svelte';
import type BadgeRibbon from './badge/BadgeRibbon.svelte';
import type Breadcrumb from './breadcrumb/Breadcrumb.svelte';
import type CardGrid from './card/CardGrid.svelte';
import type CardMeta from './card/CardMeta.svelte';
import type Cascader from './cascader/Cascader.svelte';
import type { GetRef } from './component.types';
import type Descriptions from './descriptions/Descriptions.svelte';
import type Divider from './divider/Divider.svelte';
import type FloatButton from './float-button/FloatButton.svelte';
import type FloatButtonGroup from './float-button/FloatButtonGroup.svelte';
import type Input from './input/Input.svelte';
import type Masonry from './masonry/Masonry.svelte';
import type Mentions from './mentions/Mentions.svelte';
import type Menu from './menu/Menu.svelte';
import type QRCode from './qr-code/QRCode.svelte';
import type Splitter from './splitter/SplitterRoot.svelte';
import type Statistic from './statistic/Statistic.svelte';
import type Tabs from './tabs/Tabs.svelte';
import type Transfer from './transfer/Transfer.svelte';
import type Watermark from './watermark/Watermark.svelte';

export type AffixRef = GetRef<typeof Affix>;
export type AvatarGroupRef = GetRef<typeof AvatarGroup>;
export type BreadcrumbRef = GetRef<typeof Breadcrumb>;
export type CardGridRef = GetRef<typeof CardGrid>;
export type CardMetaRef = GetRef<typeof CardMeta>;
export type CascaderRef = GetRef<typeof Cascader>;
export type DescriptionsRef = GetRef<typeof Descriptions>;
export type DividerRef = GetRef<typeof Divider>;
export type FloatButtonGroupRef = GetRef<typeof FloatButtonGroup>;
export type FloatButtonRef = GetRef<typeof FloatButton>;
/** The Input methods exposed by bind:this. Its DOM bindings are separate. */
export type InputRef = GetRef<typeof Input>;
export type MasonryRef = GetRef<typeof Masonry>;
export type MentionsRef = GetRef<typeof Mentions>;
/** Call focus and findItem on the component handle. Read the list through bind:nativeElement. */
export type MenuRef = GetRef<typeof Menu>;
export type QRCodeRef = GetRef<typeof QRCode>;
export type RibbonRef = GetRef<typeof BadgeRibbon>;
export type SplitterRef = GetRef<typeof Splitter>;
export type StatisticRef = GetRef<typeof Statistic>;
export type TabsRef = GetRef<typeof Tabs>;
export type TransferRef = GetRef<typeof Transfer>;
export type WatermarkRef = GetRef<typeof Watermark>;
