import type { Snippet } from 'svelte';
import { expectTypeOf } from 'vitest';
import type {
  AlertErrorBoundary, CascaderAutoProps, CascaderPanelAutoProps, CheckableTag, CheckableTagGroup,
  CheckableTagGroupProps, CheckableTagProps, CheckboxOptionType,
  DraggerProps, ErrorBoundaryProps, GetProp, GetProps, Image, LayoutSider, MentionProps, Mentions,
  Menu, MenuItemProps, MessageArgsProps, MessageInstance, Modal, ModalFuncProps, ModalLocale,
  NotificationArgsProps, NotificationInstance, PlaceholderType, SiderProps, SubMenuProps, Table,
  TableColumnProps, Tag, TagType, Timeline, TimelineItemProps, Tree, TreeNodeProps,
  TreeUseTreeConfig, UploadDragger, createTree
} from '@woodger/antd';

expectTypeOf<ErrorBoundaryProps>().toEqualTypeOf<GetProps<typeof AlertErrorBoundary>>();
expectTypeOf<SiderProps>().toEqualTypeOf<GetProps<typeof LayoutSider>>();
expectTypeOf<MentionProps>().toEqualTypeOf<GetProps<typeof Mentions>>();
expectTypeOf<PlaceholderType>().toEqualTypeOf<GetProp<typeof Image, 'placeholder'>>();
expectTypeOf<CheckboxOptionType['value']>().toEqualTypeOf<string | number | boolean>();
expectTypeOf<CheckboxOptionType<number>['value']>().toEqualTypeOf<number>();
expectTypeOf<TimelineItemProps>().toEqualTypeOf<GetProp<typeof Timeline, 'items'>[number]>();

type MenuEntry = GetProp<typeof Menu, 'items'>[number];
expectTypeOf<MenuItemProps>().toEqualTypeOf<Extract<MenuEntry, { type?: 'item' }>>();
expectTypeOf<SubMenuProps>().toEqualTypeOf<Extract<MenuEntry, { type?: 'submenu' }>>();

expectTypeOf<MessageArgsProps>().toEqualTypeOf<Parameters<MessageInstance['open']>[0]>();
expectTypeOf<NotificationArgsProps>()
  .toEqualTypeOf<Parameters<NotificationInstance['open']>[0]>();
expectTypeOf<ModalFuncProps>().toEqualTypeOf<Parameters<typeof Modal.confirm>[0]>();
expectTypeOf<ModalLocale>().toEqualTypeOf<{
  okText: string;
  cancelText: string;
  justOkText: string;
}>();

type Row = { name: string };
expectTypeOf<TableColumnProps<Row>>()
  .toEqualTypeOf<GetProp<typeof Table<Row>, 'columns'>[number]>();
expectTypeOf<TableColumnProps>().toEqualTypeOf<
  GetProp<typeof Table<Record<string, unknown>>, 'columns'>[number]
>();

type Folder = { key: string; path: string };
type TreeSwitcher = GetProp<typeof Tree<Folder>, 'switcherIcon'>;
type TreeSwitcherSnippet = Extract<TreeSwitcher, Snippet<[TreeNodeProps<Folder>]>>;
type TreeSwitcherRenderer = Extract<TreeSwitcher, { render: unknown }>['render'];
expectTypeOf<TreeNodeProps<Folder>>().toEqualTypeOf<Parameters<TreeSwitcherSnippet>[0]>();
expectTypeOf<TreeNodeProps<Folder>>().toEqualTypeOf<Parameters<TreeSwitcherRenderer>[0]>();
expectTypeOf<TreeUseTreeConfig>().toEqualTypeOf<NonNullable<Parameters<typeof createTree>[1]>>();
expectTypeOf<DraggerProps<{ url: string }>>()
  .toEqualTypeOf<GetProps<typeof UploadDragger<{ url: string }>>>();
expectTypeOf<Tag>().toEqualTypeOf<ReturnType<typeof Tag>>();
expectTypeOf<TagType>().toEqualTypeOf<typeof Tag>();
expectTypeOf<Extract<keyof TagType, 'CheckableTag' | 'CheckableTagGroup'>>().toBeNever();
expectTypeOf<GetProps<typeof CheckableTag>>().toEqualTypeOf<CheckableTagProps>();
expectTypeOf<GetProps<typeof CheckableTagGroup<number, true>>>()
  .toEqualTypeOf<CheckableTagGroupProps<number, true>>();

type Region = { value: number; label: string; code: string };
type Path = readonly (string | number)[];
type SingleCascader = Extract<CascaderAutoProps<Region>, { multiple?: false }>;
type MultipleCascader = Extract<CascaderAutoProps<Region>, { multiple: true }>;
type SinglePanel = Extract<CascaderPanelAutoProps<Region>, { multiple?: false }>;
type MultiplePanel = Extract<CascaderPanelAutoProps<Region>, { multiple: true }>;

expectTypeOf<GetProp<SingleCascader, 'value'>>().toEqualTypeOf<Path>();
expectTypeOf<GetProp<MultipleCascader, 'value'>>().toEqualTypeOf<readonly Path[]>();
expectTypeOf<Parameters<GetProp<SinglePanel, 'onChange'>>>()
  .toEqualTypeOf<[value: Path | undefined, options: (Region | undefined)[] | undefined]>();
expectTypeOf<Parameters<GetProp<MultiplePanel, 'onChange'>>>()
  .toEqualTypeOf<[value: readonly Path[], options: (Region | undefined)[][]]>();

// @ts-expect-error Multiple selection needs a list of paths.
export const invalidMultiple: CascaderAutoProps<Region> = { multiple: true, value: [1] };
// @ts-expect-error Single selection needs a single path.
export const invalidPanel: CascaderPanelAutoProps<Region> = { value: [[1]] };
