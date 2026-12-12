# Review of open migration entries in 0.2.1

This snapshot covers all **202** open feature entries in the 62 affected target families
of [@woodger/antd 0.2.1](https://github.com/woodger/antd/tree/0.2.1).
The baseline is [Ant Design React 6.6.8](./upstream.md).
The [registry](./registry.json) records 197 partial and five missing entries in scope.
All are outside the required v1 subset. The excluded Icon and List families are omitted.

| Assessment | Entries | Next step |
| --- | ---: | --- |
| [Missing functionality](#missing-functionality) | 1 | Specify structured Rate transforms. |
| [Confirmed defects in Svelte](#confirmed-defects-in-svelte) | 3 | Fix two independent problems in dialog clipping and Upload hit testing. |
| [Implemented, awaiting final verification](#implemented-awaiting-final-verification) | 26 | Compare specific combinations of props, events and styles. |
| [Agreed architectural differences](#agreed-architectural-differences) | 82 | Preserve the public Svelte contracts. |
| [Intentional corrections to upstream behavior](#intentional-corrections-to-upstream-behavior) | 90 | Retain both the original observation and the regression check. |

## How to read the review

Each family and feature ID occurs once. The ID links to a relevant test, measurement,
guide or implementation. Use the same pair in the [release registry](https://github.com/woodger/antd/blob/0.2.1/docs/reference/ant-design-porting/registry.json)
to find the full note and any additional evidence. The [live coverage report](./status.md)
tracks implementation status independently. This review changes no feature state.

For a mixed entry, an observed failure takes priority, followed by a specific missing
operation, then an unresolved comparison. For the rest, the distinction is whether the
port preserves a [Svelte contract](../ant-design-differences.md) or deliberately avoids a
recorded failure in React or a delegate. An observation alone does not establish an
upstream bug. The classification reflects the existing behavior of this release and
does not imply a separate approval for each edge case.

The five registry entries marked missing concern ColorPicker, Transfer, Calendar,
Listy and Spin. Their remaining items are React-only diagnostics, internals or
composition conventions. The missing public capability below comes from a partial entry.
Four entries lack feature-level evidence links. For AutoComplete `extended-api`,
ColorPicker `advanced-trigger-theme`, Popover `gap-1` and Spin `development-warnings`,
the tables link directly to related browser cases. These links establish the existing
surface only.

## Work order

1. Add regression cases for the two failures below before changing shared code.
   Check that clicks outside the clip leave the editor focused and that preview
   actions never target a neighboring file.
2. Decide the behavior of structured Rate values. The [public token type](../../../src/lib/theme/theme-component-token.types.ts)
   accepts arrays and CSS objects. [Recorded hover and focus cases](../components/rate.md)
   show no transform in React and a fallback scale of 1.1 in Svelte. Define array order,
   marker handling and override precedence without losing the disabled state.
3. Verify the shared provider, popup and Tooltip settings before their consumers.
   Then check Select and AutoComplete editors, picker callbacks, and the remaining
   per-component cases. Compare the configured value, visible DOM, callback order
   and retained focus where applicable. Keep SSR and hydration evidence separate.

Counts describe registry entries, not independent fixes or a percentage of effort.
The review uses existing evidence and targeted browser comparisons. It does not certify
the full browser suite, external consumer integrations or API outside these entries.

The registry check against the pinned checkout and all 12 registry tests passed.
All 367 cases in the four linked browser suites passed on a fresh build, including
44 [Drawer](../../../tests/browser/drawer/drawer-ancestor-clip.spec.ts),
10 [Modal](../../../tests/browser/modal/modal-ancestor-clip.spec.ts),
22 [Rate](../../../tests/browser/rate/rate-theme.spec.ts) and
291 [Upload](../../../tests/browser/upload/upload-theme.spec.ts) cases.
The additional click comparisons below test whether the observed behavior is usable.

## Missing functionality

The theme accepts a public value that the renderer cannot apply.

| Family | Registry ID and evidence | Missing behavior |
| --- | --- | --- |
| Rate | [`native-structured-transform`](../../../tests/browser/rate/rate-theme.spec.ts) | The type accepts structured `starHoverScale` values, but the renderer ignores arrays and CSS objects. Define their precedence before implementing it. React drops the declaration, so retain a usable fallback. |

## Confirmed defects in Svelte

These failures affect observable behavior. An identical failure in React still counts here when Svelte reproduces it.

| Family | Registry ID and evidence | Finding and next step |
| --- | --- | --- |
| Drawer | [`popup-container-svg-clip-opaque`](../../../src/lib/dialog/dialog-svg-clip.dom.ts) | Projected SVG text can leave the mask clickable outside the clip. Fix the shared dialog clip calculation and test real clicks. External SVG geometry still needs separate coverage. |
| Modal | [`modal-local-container-layout`](../../../src/lib/dialog/dialog-ancestor-clip.dom.ts) | A click outside the projected text outline dismissed a local Modal, as in Drawer. Keep the existing geometry, focus and scroll cases as controls. |
| Upload | [`zero-card-overlap`](../../../tests/browser/upload/upload-theme.spec.ts) | With `pictureCardSize` set to zero, the first card's center targets the second preview in both builds. Prevent cross-file hit targets and keep the original measurement. |

### Reproducing the dialog dismissal

The two dialog entries share the [SVG outline reader](../../../src/lib/dialog/dialog-svg-clip.dom.ts)
and [ancestor clip projection](../../../src/lib/dialog/dialog-ancestor-clip.dom.ts).
The reader cannot extract a contour from an SVG `<text>` element. A browser can apply the
original clip directly for an affine transform. The perspective path lacks that fallback.

1. Use the [Drawer portal scene](../../../tests/browser/fixtures/drawer-ancestor-clip-cases.ts)
   at `/?fixture=drawer-portal&sample=ancestor-svg-perspective` with a 1300 × 1000 viewport.
   For [Modal](../../../tests/browser/fixtures/modal-ancestor-clip-cases.ts), use
   `/modal-layout.html?profile=local-clip-svg-instance-ellipse` at 1200 × 780.
2. Before opening, replace the scene's clip definition with the SVG below. Keep
   the original clip ID, `drawer-portal-clip` or `local-modal-clip`. Use a zero-size
   SVG without a viewBox or pointer-event overrides. Keep the frame, perspective
   and host transform unchanged.
3. Open the dialog with motion disabled. In separate fresh pages click inside the
   glyph and just outside it. Compare a real pointer click with the same host and
   clip in React 18.3.1 using the unmodified Ant Design 6.6.8 browser bundle.
   For React Drawer use `getContainer={false}` and size 238. For React Modal
   use the local host, centered, width 280, height 160 and no footer.

```html
<svg width="0" height="0" aria-hidden="true">
  <defs>
    <clipPath id="drawer-portal-clip" clipPathUnits="userSpaceOnUse">
      <text x="97" y="210" font-size="150px">Drawer</text>
    </clipPath>
  </defs>
</svg>
```

| Screen point in CSS pixels | React dismissal callback | Svelte dialog after click |
| --- | --- | --- |
| (250, 165) inside the glyph | Called | Closed |
| (234, 247) outside the glyph | Silent | **Closed** |

Both components produced these results twice in Chromium. Verify the glyph hit
in React before reusing the coordinates with different fonts. The existing ellipse
and polygon tests use measurable shapes. The text variant above was a separate probe.

### Reproducing the overlapping Upload actions

Open `/?fixture=upload-theme` at 1400 × 1200. Select the `card-hover` mode and
the indicated preset. Move the pointer outside the list, then to the center of the
first `.ant-upload-list-item`. Click and inspect the Upload theme events output.

| Preset | First row box | Hovered row | Action in both builds |
| --- | --- | --- | --- |
| `default` | 102 × 102 px | First | `download:note.txt` |
| `zero-metrics` | 18 × 18 px | Second | `preview:broken.txt` |

The click comparison ran twice per preset using the same two files, a 600 px host
and download enabled in both implementations. The zero preset sets
`pictureCardSize: 0` and `actionsColor: 'transparent'`.
The [React capture](../../../tests/browser/fixtures/ant-design-upload-theme-reference.json)
records the hover indices. The [comparison](../../../tests/browser/upload/upload-theme.spec.ts)
asserts equality with React, so it passes even when the wrong card receives the pointer.
Keep this case separate from a decision on the minimum supported card size.

## Implemented, awaiting final verification

Each row identifies an existing implementation and the comparison needed to settle its scope. A remaining question alone does not establish a failure.

| Family | Registry ID and evidence | What to verify |
| --- | --- | --- |
| AutoComplete | [`extended-api`](../../../tests/browser/auto-complete/auto-complete-query-owner.spec.ts) | Compare search and change callback order for a controlled string, multiline paste and immediate dismissal. Option mapping and render hooks already exist. |
| AutoComplete | [`component-renderers`](../../../tests/browser/auto-complete/auto-complete-textarea-reset.spec.ts) | Test replacing a custom input or textarea during editing, including nullable values and composite refs. A value-only input capture cannot establish textarea parity. |
| Avatar | [`advanced-api`](../components/avatar-group.md) | Compare `max.popover` with effective Popover options, including controlled visibility and replacement content. The +N trigger stays a native button. |
| Breadcrumb | [`global-config`](../../../tests/browser/breadcrumb/breadcrumb-menu-options.spec.ts) | Compare the remaining nested menu options with Dropdown and Menu. Preserve the native link target and command cancellation rules. |
| Card | [`global-config`](../../../tests/browser/card/card-tab-owner.spec.ts) | Compare `tabProps` against the current Tabs surface for editing, overflow and live resizing, particularly tab identity and focus. Card prefix work is separate. |
| Cascader | [`source-local-popup-padding`](../../../tests/browser/cascader/cascader-prefix.spec.ts) | A local prefix leaves extra Select padding in React. Compare column geometry with and without the explicit zero-padding control before deciding which default to keep. |
| ConfigProvider | [`gap-1`](../theme-context.md) | Verify that all 67 style factories consume the intended tokens on actual roots, including hash and variable classes, resets and extracted CSS. The token records alone cannot prove this. |
| ConfigProvider | [`popup-container`](../../../tests/browser/popup/popup-container.spec.ts) | Review getter precedence and host replacement across popup consumers, including omitted versus `undefined` props and SSR. Tour and Mentions intentionally ignore the global getter. |
| ConfigProvider | [`shared-prefix`](../../../tests/browser/config-provider/config-prefix.spec.ts) | Cross-check inherited, local and reset prefixes on every nested child and detached popup. Compare computed styles as well as the class names. |
| ConfigProvider | [`virtual-list-default`](../../../tests/browser/tree/tree-virtual.spec.ts) | Check explicit `undefined` and `false` across Tree, TreeSelect, Listy, Select and AutoComplete. Cover numeric zero popup width separately. Table takes a local virtual flag. |
| DatePicker | [`extended-api`](../../../tests/browser/picker/generated-picker.spec.ts) | Compare the remaining event sequences when switching modes with a custom adapter. Keep the editor mounted when the adapter needs an explicit format. |
| DatePicker | [`global-parity`](../../../tests/browser/picker/picker-alignment.spec.ts) | Check flip, offset and retained panel geometry during custom transitions. Existing default placement and portal captures cover only part of that matrix. |
| Drawer | [`popup-container`](../../../tests/browser/drawer/drawer-container-timing.spec.ts) | Check initial host choice, replacement during visibility callbacks and hydration together. Verify focus restoration and one notification in the committed host. |
| Form | [`feedback-icons`](../../../tests/browser/form/form-feedback.spec.ts) | Cross-check feedback toggles across the connected fields and strict hydration. Keep the tested focus recovery when InputSearch replaces its editor. |
| InputNumber | [`advanced-theme`](../../../tests/browser/theme/control-theme.spec.ts) | Compare compact and focused spinner styles with token overrides. Prefixes and feedback work. The registry names no specific failing public style option. |
| Popover | [`gap-1`](../../../tests/browser/popover/popover-align.spec.ts) | Compare the public Popover options with the placement, motion, shared tooltip and cache cases. Identify any remaining public renderer options. |
| Radio | [`source-wrapper-badge-observations`](../../../tests/browser/radio/radio-prefix.spec.ts) | Measure adjoining horizontal borders when a Badge wraps a RadioButton. The React selector misses this DOM. Local checked styling already reflects `defaultChecked`. |
| Rate | [`extended-api`](../../../tests/browser/rate/rate-tooltip-anchor.spec.ts) | Check per-star Tooltip options against the shared implementation, including the two container getters. Avoid duplicating the tooltip implementation. |
| Select | [`native-empty-zero-and-close`](../../../tests/browser/select/select-tags.spec.ts) | Retain visible numeric zero. Recheck immediate `Escape` then `Enter` against settled input, comparing the raw and trimmed tag metadata before classifying the timing difference. |
| Select | [`extended-api`](../../../tests/browser/select/select-query-owner.spec.ts) | Compare controlled search, selection and close callbacks across single, multiple and tags modes. Labels, field mapping, rendering and placement have separate evidence. |
| Select | [`component-renderers`](../../../tests/browser/select/select-components-controlled-removal.spec.ts) | Cross-check composite refs and callback order when responsive tags, custom editors and removal interact. Count mounted output separately from unused React elements. |
| Slider | [`range-tooltip`](../../../tests/browser/slider/slider-tooltip.spec.ts) | Compare the current `SliderTooltipConfig` with effective props after Slider applies its own overrides. Check single, pinned and active handles and retain disabled suppression. |
| Table | [`component-theme`](../../../tests/browser/table/table-theme.spec.ts) | Check token overrides on ordinary, sticky and virtual scrollbars. Verify that a locally set 11 px variable survives duplicate registration, where React resets it to 7 px. |
| Tabs | [`overflow`](../../../tests/browser/tabs/tabs-overflow.spec.ts) | Reconcile the More menu with the separate placement and render cases. Verify hidden-item focus and nested output using the valid single-root React control. |
| Tree | [`native-nonselectable-selection`](../../../tests/browser/tree/tree-prefix.spec.ts) | Check selected paint and interaction separately for `selectable=false`. The per-node React control reproduces the paint but cannot prove global selection semantics. |
| Typography | [`advanced-source-api`](../../../tests/browser/typography/typography-tooltip-lifecycle.spec.ts) | Check the remaining forwarded Tooltip options against the public Typography types. The owner, delay and removal cases already cover the callback lifetime. |

## Agreed architectural differences

Keep these existing Svelte contracts. React development diagnostics, private instances and deprecated APIs are outside the target.

| Family | Registry ID and evidence | Behavior to preserve |
| --- | --- | --- |
| Alert | [`native-boundaries`](../../../tests/browser/alert/alert.spec.ts) | Retain the native alert `role`, localized close name, hit area, motion and ref lifetime. The close callback order has separate coverage. |
| Alert | [`shared-config`](../../../tests/browser/config-provider/structure-prefix.spec.ts) | Prefixes are implemented. React-only diagnostics stay outside the native alert lifecycle. |
| Alert | [`boundary-framework`](../../../tests/browser/alert/alert-boundary.spec.ts) | The boundary reports the JavaScript stack and resets by remount. React component stacks and class instance methods do not exist in Svelte. |
| App | [`native-context-lifecycle`](../../../tests/browser/app/app.spec.ts) | Preserve context API identity when configuration changes and settle outstanding confirmations when the holder disappears. |
| AutoComplete | [`native-semantic-popup-contracts`](../../../tests/browser/select/select-surface.spec.ts) | Keep the outer class, input and semantic popup targets distinct. Closed snippets retain their own reactive dependencies. |
| Avatar | [`source-fresh-cache`](../../../tests/browser/popover/popover-lifecycle.spec.ts) | AvatarGroup caches closed values and styling slots. A captured snippet can still react without replacing the overflow button. |
| Badge | [`native-boundaries`](../../../tests/browser/badge/badge-count.spec.ts) | Keep finite numeric counts, normalized offsets and accessible labels. Direct styles target the root and the indicator has its own slot. |
| BorderBeam | [`react-ref`](../../../tests/browser/border-beam/border-beam.spec.ts) | The target is explicit. Render the snippet without inserting a wrapper or cloning its children to compose a React ref. |
| Button | [`cjk-snippet`](../../../tests/browser/button/button-spacing.spec.ts) | Two Chinese characters in a scalar label can include a space during SSR. A snippet keeps its own nodes and receives CSS spacing after measurement. |
| Calendar | [`theme-prefix-diagnostics`](../components/calendar.md) | Calendar uses a date adapter, snippets, native binding and provider locales. React warnings stay out. Track child Select and Radio options with their owners. |
| Card | [`semantic-native-defaults`](../../../tests/package/card/card-config.ssr.test.ts) | Semantic callbacks keep `false` defaults for `loading` and `hoverable` and an empty `tabProps` object even when the caller omits them. |
| Carousel | [`svelte-content-refs`](../../../tests/browser/carousel/carousel.spec.ts) | Each carousel clone owns its slide snippet. A typed handle replaces the class instance and has no inner slider in `unslick` mode. |
| Cascader | [`advanced-api`](../../../tests/reference/ant-design-cascader-search-diagnostics-reference.json) | Nullable paths and unlimited search survive nonpositive limits. The development console warnings have no production counterpart. |
| Cascader | [`native-panel-root-direction`](../../../tests/browser/cascader/cascader-prefix.spec.ts) | The panel puts `dir` on the root. React applies RTL inside its columns and can leave the root LTR. |
| Cascader | [`native-popup-motion-frame`](../../../tests/browser/cascader/cascader-motion.spec.ts) | A fixed top layer projects motion and preserves an initially open hidden SSR shell. React positions an absolute popup after mount. |
| Checkbox | [`native-boundary`](../components/checkbox.md) | Native fieldsets, reset, mixed state and DOM change events determine the group binding and form submission. |
| Checkbox | [`advanced-theme`](../../../tests/browser/wave/wave.spec.ts) | Component tokens, Wave and prefixes work. Keep native compact styling and exclude development diagnostics and React internals. |
| Collapse | [`native-boundaries`](../../../tests/browser/collapse/collapse.spec.ts) | The header is a native button with a separate extra action and a named region. Preserve Space activation, SSR and focus. |
| Collapse | [`shared-config`](../../../tests/browser/config-provider/structure-prefix.spec.ts) | Local and shared prefixes and object styles already work. React development warnings have no Svelte runtime equivalent. |
| Collapse | [`item-dom-api`](../../../tests/browser/collapse/collapse-source.spec.ts) | Item attributes and capture handlers use DOM events. Callback refs run after DOM updates. Expand icons receive serialized CSS. |
| ColorPicker | [`native-boundary`](../../../tests/browser/color-picker/color-picker.spec.ts) | Use buttons, a native popover and snippets for the trigger and panel. Rich form labels keep a stable accessible association. |
| ColorPicker | [`advanced-trigger-theme`](../../../tests/browser/color-picker/color-picker-render-producer.spec.ts) | The missing items are React diagnostics and the internal PurePanel entry. Public panel customization uses `panelRender`. |
| ConfigProvider | [`native-legacy-prefix-namespace`](../../../tests/browser/config-provider/config-prefix.spec.ts) | Without a source theme keep the existing colors and `ant` variable namespace. A source theme follows the configured variable prefix and class fallback. |
| Descriptions | [`semantic-native-defaults`](../../../tests/package/descriptions/descriptions-config.ssr.test.ts) | Preserve `bordered=false`, horizontal layout and `colon=true` in semantic callbacks when the caller omits those props. |
| Divider | [`source-extras`](../../../tests/browser/config-provider/core-prefix.spec.ts) | Prefixes work. The vertical divider uses native content and ARIA rules without React's development warning. |
| Empty | [`native-boundaries`](../../../tests/browser/empty/empty.spec.ts) | Preserve the built-in image aliases and remove the wrapper for image=`false`. Keep decorative SVGs and native accessibility rules. |
| Empty | [`shared-config`](../../../tests/browser/config-provider/status-prefix.spec.ts) | Both prefix levels work. The remaining console diagnostics belong to React development builds. |
| Form | [`gap-1`](../forms.md) | A control snippet forwards values and events explicitly. Native form events and bindings replace child cloning and JSX refs. |
| Input | [`input-remaining`](../../../tests/browser/theme/control-theme.spec.ts) | String bindings, native handles and hidden inputs remain public. Token CSS and independent Search, Password and OTP prefixes already work. |
| Input | [`textarea-remaining`](../../../tests/browser/theme/control-theme.spec.ts) | TextArea shares Input token preparation and prefixes. Its editor keeps a string binding and native selection and ref semantics. |
| InputNumber | [`native-boundary`](../components/input-number.md) | Numeric mode uses a strict finite parser, safe bounds and commit rules. String mode follows decimal arithmetic. |
| Listy | [`advanced-theme`](../components/listy.md) | Listy exposes snippets, bindings and native scroll events. React key warnings and SyntheticEvent are outside the port. |
| Menu | [`overflow-motion`](../../../tests/browser/menu/menu-motion.spec.ts) | Inline collapse and popup motion use DOM elements, CSS phases and reduced motion. React render props and internal refs stay private. |
| Pagination | [`advanced-api`](../../../tests/browser/pagination/pagination-size-value.spec.ts) | The built-in changer accepts one numeric page size. A snippet can replace it. React multiple and tags modes can produce a `NaN` range. |
| Popconfirm | [`source-fresh-cache`](../../../tests/browser/popover/popover-lifecycle.spec.ts) | Cache closed title and description values while preserving reactive snippets, focus and pending action guards. |
| Popover | [`source-fresh-cache`](../../../tests/browser/popover/popover-lifecycle.spec.ts) | Cache closed scalar titles, content, IDs and inner styles. Live snippet captures and outer styles retain their own lifecycle. |
| Progress | [`global-prefix-warnings`](../../../tests/browser/config-provider/status-prefix.spec.ts) | The provider prefix is wired. React development warnings do not affect the rendered progress indicator. |
| Progress | [`native-boundaries`](../../../src/lib/progress/progress.types.ts) | Limit object sizes to lines. The React circle and dashboard implementation reads numbers and pairs despite its wider type. Retain bounded SVG geometry and passive formatters. |
| QRCode | [`theme-prefix-diagnostics`](../../../tests/browser/config-provider/widget-prefix.spec.ts) | Keep runtime rendering for empty values and low correction levels without the React development warnings. Prefixes and theme aliases are covered. |
| Radio | [`native-boundary`](../components/radio.md) | Native group disablement, reset, required state and DOM change events govern selection. Semantic checked state reflects the bound value. |
| Radio | [`advanced-theme`](../../../tests/browser/wave/wave.spec.ts) | Keep the native theme defaults alongside Wave and token CSS. React-only diagnostics and internal statics do not gate the radio controls. |
| Result | [`native-boundaries`](../../../tests/browser/result/result.spec.ts) | A named group, heading and decorative icons preserve accessible structure. Private SVG markup and framework markers can differ. |
| Result | [`shared-config`](../../../tests/browser/config-provider/status-prefix.spec.ts) | Shared and local prefixes are implemented. React development diagnostics do not change Result rendering. |
| Segmented | [`native-semantic-props`](../../../tests/package/segmented/segmented-config.ssr.test.ts) | Semantic callbacks receive the generated radio group name and normalized flags. Local size remains `undefined` when omitted. |
| Select | [`native-controlled-search-close`](../../../tests/browser/select/select-search-release.spec.ts) | Closing clears internal search but preserves the owner's query without a synthetic empty `onSearch`. |
| Select | [`native-selected-value-contracts`](../../../tests/browser/select/select-value-native.spec.ts) | Keep the bound value authoritative, distinguish strings from numbers, update labels reactively and preserve the native caret. |
| Select | [`native-semantic-popup-contracts`](../../../tests/browser/select/select-surface.spec.ts) | Outer class and CSS text stay on the wrapper. Semantic root styles target the control. Closed snippets keep their reactive state. |
| Skeleton | [`native-boundaries`](../../../tests/browser/skeleton/skeleton.spec.ts) | Keep native loading status, reduced motion and responsive wrappers. Standalone Avatar, Button and Input skeletons inherit component size. |
| Slider | [`native-adapter`](../../../tests/browser/slider/slider-range.spec.ts) | The native thumb keeps keyboard and ARIA semantics. The change callback precedes the binding update and the value callback follows it. |
| Slider | [`single-source-api`](../../../tests/browser/slider/slider-scalar.spec.ts) | A rejected or cancelled gesture cannot complete an unaccepted change. Scalar marks, keys and steps use the native value grid. |
| Spin | [`development-warnings`](../../../tests/browser/spin/spin-source.spec.ts) | Development warnings and React `displayName` are outside the runtime. The public default indicator method remains available. |
| Splitter | [`native-swapped-snippets`](../../../tests/browser/splitter/splitter-panels.spec.ts) | The pane keeps its measured size. Replacing its snippet remounts the editor. A stable snippet preserves the editor and draft. |
| Splitter | [`native-direction-inheritance`](../../../tests/browser/splitter/splitter-theme.spec.ts) | The provider sets a real `dir` attribute. React needs an external RTL host for the same inherited direction. |
| Statistic | [`source-theme-boundaries`](../../../tests/browser/statistic/statistic-theme.spec.ts) | Inherit the provider's real text direction and keep an accessible Skeleton wrapper during loading. Skeleton owns its padding tokens. |
| Switch | [`native-boundary`](../components/switch.md) | Preserve form submission, cancellable reset and click, and explicit `aria-checked=false` after release of control. |
| Switch | [`advanced-theme`](../../../tests/browser/wave/wave.spec.ts) | Prefixes, token algorithms and Wave are connected. Keep native theme defaults and omit React diagnostics and internal statics. |
| Tabs | [`tab-scroll`](../../../tests/browser/tabs/tabs-indicator.spec.ts) | Report physical direction on native scrolling. Browsers may merge adjacent events and handle touch panning themselves. |
| Tabs | [`legacy-destroy`](../../../tests/browser/tabs/tabs-destroy.spec.ts) | An explicit item `destroyOnHidden` overrides the root, including `false`. Two recorded React cases give the root priority. |
| Tabs | [`extended-api`](../components/tabs.md) | Items, snippets and a native root binding replace React child inspection and instance refs. The deprecated pane API stays out. |
| Tag | [`native-boundaries`](../../../tests/browser/tag/tag.spec.ts) | Closing and toggling use native buttons, `Enter` and `aria-pressed`. Snippets supply the close icon and group labels. |
| TimePicker | [`advanced-api`](../components/time-picker.md) | Single, multiple and factory panels use Svelte snippets with their own lifetime. Keep the step overflow guard and omit React diagnostics. |
| Tooltip | [`fresh-cache`](../../../tests/browser/tooltip/tooltip-lifecycle.spec.ts) | With `fresh=false` the closed body keeps its last open content and inner style. Snippet state and outer styles remain reactive. |
| Transfer | [`advanced-api`](../components/transfer.md) | Snippets and handlers implement actions, lists and footers. React element cloning and instance refs stay outside the public contract. |
| Transfer | [`native-remove-font`](../../../tests/browser/transfer/transfer-theme.spec.ts) | The remove button inherits its row's font so it follows Transfer theme changes. React leaves the browser font in place. |
| Transfer | [`native-empty-fallback`](../../../tests/browser/transfer/transfer-theme.spec.ts) | Without `renderEmpty`, keep the existing simple Empty. React's small variant is a different fallback. |
| Tree | [`native-style-placement`](../../../tests/browser/tree/tree-theme.spec.ts) | Direct style belongs to the outer tree. Compare that layer with the React root slot separately from viewport styling. |
| Tree | [`native-pointer-keyboard-continuity`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Standalone Tree preserves the keyboard row after pointer actions. TreeSelect separately follows the pointer-driven active state. |
| TreeSelect | [`native-checkable-mode-identity`](../../../tests/browser/tree-select/tree-select-checkable.spec.ts) | Changing checkable mode preserves the native input, ref and focus. The React editor can remount between single and multiple modes. |
| TreeSelect | [`native-strict-only-checkbox`](../../../tests/browser/tree-select/tree-select-checkable.spec.ts) | Strict-only checking retains the inner checkbox element for consistent native markup, even without an explicit `treeCheckable` setting. |
| TreeSelect | [`native-lazy-search-expansion`](../../../tests/browser/tree-select/tree-select.spec.ts) | Clearing a search leaves an unloaded branch collapsed. An explicit expansion loads it and allows a retry. |
| TreeSelect | [`native-rich-tag-tooltip`](../../../tests/browser/tree-select/tree-select-tags-native.spec.ts) | Keep a readable title and remove-button name for rich labels even when the displayed label is a snippet. |
| TreeSelect | [`native-trigger-event-boundary`](../../../tests/browser/tree-select/tree-select-trigger.spec.ts) | Use native event cancellation and let Space request opening only once. A repeated open request cannot toggle an already open editor closed. |
| TreeSelect | [`native-multiple-search-default`](../../../tests/browser/tree-select/tree-select-pointer.spec.ts) | Follow the documented searchable multiple default. The recorded React runtime defaults to readonly. Explicit `false` stays available. |
| TreeSelect | [`native-closed-search-input`](../../../tests/browser/tree-select/tree-select-token.spec.ts) | A closed single input shows its selected label and preserves controlled search separately. Committed composition still opens and filters. |
| TreeSelect | [`native-component-event-boundary`](../../../tests/browser/tree-select/tree-select-root.spec.ts) | Native cancellation follows the event's cancelable flag. Removing a connected composite can fire synchronous blur, with no late events. |
| TreeSelect | [`native-component-aria`](../../../tests/browser/tree-select/tree-select-input.spec.ts) | A custom editor keeps tree-specific ARIA relationships and the existing field help ID instead of adopting listbox references. |
| TreeSelect | [`native-component-overflow-layout`](../../../tests/browser/tree-select/tree-select-input-responsive.spec.ts) | A custom responsive input uses a measurable SSR shell and portal styles. Preserve the native fallback when no containing block is available. |
| TreeSelect | [`native-popup-motion-frame`](../../../tests/browser/tree-select/tree-select-motion.spec.ts) | A fixed top layer projects popup motion onto the browser animation timeline. Reopening retains the editor and draft. |
| TreeSelect | [`native-popup-motion-cache`](../../../tests/browser/tree-select/tree-select-motion.spec.ts) | Retain refs, reactive popup content and context across motion changes. Initially open SSR uses a hidden shell. |
| TreeSelect | [`native-dir-owner`](../../../tests/browser/tree-select/tree-select-inert-api.spec.ts) | Keep inherited direction separate from native `dir` on the root and editor, including `auto` and `null`. |
| Typography | [`opaque-snippets`](../../../tests/browser/typography/typography.spec.ts) | Copy and edit can read mounted text. Rich snippets stay atomic during truncation and need explicit text for initial SSR editing. |
| Upload | [`extended-api`](../../../tests/browser/upload/upload-ref.spec.ts) | The handle exposes batch, progress, result, file list and abort operations. Private uploader state and React base methods stay internal. |

## Intentional corrections to upstream behavior

Keep the recorded React result and protect the corrected behavior separately. These assessments describe the port’s choices, without claiming that upstream maintainers have accepted a bug report.

| Family | Registry ID and evidence | Behavior to preserve |
| --- | --- | --- |
| Anchor | [`upstream-indicator-style-updates`](../../../tests/browser/anchor/anchor-config.spec.ts) | Recalculate the indicator after title padding changes. In React the link grows from 30 to 62 px while the marker stays at 30 px. |
| Anchor | [`source-local-item-prefix`](../../../tests/browser/anchor/anchor-prefix.spec.ts) | Propagate the Anchor prefix to links so the active title and indicator remain measurable. Explicit link overrides still win. |
| BorderBeam | [`source-shared-class-cache`](../../../tests/browser/border-beam/beam-global.spec.ts) | Scope the beam rules by provider and local class. React can apply the parent namespace after a nested prefix change. |
| Breadcrumb | [`source-local-separator-prefix`](../../../tests/browser/breadcrumb/breadcrumb-prefix.spec.ts) | Both automatic and explicit separators use the trail's local prefix so a different provider prefix cannot remove their spacing. |
| Card | [`prefix-owner-cache-observations`](../../../tests/browser/card/card-prefix.spec.ts) | Propagate the Card prefix to Meta and Grid and isolate cached styles in nested providers. Respect explicit child overrides. |
| Cascader | [`native-tag-text-unicode`](../../../tests/browser/select/select-tag-text.spec.ts) | Do not leave half of a surrogate pair when truncating a tag. Preserve the full path and title. |
| Cascader | [`native-full-fit-responsive-tags`](../../../tests/browser/select/select-responsive-tags.spec.ts) | Check whether all tags fit before reserving space for a long remainder. The measurement is shared with Select, whose capture supplies the control. |
| Checkbox | [`source-prefix-cache-observation`](../../../tests/browser/checkbox/checkbox-prefix.spec.ts) | Scope the nested Row selector per provider. React can reuse the first namespace for the same local checkbox class. |
| ColorPicker | [`source-cached-child-prefix`](../../../tests/browser/color-picker/color-picker-prefix.spec.ts) | On a provider change, resolve child control classes again. Reusing the first selector breaks colors under the new prefix. |
| ConfigProvider | [`native-target-shadow-root`](../../../tests/package/popup/target-container.ssr.test.ts) | Restrict scroll targets to Window or HTMLElement. The broader React declaration accepts a ShadowRoot that crashes Affix and Anchor during measurement. Popup hosts are separate. |
| ConfigProvider | [`native-target-reconfiguration`](../../../tests/browser/popup/target-container.spec.ts) | Changing the target moves Affix listeners and updates geometry immediately. React can keep the previous position until a manual update. |
| DatePicker | [`datetime-format-literals`](../../../tests/browser/picker/datetime-config.spec.ts) | Ignore bracketed literals when selecting time units. React reads H and s in `[Hours]` as formatting instructions. |
| Descriptions | [`prefix-table-observation`](../../../tests/browser/descriptions/descriptions-prefix.spec.ts) | Keep the expanded Table row layout with a local Descriptions prefix. React's global-only selector misses the inner view. |
| Descriptions | [`native-responsive-token-updates`](../../../tests/browser/descriptions/descriptions-breakpoints.spec.ts) | Replace breakpoint subscriptions when tokens change. React's live observer can keep the old column thresholds. |
| FloatButton | [`group-control-release-motion`](../../../tests/browser/float-button/float-group-owner.spec.ts) | Releasing controlled open state closes the group. React can leave the list visible beside the closed icon. |
| FloatButton | [`prefix-owner-cache-observations`](../../../tests/browser/float-button/float-button-prefix.spec.ts) | Group children inherit their parent prefix unless overridden. BackTop progress styles stay isolated when two providers share a local class. |
| Image | [`preview-native-metadata`](../../../tests/browser/image/image-preview-metadata.spec.ts) | Retain the active item's alt in a group and provide a localized dialog name. Omit an empty DOM src without rewriting snippet input. |
| Image | [`preview-native-motion`](../../../tests/browser/image/image-motion.spec.ts) | Finish exit when CSS is absent, including disabling an open group preview. React can leave it visible. Respect reduced motion and release the scroll lock after exit. |
| Layout | [`native-standalone-sections`](../../../tests/browser/layout/layout-theme.spec.ts) | Standalone sections get Layout variables before hydration. In React a configured 72 px header measured 22 px outside Layout. |
| Layout | [`native-style-shorthand-reset`](../../../tests/browser/layout/layout-config.spec.ts) | Removing local `paddingTop` restores the provider's 13 px. React left 0 px until remount. |
| Layout | [`native-prefix-style-collisions`](../../../tests/browser/layout/layout-prefix.spec.ts) | Role-specific selectors isolate colliding Layout and Sider prefixes. Custom section classes keep their own padding and background. |
| Listy | [`source-stale-virtual-estimate`](../../../tests/browser/listy/listy-theme.spec.ts) | Refresh the virtual window when the estimated height changes even if measured rows have not resized. Preserve the existing row cache. |
| Masonry | [`native-source-scope-marker`](../../../tests/browser/masonry/masonry-theme.spec.ts) | Apply the variable scope to the Masonry root. React registers the rule but omits its marker, losing the configured font size. |
| Masonry | [`native-zero-duration-completion`](../../../tests/browser/masonry/masonry-theme.spec.ts) | Finish a zero-duration leave after paint when there is no animation to signal completion. React can strand the departing item. |
| Masonry | [`source-rtl-prefix-alias`](../../../tests/browser/masonry/masonry-prefix.spec.ts) | A local class named `ant-masonry-rtl` cannot reverse an LTR grid through a selector collision. |
| Masonry | [`native-responsive-token-updates`](../../../tests/browser/config-provider/responsive-controls.spec.ts) | Rebuild breakpoint queries on token changes so the live layout matches a fresh mount without losing focus. |
| Message | [`source-programmatic-completion`](../../../tests/browser/message/message-api.spec.ts) | Calling a handle, destroying by key or evicting a message settles the wait and calls `onClose`. Unmount resolves `false`. React can leave the wait pending. |
| Message | [`source-long-word-overflow`](../../../tests/browser/message/message-theme.spec.ts) | Wrap unbroken text inside the message card. React can overflow the viewport with a long word. |
| Message | [`source-stale-prefix-status`](../../../tests/browser/message/message-prefix.spec.ts) | Refresh status classes on visible messages after a prefix change without reopening them or extending their timers. |
| Modal | [`source-modal-motion-missing-rules`](../../../tests/browser/modal/modal-motion.spec.ts) | Finish a motion phase without matching CSS rules. React can leave the wrapper visible and omit completion callbacks. |
| Modal | [`source-confirm-null-autofocus`](../../../tests/browser/modal/modal-interaction.spec.ts) | An explicit `autoFocusButton: null` cancels button autofocus. React can still focus OK. Keep the initial default when the option is omitted. |
| Modal | [`native-zero-title`](../../../tests/browser/modal/modal-content.spec.ts) | Render a numeric zero title as a heading and use it for the dialog name. React loses both. |
| Modal | [`native-explicit-aria`](../../../tests/browser/modal/modal-content.spec.ts) | Apply explicit accessible names to the dialog with the correct precedence. React can discard aria-label and aria-labelledby. |
| Modal | [`native-destroy-result`](../../../tests/browser/modal/modal-controller.spec.ts) | Destroying a confirmation or removing its holder resolves the pending result as `false`. Late promises cannot reopen it or invoke cancel. |
| Modal | [`native-confirm-header-prefix`](../../../tests/browser/modal/modal-prefix.spec.ts) | A local prefix must not create a duplicate confirmation heading. React's global header selector misses the local class. |
| Modal | [`source-prefix-footer-cache`](../../../tests/browser/modal/modal-prefix.spec.ts) | Keep the second footer button's 8 px margin when nested providers reuse a local class. React can reuse the outer selector. |
| Notification | [`source-status-background-observation`](../../../tests/browser/notification/notification-theme.spec.ts) | Preserve explicit status backgrounds even when equal to a default. Resolve variables under the correct prefix to prevent cross-theme leakage. |
| Notification | [`source-width-observation`](../../../tests/browser/notification/notification-theme.spec.ts) | Keep the close control reachable for an `undefined` width and constrain actions at zero width. React can place the target off screen. |
| Notification | [`native-notification-close-controls`](../../../tests/browser/notification/notification.spec.ts) | Honor disabled close controls and hide the button for a resolved `false` or `null` icon. React can leave a clickable or empty control. |
| Notification | [`source-notification-fifo-close`](../../../tests/browser/notification/notification-api.spec.ts) | Notify the oldest card's owner when `maxCount` evicts it, including before its first paint. React can omit `onClose`. |
| Notification | [`source-stale-prefix-status`](../../../tests/browser/notification/notification-prefix.spec.ts) | Refresh visible status classes when the prefix changes without resetting the queue or extending card lifetimes. |
| Pagination | [`native-responsive-token-updates`](../../../tests/browser/config-provider/responsive-controls.spec.ts) | Refresh page-size breakpoints when tokens change. React retains the previous subscriptions until remount. |
| Select | [`native-whitespace-tag`](../../../tests/browser/select/select-tags.spec.ts) | Do not synthesize a blank tag on `Enter` or paste when blur would reject it. Keep explicit whitespace options and nonblank padded values. |
| Select | [`native-disabled-token`](../../../tests/browser/select/select-token-separators.spec.ts) | Token splitting cannot select a disabled option. Existing disabled selections remain intact. |
| Select | [`native-controlled-count-limit`](../../../tests/browser/select/select-max-count.spec.ts) | Submitting a controlled query at `maxCount` cannot add a synthetic tag or emit a change beyond the limit. |
| Select | [`native-tag-text-unicode`](../../../tests/browser/select/select-tag-text.spec.ts) | Truncating the label avoids a dangling surrogate. The submitted value and full title stay intact. |
| Select | [`native-nan-tag-count`](../../../tests/browser/select/select-tag-count.spec.ts) | Treat `maxTagCount=NaN` as no tag limit. React hides both the tags and the remainder. |
| Select | [`native-full-fit-responsive-tags`](../../../tests/browser/select/select-responsive-tags.spec.ts) | Measure the full row first so an unused long summary cannot displace tags that fit. |
| Select | [`native-disabled-custom-tag-open`](../../../tests/browser/select/select-tag-render.spec.ts) | A disabled custom tag cannot request opening. The React handler emits a request despite keeping the popup closed. |
| Space | [`source-shared-class-badge-cache`](../../../tests/browser/space/space-prefix.spec.ts) | Scope nested Badge selectors to both prefixes. In React the first registration of a shared Space class can determine later layouts. |
| Splitter | [`source-shared-class-cache`](../../../tests/browser/splitter/splitter-prefix.spec.ts) | A shared local Splitter class cannot suppress preview translation in a second provider. React can reuse the first selector. |
| TimePicker | [`native-unit-double-click`](../../../tests/browser/picker/time-picker-double-click.spec.ts) | A second click during column scrolling confirms the first hit. React can select 14 or 16 when the user double-clicks 13. |
| Tour | [`source-shared-class-button-cache`](../../../tests/browser/tour/tour-prefix.spec.ts) | Scope Button selectors by local and provider prefixes so a nested Tour keeps its 8 px spacing when classes are reused. |
| Transfer | [`source-inheritance-reset-remount`](../../../tests/browser/transfer/transfer-theme.spec.ts) | Resetting inherited theme settings keeps the search field, draft and focus. React remounts the field in the recorded reset case. |
| Tree | [`native-rapid-expand-callbacks`](../../../tests/browser/tree/tree-expand-action.spec.ts) | Emit both expansion transitions for rapid clicks. React can report only opening despite finishing closed. List motion has a separate implementation. |
| Tree | [`native-directory-control-release`](../../../tests/browser/tree/directory-tree.spec.ts) | Keep the last accepted keys after releasing control so `Shift` selection cannot crash or adopt a rejected selection. |
| Tree | [`native-model-missing-prototype-key`](../../../tests/browser/tree/tree-data-model.spec.ts) | An unknown key such as `constructor` returns an empty path. A real data key with the same name remains addressable. |
| Tree | [`native-field-names-refresh`](../../../tests/browser/tree/tree-fields.spec.ts) | Changing `fieldNames` alone refreshes the visible tree without forcing consumers to clone their data array. |
| Tree | [`native-semantic-icon-refresh`](../../../tests/browser/tree/tree-semantic.spec.ts) | Updating semantic slots refreshes the default icon. React can memoize the old style until the icon changes. |
| Tree | [`native-virtual-estimate-refresh`](../../../tests/browser/tree/tree-virtual-native.spec.ts) | Changing `titleHeight` updates the virtual window with stable data and retained measured rows. |
| Tree | [`native-virtual-rtl`](../../../tests/browser/tree/tree-virtual-native.spec.ts) | Propagate RTL to the virtual list, horizontal gestures and scrollbar. React loses the direction between the tree and list. |
| Tree | [`native-virtual-active`](../../../tests/browser/tree/tree-virtual-native.spec.ts) | Keep active key zero and only advertise a mounted active descendant. Scrolling the row out of view must not leave a dangling ID. |
| Tree | [`native-virtual-inheritance`](../../../tests/browser/tree/tree-virtual-native.spec.ts) | An `undefined` local virtual flag inherits the provider setting. React can unintentionally re-enable virtualization. |
| Tree | [`native-virtual-horizontal-range`](../../../tests/browser/tree/tree-virtual-native.spec.ts) | Clamp the horizontal maximum to zero for narrow content so the list cannot acquire a negative scroll range. |
| Tree | [`native-drag-allow-refresh`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Check the current `allowDrop` predicate at drop time and clear stale targets even without another dragover. |
| Tree | [`native-drag-descendants`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Reject a descendant added after dragging starts. React snapshots the exclusion list too early. |
| Tree | [`native-drag-end`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Window dragend retains a valid source after virtual unmount and reports completion once. React can dereference a `null` node. |
| Tree | [`native-drag-cleanup`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Cancel scheduled drag expansion and window listeners on removal. React can invoke a timer after unmount. |
| Tree | [`native-drag-zero-container`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Preserve parent key zero in the drop container. React turns it into `null` with a truthiness check. |
| Tree | [`native-drag-handle-prefix`](../../../tests/browser/tree/tree-drag-native.spec.ts) | Recompute the drag handle class after a prefix change even when the draggable configuration is unchanged. |
| Tree | [`native-motion-hidden-key`](../../../tests/browser/tree/tree-motion-native.spec.ts) | Skip empty motion groups for hidden expanded keys. React can block expansion of a visible branch until the deadline. |
| TreeSelect | [`virtual-motion`](../../../tests/browser/tree-select/tree-select-virtual.spec.ts) | Guard `scrollTo` on empty or missing rows and keep closed scroll offsets consistent. React can throw on empty results. The wrapper disables tree collapse motion itself. |
| TreeSelect | [`source-local-tree-prefix-style`](../../../tests/browser/tree-select/tree-select-prefix.spec.ts) | Keep tree selectors consistent with the delegated classes. A local React prefix loses checkbox styling and shrinks five rows from 140 to 110 px. |
| TreeSelect | [`source-simple-input-mutation`](../../../tests/browser/tree-select/tree-select-data-native.spec.ts) | Copy the children array before constructing a tree from flat records. React appends to the caller's array and can fail on frozen data. |
| TreeSelect | [`source-raw-renderer-data`](../../../tests/browser/tree-select/tree-select-data-native.spec.ts) | Supply the original node to the title renderer from the first render. React can initially pass only a labeled value. |
| TreeSelect | [`source-title-load-repeat`](../../../tests/browser/tree-select/tree-select-expand-action.spec.ts) | Share one pending load per node when expanding by title. React can start the same load twice. |
| TreeSelect | [`source-single-limit`](../../../tests/browser/tree-select/tree-select-max-count.spec.ts) | Apply `maxCount` only where multiple selections are possible. React can block replacement of a single value. |
| TreeSelect | [`source-stale-limit-cache`](../../../tests/browser/tree-select/tree-select-max-count.spec.ts) | Recompute parent eligibility from the current children. React's cached disabled state can allow selection beyond the limit. |
| TreeSelect | [`source-tag-text-unicode`](../../../tests/browser/tree-select/tree-select-tags-native.spec.ts) | Reuse safe tag truncation for surrogate pairs without changing the value, callback label or title. |
| TreeSelect | [`source-tag-count-nan`](../../../tests/browser/tree-select/tree-select-tags-native.spec.ts) | Keep selected tags visible for `maxTagCount=NaN`. React hides the entire selection. |
| TreeSelect | [`source-responsive-rest-reservation`](../../../tests/browser/tree-select/tree-select-tags-native.spec.ts) | For standard tags, reserve summary space only on overflow. Custom editors follow the separately measured overflow rules. |
| TreeSelect | [`source-stale-title-renderer`](../../../tests/browser/tree-select/tree-select-labels.spec.ts) | Update the summary and future callback labels after a renderer replacement. React can reuse the previous renderer. |
| TreeSelect | [`source-empty-popup-escape`](../../../tests/browser/tree-select/tree-select-surface.spec.ts) | `Escape` closes an empty custom popup and reports the close once. React can leave aria-expanded `true`. |
| TreeSelect | [`source-component-composite-measurement`](../../../tests/browser/tree-select/tree-select-input.spec.ts) | Measure the underlying input safely. React can throw on a multiple-mode composite ref that lacks a style object. |
| Typography | [`prefix-action-memo-observation`](../../../tests/browser/typography/typography-prefix.spec.ts) | Changing the prefix updates edit and copy controls with the text. React memoizes their old classes until remount. |
| Upload | [`native-disabled-paste`](../../../tests/browser/upload/upload-paste.spec.ts) | Disable paste handling with the control. React can still enqueue pasted files while click and drop are disabled. |
| Upload | [`native-file-read-errors`](../../../tests/browser/upload/upload-directory.spec.ts) | Settle unreadable file entries and preserve readable siblings. The React delegate only registers success and can stall the queue. |
| Upload | [`native-synchronous-request-completion`](../../../tests/browser/upload/upload-config.spec.ts) | Remove a synchronously completed request from the active set. Unmount must abort only pending transports. |
| Upload | [`native-motion-key-names`](../../../src/lib/upload/upload-motion.engine.test.ts) | Reordering a file with UID `__proto__` keeps one row. The upstream motion diff can duplicate the key. |
| Upload | [`native-batch-disposal`](../../../tests/browser/upload/upload-ref.spec.ts) | A synchronous unmount in the first change callback stops the batch. React can still dispatch the next change. |
