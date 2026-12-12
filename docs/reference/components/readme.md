# Component catalog

Choose a component for your task. Each reference covers configuration, examples,
and limitations. Import components and their types from `@woodger/antd`.
The `version` export reads the installed package version from its manifest.

## Compose component families

Import the components you use by name. A production build can then leave out
unrelated components from the same family.

```svelte
<script lang="ts">
  import { Layout, LayoutContent, LayoutSider } from '@woodger/antd';
</script>

<Layout>
  <LayoutSider>Navigation</LayoutSider>
  <LayoutContent>Main content</LayoutContent>
</Layout>
```

### Migrating from 0.1.x

In 0.2.0, replace each dotted component name in markup and in TypeScript with
the named import in the second column. Remove the parent import if you no longer
use it. Props, bindings and snippets stay on the same component.

For Table, also [supply the controls](table.md#optional-controls) your application uses.
Without `components.pagination`, Table displays all matching rows.

```svelte
<script lang="ts">
  import { Input, InputPassword } from '@woodger/antd';
</script>

<Input name="email" />
<InputPassword name="password" />
```

| Previous component | Import from `@woodger/antd` |
| --- | --- |
| `Alert.ErrorBoundary` | `AlertErrorBoundary` |
| `Avatar.Group` | `AvatarGroup` |
| `Badge.Ribbon` | `BadgeRibbon` |
| `Card.Grid` | `CardGrid` |
| `Card.Meta` | `CardMeta` |
| `Cascader.Panel` | `CascaderPanel` |
| `Checkbox.Group` | `CheckboxGroup` |
| `DatePicker.generatePicker` | `generatePicker` |
| `DatePicker.WeekPicker` | `WeekPicker` |
| `DatePicker.MonthPicker` | `MonthPicker` |
| `DatePicker.YearPicker` | `YearPicker` |
| `DatePicker.TimePicker` | `DatePickerTimePicker` |
| `DatePicker.RangePicker` | `RangePicker` |
| `FloatButton.BackTop` | `FloatButtonBackTop` |
| `FloatButton.Group` | `FloatButtonGroup` |
| `Form.Item` | `FormItem` |
| `Form.List` | `FormList` |
| `Form.ErrorList` | `FormErrorList` |
| `Form.Provider` | `FormProvider` |
| `Image.PreviewGroup` | `ImagePreviewGroup` |
| `Input.Search` | `InputSearch` |
| `Input.TextArea` | `TextArea` |
| `Input.Password` | `InputPassword` |
| `Input.OTP` | `InputOTP` |
| `Layout.Header` | `LayoutHeader` |
| `Layout.Footer` | `LayoutFooter` |
| `Layout.Content` | `LayoutContent` |
| `Layout.Sider` | `LayoutSider` |
| `Radio.Button` | `RadioButton` |
| `Radio.Group` | `RadioGroup` |
| `Result.PRESENTED_IMAGE_403` | `ResultImage403` |
| `Result.PRESENTED_IMAGE_404` | `ResultImage404` |
| `Result.PRESENTED_IMAGE_500` | `ResultImage500` |
| `Skeleton.Button` | `SkeletonButton` |
| `Skeleton.Avatar` | `SkeletonAvatar` |
| `Skeleton.Input` | `SkeletonInput` |
| `Skeleton.Image` | `SkeletonImage` |
| `Skeleton.Node` | `SkeletonNode` |
| `Space.Compact` | `SpaceCompact` |
| `Space.Addon` | `SpaceAddon` |
| `Splitter.Panel` | `SplitterPanel` |
| `Statistic.Timer` | `StatisticTimer` |
| `Table.Column` | `TableColumn` |
| `Table.ColumnGroup` | `TableColumnGroup` |
| `Table.Summary` | `TableSummary` |
| `Table.Summary.Row` | `TableSummaryRow` |
| `Table.Summary.Cell` | `TableSummaryCell` |
| `Tag.CheckableTag` | `CheckableTag` |
| `Tag.CheckableTagGroup` | `CheckableTagGroup` |
| `TimePicker.RangePicker` | `TimeRangePicker` |
| `Tooltip.UniqueProvider` | `TooltipUniqueProvider` |
| `Transfer.List` | `TransferList` |
| `Transfer.Search` | `TransferSearch` |
| `Transfer.Operation` | `TransferOperation` |
| `Tree.DirectoryTree` | `DirectoryTree` |
| `TreeSelect.TreeNode` | `TreeSelectTreeNode` |
| `Typography.Text` | `TypographyText` |
| `Typography.Link` | `TypographyLink` |
| `Typography.Title` | `TypographyTitle` |
| `Typography.Paragraph` | `TypographyParagraph` |
| `Upload.Dragger` | `UploadDragger` |

Use `FormItem.useStatus()` in place of `Form.Item.useStatus()`.
Methods such as `Modal.confirm` and constants such as `Upload.LIST_IGNORE`
remain on their owners. A [custom picker family](date-picker.md#custom-date-type)
returned by `generatePicker(adapter)` still exposes its own adapter-bound components.

`Form.useForm` returns a tuple with the new or supplied form model.
`Form.useWatch` uses the reactive value returned by `useFormWatch`.
`Form.useFormInstance` and `FormItem.useStatus` read Svelte context during
initialization. `Tree.useTree` accepts the same data and getter options as
`createTree`. See [Forms](../forms.md#watching-values) and
[Tree data utilities](tree.md#data-utilities).

## Derive component types

`GetProps<T>` reads props from a Svelte component or the value type from
Svelte's `createContext` accessors. It also accepts an existing props object.
`GetProp<T, Key>` removes `null` and `undefined` from the selected property.
Use `GetProp<T, Key, 'Return'>` for the return types of its callable members.

`GetRef<T>` reads the type of `bind:ref` when the component declares it.
Otherwise it reads public `bind:this` exports or the `bind:nativeElement`
type. A binding can be `undefined` before mount or after unmount.

```ts
import { Input, Select } from '@woodger/antd';
import type { GetProp, GetRef } from '@woodger/antd';

type SelectedValues = GetProp<typeof Select<number, 'multiple'>, 'value'>;
type InputHandle = GetRef<typeof Input>;
```

`InputRef` types the `bind:this` handle. Use `bind:inputElement` for the editor
and `bind:nativeElement` for the root. See the other named types in the
[ref binding map](../ant-design-porting/readme.md#named-component-refs).

## Component references

### Application configuration

- Theme, language, text direction, and component size. [ConfigProvider](../themes.md) · [CSS class prefixes](../config-provider.md)
- Messages, notifications, and dialogs through `App.useApp()`. [App](app.md)

### Actions and navigation

- Action button or link. Set `htmlType="submit"` to submit a form. [Button](button.md)
- Floating actions and back-to-top navigation. [FloatButton, FloatButtonGroup, and FloatButtonBackTop](float-button.md)
- Navigation menus and dropdown actions. [Menu](menu.md) · [Dropdown](dropdown.md)
- Navigation within a page and through a page hierarchy. [Anchor](anchor.md) · [Breadcrumb](breadcrumb.md)
- Switch tabs or navigate through steps. [Tabs](tabs.md) · [Steps](steps.md)
- Navigate pages and choose a page size. [Pagination](pagination.md)
- Step-by-step guidance attached to UI elements. [Tour](tour.md)

### Forms and input

- Form models, field labels, validation rules, and submission. FormList manages
  arrays of fields, and FormErrorList displays their errors. [Form and FormItem](../forms.md) ·
  [FormList](../forms.md#formlist) · [FormErrorList](../forms.md#formerrorlist)
- Single-line and multiline text input. [Input](input.md) · [TextArea](text-area.md)
- Password entry, search queries, and one-time codes. [InputPassword](input-password.md) ·
  [InputSearch](input-search.md) · [InputOTP](input-otp.md)
- Enter a number or choose a value or range on a scale. [InputNumber](input-number.md) · [Slider](slider.md)
- Select one or more values, search, and create tags. AutoComplete suggests options for
  free text. [Select](select.md) · [AutoComplete](auto-complete.md)
- Show suggestions after a prefix such as `@`. [Mentions](mentions.md)
- A single checkbox or a group for selecting several options. [Checkbox](checkbox.md) ·
  [CheckboxGroup](checkbox-group.md)
- Select one of several options. [Radio, RadioButton, and RadioGroup](radio.md) · [Segmented](segmented.md)
- Toggle between two states. [Switch](switch.md)
- Select a date or a date range. [DatePicker](date-picker.md) · [RangePicker](range-picker.md)
- Select a time or a time range. [TimePicker](time-picker.md) · [TimeRangePicker](time-range-picker.md)
- Select a path across levels or choose options from a tree. [Cascader and CascaderPanel](cascader.md) · [TreeSelect](tree-select.md)
- Move selected items between two lists. [Transfer](transfer.md)
- Choose a color, set a rating, or upload files. [ColorPicker](color-picker.md) ·
  [Rate](rate.md) · [Upload and UploadDragger](upload.md)

### Layout

- Header, main content, footer, and sidebar. [Layout](layout.md)
- Responsive grids, alignment along an axis, spacing, and control grouping.
  [Row and Col](grid.md) · [Flex](flex.md) · [Space, SpaceCompact, and SpaceAddon](space.md)
- Columns for items of different heights. [Masonry](masonry.md)
- Panels with adjustable width or height. [Splitter](splitter.md)
- Labeled separators and elements that stay fixed while scrolling. [Divider](divider.md) · [Affix](affix.md)

### Data display

- Rows and columns with sorting, filtering, and pagination. Descriptions displays
  label and value pairs. [Table](table.md) · [Descriptions](descriptions.md)
- Data trees, directory navigation, and a virtualized grouped list.
  [Tree and DirectoryTree](tree.md) · [Listy](listy.md)
- Cards, collapsible panels, and slides. [Card, CardGrid, and CardMeta](card.md) ·
  [Collapse](collapse.md) · [Carousel](carousel.md)
- Headings, paragraphs, links, and text actions. [Typography](typography.md)
- A calendar and a sequence of events. [Calendar](calendar.md) · [Timeline](timeline.md)
- Number formatting and timers. [Statistic and StatisticTimer](statistic.md)
- Tags and tag selection. [Tag, CheckableTag, and CheckableTagGroup](tag.md)
- Counts, statuses, and ribbons. [Badge](badge.md) · [BadgeRibbon](badge-ribbon.md)
- Images and initials for individual people or groups. [Avatar](avatar.md) · [AvatarGroup](avatar-group.md)
- Image previews and navigation between images. [Image](image.md) · [ImagePreviewGroup](image-preview-group.md)
- A QR code, watermark, and animated border. [QRCode](qr-code.md) · [Watermark](watermark.md) · [BorderBeam](border-beam.md)

### Feedback and overlays

- An inline alert, brief action feedback, and a notification. [Alert](alert.md) ·
  [MessageHolder and createMessage](message.md) · [NotificationHolder and createNotification](notification.md)
- A dialog and a sliding panel. [Modal](modal.md) · [Drawer](drawer.md)
- A tooltip, popup card, and action confirmation. [Tooltip](tooltip.md) · [Popover](popover.md) · [Popconfirm](popconfirm.md)
- A loading indicator, content placeholder, and progress indicator. [Spin](spin.md) · [Skeleton](skeleton.md) · [Progress](progress.md)
- An empty state and an operation outcome. [Empty](empty.md) · [Result](result.md)
