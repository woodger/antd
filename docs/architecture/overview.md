# @woodger/antd architecture

This repository contains a standalone Ant Design library for Svelte 5 and TypeScript.
You can develop and test the library independently of the consuming application.

## Structure

```text
src/lib/        library components and shared subsystems
tests/package/  SSR checks for the built public package
tests/browser/  component browser checks and their fixtures
tests/reference/ shared reference data for tests
tools/          coverage registry and CSS extraction
docs/           documentation and registry data
dist/           svelte-package output, excluded from Git
.upstream/      local Ant Design reference and npm archives, excluded from Git
```

Svelte components sit alongside their types, internal modules, and unit tests.
`DatePicker`, `RangePicker`, `TimePicker`, and `TimeRangePicker` share input and panel
implementations in `picker/`. Modules used by multiple components live in directories
named for their role, such as `theme/`, `popup/`, and `virtual-list/`.

Package checks in `tests/package` and browser specs in `tests/browser` also follow component
and subsystem boundaries. The browser Vite test app uses `tests/browser/fixtures` as its root.

`package.json` declares the root entry point for components and types, the `locale/*` dictionaries,
and `styles.css`. The porting registry lives in this repository for CLI commands and checks.
Library components are independent of SvelteKit APIs, application routes, and application models.

The root entry exports component variants independently. Use `InputPassword` and
`FormItem` directly so a parent import does not retain the entire family. Methods
and constants remain on their owners. The components returned by `generatePicker`
share a caller-provided adapter and stay on that factory result.

The root entry re-exports modules without importing CSS. Views import `style/base.css`
for shared tokens, icons and motion, then the styles for their own markup. A component
stylesheet can combine the pinned vendor rules with local theme overrides. Views that
render the same markup share the same stylesheet, even when they use different scripts.
Keep CSS in `sideEffects` so bundlers retain styles for the views in use. The optional
`styles.css` entry includes every family for applications that request the full sheet.

## Component dependencies

Keep independently usable views as named exports. An import of a component also retains
the implementations reachable from its static methods and the views it can render when
its props change. The [consumer builds](../development.md#consumer-bundle-sizes) check
these boundaries on the compiled package.

| Public API | Dependencies retained by the component |
| --- | --- |
| `App.useApp`, `ConfigProvider.config` and `useConfig` | Context and configuration. App itself renders the message, notification and modal holders. |
| `Form.useForm`, `useFormInstance`, `useWatch`, `FormItem.useStatus` | Form model, subscriptions and context. The field and list components have separate exports. |
| `Mentions.getMentions`, `Tree.useTree`, `Spin.setDefaultIndicator` | Text parsing, the tree model and the indicator setting, respectively. |
| `Calendar.generateCalendar` | CalendarCore, also used by the default calendar. |
| `generatePicker` | The named adapter factory creates a family synchronously. The default DatePicker imports only the single editor. |
| `Modal.confirm`, status methods and `destroyAll` | Static holder, confirmation actions and cleanup for independently mounted dialogs. |
| Constants on Cascader, Empty, Table, TreeSelect and Upload | Selection strategies, image identifiers, column markers and upload flags. |

Table owns the rows, sort order, filters, page and selection. The caller supplies
[optional controls](../reference/components/table.md#optional-controls) through `components`.
Pagination brings in Select, TableFilter uses Dropdown, Menu and Tree, and TableSelectionMenu
uses Dropdown and Menu. Only the chosen controls need runtime imports. They render
synchronously during SSR and hydration. Removing a control at runtime preserves the table
instance and does not remove that control's import from the application bundle.

## Implementation boundaries

Tabs follows upstream's split between Tabs and TabNavList. `Tabs.svelte` owns selection and panels,
and `TabsNav.svelte` owns headers, the indicator, overflow, and keyboard interaction. The private
navigation API lets callers restore focus from a panel being hidden to its header. Panel content stays
independent of the navigation instance.

The registry resolves local files relative to this repository. Stable `integration:` references
identify evidence owned by consumers. Their file paths and browser fixture directories belong to
the consumer's repository. Consumers validate these references against the installed npm package
metadata. Test execution is checked separately.

The library tests component behavior in its own Playwright and Vite test app, which imports the
built public package and its own fixtures. The consumer owns application models, the gallery,
and its scenarios. `tools/test-boundaries.test.mjs` enforces the test app's import boundaries.

`src/lib/architecture.test.ts` enforces the runtime import boundaries. See
[UI architecture](ui.md) for dependency direction and the [readme](../../readme.md) for commands.
Shared rules are in the [development policies](https://woodger.org/development).
