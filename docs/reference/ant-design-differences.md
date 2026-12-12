# Intentional differences from Ant Design React

This guide compares `@woodger/antd` 0.2.0 with [Ant Design React 6.6.8](ant-design-porting/upstream.md).
It explains the choices that affect application code, rendering and interaction.
The [component catalog](components/readme.md) covers individual props and edge cases.
The [coverage report](ant-design-porting/status.md) tracks missing features and partial matches
separately. Unresolved observations stay open until the expected behavior is established.

## Imports and dependencies

Ant Design React attaches related components to their parent, as in
[`Input.Password`](https://github.com/ant-design/ant-design/blob/984592267de88fbf9cdaecc96a56629e721c709d/components/input/index.tsx).
Attaching them at runtime keeps the entire family reachable when an application
imports just the parent. We export independently usable components by name from
`@woodger/antd` so bundlers can omit unused variants.

| React | Svelte | What changes |
| --- | --- | --- |
| `Input.Password`, `Input.Search`, `Input.TextArea` | `InputPassword`, `InputSearch`, `TextArea` | Import only the editors you render. |
| `Form.Item`, `Form.Item.useStatus()` | `FormItem`, `FormItem.useStatus()` | The method stays with the component that owns it. |
| `DatePicker.generatePicker(adapter)` | `generatePicker(adapter)` | A single DatePicker can omit the range editor. The returned family still shares one adapter and exposes `Picker.RangePicker` and `Picker.TimePicker`. |

Methods such as `Modal.confirm` and constants such as `Table.SELECTION_COLUMN` remain on
their owners. See the [full import mapping](components/readme.md#migrating-from-01x)
and [custom date adapters](components/date-picker.md#custom-date-type).

### Table controls

[React Table](https://github.com/ant-design/ant-design/blob/984592267de88fbf9cdaecc96a56629e721c709d/components/table/InternalTable.tsx)
includes pagination, column filter panels and a row selection menu. Disabling a
control through props hides it at runtime. A bundler still has to keep the code
available for later prop changes. In this package the application supplies each
control through `components`, so the imports describe which controls can appear.

| To enable | Pass to `components` | When omitted |
| --- | --- | --- |
| Paging, including React's default ten rows per page | `pagination: Pagination` | All matching rows are available. |
| Column filter buttons and panels | `filter: TableFilter` | Supplied filter values and predicates still apply. |
| Commands in `rowSelection.selections` | `selectionMenu: TableSelectionMenu` | Checkboxes and radio buttons still work. |

For example, `pagination={{ pageSize: 20 }}` configures the pager. To enable it, also
pass `components={{ pagination: Pagination }}`. Without a pager, slicing the rows
would leave users unable to reach subsequent pages.

Table coordinates paging and row selection. Detaching and restoring the pager preserves
the page and selected rows. The controls render synchronously, including during SSR.
See the [working example](components/table.md#optional-controls),
[server checks](../../tests/package/table/table-composition.ssr.test.ts) and
[browser checks](../../tests/browser/table/table.spec.ts).

### Styles

Views import their shared and component styles automatically. Importing only a helper
such as `getMentions` does not require a stylesheet. Applications that explicitly import
`@woodger/antd/styles.css` request the complete stylesheet. The
[production builds](../development.md#consumer-bundle-sizes) check both paths.

## Svelte component contracts

- **Values and events.** Use `<Input bind:value />` to synchronize a string.
  Use `oninput` for the native event or `onValueChange` for the value. This separates
  browser events from value updates. [Input](components/input.md)
- **Refs.** A component handle and a DOM node can expose different operations.
  For Input, `bind:this` gives the handle, `bind:inputElement` the editor and
  `bind:nativeElement` the root. [Ref types](components/readme.md#derive-component-types)
- **Forms.** [React Form](https://github.com/ant-design/ant-design/blob/984592267de88fbf9cdaecc96a56629e721c709d/components/form/Form.tsx)
  defaults to horizontal layout. This package keeps its vertical
  default. Set `layout="horizontal"` to match React. A named FormItem can connect
  an editor through a `control` snippet, which makes prop and event forwarding explicit.
  [Form adapters](forms.md#control-adapters)
- **Table events.** React passes four arguments to `onChange`. Svelte passes one
  [typed change object](../../src/lib/table/table.types.ts) with the action, pagination,
  sorter and current data, plus filters and multiple sorters when applicable. Handlers
  can read the fields they need by name. [Table](components/table.md)

## Server rendering and keyboard access

Svelte snippets are opaque before rendering. For example, Layout cannot inspect its
children for a sidebar before SSR. CSS establishes the initial layout and LayoutSider
registers after mount. Set `hasSider={true}` when the server markup needs the class.
[Layout](components/layout.md)

Some controls deliberately use different markup or focus behavior to preserve keyboard
access. A sidebar collapsed to zero width makes its contents inert and moves focus
out of the hidden area. [Steps](components/steps.md) uses native buttons in a named
list and restores focus by item key. See the [sidebar checks](../../tests/browser/layout/layout.spec.ts)
and [keyboard guide](keyboard.md).

## Corrections to observed upstream behavior

The [porting registry](ant-design-porting/registry.json) records the upstream behavior
and the reason for each correction. The examples below link to the measurements or
regression tests so the original result can be checked independently.

| Case | Observed in React 6.6.8 or its dependencies | Svelte behavior |
| --- | --- | --- |
| [Anchor after a padding change](anchor-indicator-observation.md) | The active link grows from 30 to 62 px while the indicator stays at 30 px. | Recalculate the indicator after semantic style or class changes. |
| [Cascader option identity](components/cascader.md) | Joining path segments can make `[0]` and `['0']` identify the same option. | Preserve segment types and return the selected path in `onChange`. |
| [DatePicker submission](../../tests/browser/picker/picker-editor-submission.spec.ts) | Closing the panel synchronously during submission can deliver `onChange` twice. | Deliver one change for the submission. |
| [Adapter-bound RangePicker](../../tests/browser/picker/generated-picker.spec.ts) | Entering only a time can replace the endpoint's date with the browser date and reorder the range. | Keep the endpoint's date unless the input explicitly includes a date. |
| [Table tree filters](components/table.md#tree-data) | Four single-value filters on 127 matching records cause 1,198,372 predicate calls during SSR. | Reuse filtered branches. The same visible row requires 508 calls. |
| [TimePicker steps](../../src/lib/picker/time-picker.engine.test.ts) | A step of `2 ** 32` becomes zero after integer conversion, so the loop cannot advance. | Throw `RangeError` if the converted step is zero or negative. |
| [Upload list reordering](../../src/lib/upload/upload-motion.engine.test.ts) | The motion library can duplicate keys named `__proto__` or `constructor`. | Keep one row per file UID. |

## Scope

The port targets the current API of the pinned release. It excludes deprecated APIs,
including List, and the standalone `@ant-design/icons` package. Built-in component
icons remain available. See the [scope and evidence](ant-design-porting/readme.md#registry)
and [size migration](current-size-observation.md).
