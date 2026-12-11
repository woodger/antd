# Shared ConfigProvider prefix

`ConfigProvider.prefixCls` changes the beginning of CSS class names. The library
defaults to `ant`. A nested provider inherits its parent's prefix. A component's
local `prefixCls` specifies its own class.

```svelte
<script lang="ts">
  import { Button, ConfigProvider } from '@woodger/antd';
</script>

<ConfigProvider prefixCls="suite">
  <Button>Save</Button>
</ConfigProvider>
```

The button gets the class `suite-btn`. If you pass `prefixCls="save-button"` to
the button itself, it gets the class `save-button`.

## Components and inheritance

`image` supplies classes, CSS, and fallback for Image. Image and ImagePreviewGroup
use its viewer slots, mask, and close icon defaults. A nested provider with an
explicit `image` object replaces the inherited record. [Image configuration](components/image.md#semantics-and-provider-defaults)

Set `tooltip={{ unique: true }}` to share a tooltip panel within this provider.
A nested provider with its own `unique: true` creates an independent group.
Nested providers that omit the option or pass `unique: false` use the enclosing
group. An individual Tooltip can opt out with `unique={false}`. Enabling or
disabling a local group remounts that provider's children.
[Shared Tooltip behavior](components/tooltip.md#shared-tooltip-for-multiple-triggers)

The shared prefix applies to App, Layout, LayoutSider, LayoutHeader, LayoutContent,
LayoutFooter, Statistic and its Timer, QRCode, Timeline, Steps, Divider, Flex,
Segmented, Avatar, AvatarGroup, Badge, BadgeRibbon, Tag, CheckableTag,
CheckableTagGroup, Empty, Skeleton and its primitives, Spin, Progress, Result,
Alert, Collapse, Affix, Tooltip, Popover, Popconfirm, Slider, BorderBeam, Masonry,
Splitter, Anchor, Space, SpaceCompact, SpaceAddon, Breadcrumb, Row, Col, Typography,
Carousel, Descriptions, Tabs, Card with Grid and Meta, Button, FloatButton with
Group and BackTop, Radio, RadioButton, RadioGroup, Checkbox, CheckboxGroup, Switch,
Input, TextArea, InputPassword, InputSearch, InputOTP, InputNumber, Form, FormItem,
FormList, FormErrorList, Rate, Listy, Tour, and Mentions.

The generated prefix and theme styles stay in the head, including ConfigProvider's
ordinary styles and grid media styles. They add no text around component roots.
User-provided spaces and text inside controls and snippets are preserved. The browser
fixture is `?fixture=prefix-text-boundaries`. [SSR boundary checks](../../tests/package/config-provider/prefix-text-boundaries.ssr.test.ts) ·
[Browser scenario](../../tests/browser/config-provider/prefix-text-boundaries.spec.ts)

Remaining families are connected separately. For example, ConfigProvider with
`prefixCls="suite"` creates `suite-app`, `suite-layout`, `suite-layout-sider`, and
`suite-layout-header` while keeping the public Svelte component names.

For the upstream theme, the base prefix supplies the fallback CSS variable
namespace. An inherited `theme.cssVar.prefix` takes precedence over a new provider
prefix. A local `cssVar.prefix` takes precedence over both. Explicit undefined
removes the inherited value and restores the current provider fallback, even
with `inherit=false`. In the absence of a local theme, the parent theme scope
and namespace stay in effect. Legacy mode without the upstream theme keeps
its previous variables and colors. Its `useToken.cssVar` uses the ant namespace.
The registry records this difference from upstream's fallback to the class prefix.

Changing the prefix at runtime preserves Layout and control DOM, refs, collapse
state, drafts, selection, and focus. Adjacent and nested scopes remain independent.
Canonical native markers and the --ant-* bridge stay in place. SSR exposes the
classes and upstream variables before hydration. [13 UMD cases and three transitions](../../tests/browser/fixtures/ant-design-config-prefix-reference.json) ·
[Browser tests](../../tests/browser/config-provider/config-prefix.spec.ts) ·
[SSR tests](../../tests/package/config-provider/config-prefix.ssr.test.ts) ·
[Namespace precedence](../../src/lib/theme/theme-prefix.test.ts)

Statistic and Timer, QRCode, Timeline, and Steps are also checked against nine
upstream examples and three transitions at `?fixture=widget-prefix`. The comparison
matches the parent typography and direction of the Svelte DOM provider. Timer's
current time is excluded from snapshots. [Reference data](../../tests/browser/fixtures/ant-design-widget-prefix-reference.json) ·
[Browser tests](../../tests/browser/config-provider/widget-prefix.spec.ts) ·
[SSR tests](../../tests/package/config-provider/widget-prefix.ssr.test.ts)

Divider, Flex, and Segmented are compared with nine upstream examples and three
transitions at `?fixture=core-prefix`. A prefix change preserves the selected
option, radio DOM, callbacks, FormData, and focus. Raw measurements also record
Segmented's existing behavior. A radio without a value attribute submits "on".
The typed value is available through value and onChange. [Reference data](../../tests/browser/fixtures/ant-design-core-prefix-reference.json) ·
[Browser tests](../../tests/browser/config-provider/core-prefix.spec.ts) ·
[SSR tests](../../tests/package/config-provider/core-prefix.ssr.test.ts)

Avatar and AvatarGroup, Badge and Ribbon, Tag and CheckableTag and its group, Empty,
Skeleton and its five primitives, Spin, Progress, and Result are compared with 17
upstream cases at `?fixture=status-prefix`. Raw data keeps the React result. The
comparison accounts separately for the previous AvatarGroup spacing, the default
Tag class, and the RTL class of CheckableTag. Native Skeleton host and status,
CSS variable names, and canonical markers stay in place. Badge ScrollNumber uses
the shared prefix independently of local `Badge.prefixCls`. Ribbon CSS also uses
the shared prefix. A prefix change preserves all 17 roots, drafts, focus, and
selection. [Reference measurements](../../tests/browser/fixtures/ant-design-status-prefix-reference.json) ·
[Browser tests](../../tests/browser/config-provider/status-prefix.spec.ts) ·
[SSR tests](../../tests/package/config-provider/status-prefix.ssr.test.ts)

Alert, Collapse, and active Affix are compared with nine upstream examples and
three transitions at `?fixture=structure-prefix`. Affix uses separate scroll
targets and remains unfixed in SSR, as upstream does. A prefix update preserves
the fixed node, the editor in the expanded Collapse panel, its value, focus and
selection, and the state of the other panels. [Reference data](../../tests/browser/fixtures/ant-design-structure-prefix-reference.json) ·
[Browser tests](../../tests/browser/config-provider/structure-prefix.spec.ts) ·
[SSR tests](../../tests/package/config-provider/structure-prefix.ssr.test.ts)

Tooltip, Popover, Popconfirm, and single and range Slider are compared with 45
upstream examples and 15 transitions at `?fixture=popup-prefix`. Open Slider
tooltips inherit the Tooltip prefix separately. A local Slider prefix only
sets the owner class. A Popconfirm prefix leaves the enclosing Popover's prefix
intact.

Changing the shared prefix preserves the trigger or control, popup DOM, drafts,
focus, selection, and Slider keyboard interaction. The check changes context
programmatically, as the raw UMD transitions do. Outside pointerdown is checked
separately and retains the existing native dismiss behavior. Raw textContent is
preserved. The comparison uses nonempty text nodes and omits whitespace between
Svelte slots. SSR keeps the existing hidden shells without opening popups or
creating DOM containers. [Reference data](../../tests/browser/fixtures/ant-design-popup-prefix-reference.json) ·
[Browser tests](../../tests/browser/popup/popup-prefix.spec.ts) ·
[SSR tests](../../tests/package/popup/popup-prefix.ssr.test.ts)

## Reading size and disabled settings

Call `ConfigProvider.useConfig()` when initializing a child component.
The result exposes reactive getters for `componentSize` and
`componentDisabled`. Read the getters in markup or through `$derived`
to follow changes to the nearest scope.

```svelte
<script lang="ts">
  import { ConfigProvider } from '@woodger/antd';

  const settings = ConfigProvider.useConfig();
  const { componentSize, componentDisabled } = $derived(settings);
</script>
```

Without a configured size, `componentSize` is `undefined`. The shared
disabled setting defaults to `false`. Nested providers and Form supply
their own settings or inherit the parent values. Inside a pending Form
submission, the hook still reports the configured state while native
controls follow the submission lock. The ordinary Modal footer has an
enabled scope that inherits the configured size. [React measurements](../../tests/browser/fixtures/ant-design-config-use-config-reference.json)

## Icon namespace

`iconPrefixCls` sets the classes of the built-in icons in `Select`,
`AutoComplete`, the selectors in `TreeSelect` and `Cascader`, and
the option columns in `Cascader` and `CascaderPanel`. It also applies to
the clear icons in Input, TextArea, and Mentions, the visibility toggle in
Input.Password, the search icon in Input.Search, InputNumber steppers,
Button loading icons, and Form feedback and label tooltip icons. It sets
the status and dismiss icons in Alert, the status indicators in Progress,
the regular status icons in Result, and the built-in edit and copy icons
in Typography. Table uses it for the sort arrows, filter trigger, filter
search, and selection menu arrow. Paging arrows and ellipses in Pagination,
Table, and Transfer also follow this setting. Transfer uses it for its
search, selection menu, move, and removal glyphs. Menu uses it for its
default overflow icon, and Dropdown uses it for submenu arrows. Tabs
uses it for the overflow, add, and remove icons. Tree uses it for
switchers, loading indicators, and drag handles. It also applies to
the file and folder icons in DirectoryTree and the switchers in TreeSelect.
Upload uses it for file, loading, and action icons. Dragger styles
authored glyphs in that namespace. It also sets the namespace for FloatButton,
FloatButton.Group, and FloatButton.BackTop icons and the sizing of authored
glyphs in their icon-only buttons.
Rate uses it on both layers of the default star. Tour uses it on the default
close icon in its portal. Popconfirm uses it on the default warning glyph and
for sizing and spacing icons that carry the active class. QRCode uses it on the
refresh glyph in the expired cover. Switch uses it on its loading indicator.
Tag uses it on the default close glyph, and Tag and CheckableTag apply it to
their decorative icon wrappers. It also applies to Drawer and Modal close
icons and the built-in status icons in Modal confirmations.
Message and Notification use it in contextual holders, including those
inside App. Notification also applies it to the default close glyph.
Collapse uses it for its default arrow. Steps uses it for finish, error,
and collapsed-range icons.
DatePicker and TimePicker use it for their suffix and clear icons, along with
the range separators and the remove icons in multiple selection.
Image and PreviewGroup use it for their built-in preview controls.
Layout.Sider uses it for the default arrows and the zero-width trigger icon.
ColorPicker uses it for the preset disclosure arrows.
Breadcrumb uses it for the default menu arrow and for sizing and spacing
authored icons in the active namespace.
Card uses it to style authored action icons, including their width and hover color.
Avatar uses it to reset margins on authored icons.
Badge uses it for the positioned spin of numeric, dot, and custom indicators.
Icon classes are independent of the component classes set by `prefixCls`.
For example, the loading icon uses `glyph`, `glyph-loading`, and
`glyph-spin` under `iconPrefixCls="glyph"`.

An omitted or empty icon prefix inherits from the enclosing provider.
The default is `anticon`, which can also be set explicitly in a nested
provider. Authored icon snippets supply their own classes. Form feedback
reads the provider around its control, and a label tooltip reads the
provider around its FormItem. Changing the icon prefix preserves editor
focus and selection and updates icons in place, including an open Select's
selected-option icon, a tiny Progress status icon, and a Table filter's search
icon in their portals.

With runtime styles enabled, a custom namespace receives the icon reset
and loading animation on the server and in the browser. The styles use
the provider's CSP nonce. Button, Progress, and Result apply their icon
size tokens to the configured namespace. In a tiny Progress tooltip, the
icon uses the tooltip's text styling. [Selection control measurements](../../tests/reference/ant-design-selection-icon-prefix.json) ·
[Form control measurements](../../tests/reference/ant-design-form-icon-prefix.json) ·
[Status icon measurements](../../tests/reference/ant-design-status-icon-prefix.json) ·
[Typography icon measurements](../../tests/reference/ant-design-typography-icon-prefix.json) ·
[Table icon measurements](../../tests/reference/ant-design-table-icon-prefix.json) ·
[Paging icon measurements](../../tests/reference/ant-design-pagination-icon-prefix.json) ·
[Transfer icon measurements](../../tests/reference/ant-design-transfer-icon-prefix.json) ·
[Menu and Dropdown icon measurements](../../tests/reference/ant-design-menu-icon-prefix.json) ·
[Tabs edit icon measurements](../../tests/reference/ant-design-tabs-edit-icon-prefix.json) ·
[Tree icon measurements](../../tests/reference/ant-design-tree-icon-prefix.json) ·
[Upload icon measurements](../../tests/reference/ant-design-upload-icon-prefix.json) ·
[FloatButton icon measurements](../../tests/reference/ant-design-float-button-icon-prefix.json) ·
[Rate icon measurements](../../tests/reference/ant-design-rate-icon-prefix.json) ·
[Tour icon measurements](../../tests/reference/ant-design-tour-icon-prefix.json) ·
[Popconfirm icon measurements](../../tests/reference/ant-design-popconfirm-icon-prefix.json) ·
[QRCode icon measurements](../../tests/reference/ant-design-qrcode-icon-prefix.json) ·
[Switch icon measurements](../../tests/reference/ant-design-switch-icon-prefix.json) ·
[Tag icon measurements](../../tests/reference/ant-design-tag-icon-prefix.json) ·
[Drawer and Modal icon measurements](../../tests/reference/ant-design-dialog-icon-prefix.json) ·
[Message and Notification icon measurements](../../tests/reference/ant-design-feedback-icon-prefix.json) ·
[Collapse and Steps icon measurements](../../tests/reference/ant-design-navigation-icon-prefix.json) ·
[Date and time picker icon measurements](../../tests/reference/ant-design-picker-icon-prefix.json) ·
[Mentions clear and loading measurements](../../tests/reference/ant-design-mentions-loading.json) ·
[Image preview icon measurements](../../tests/reference/ant-design-image-viewer-icons.json) ·
[Sider trigger icon measurements](../../tests/reference/ant-design-sider-icon-prefix.json) ·
[ColorPicker preset icon measurements](../../tests/reference/ant-design-color-picker-preset-icons.json) ·
[Breadcrumb icon measurements](../../tests/reference/ant-design-breadcrumb-icon-prefix.json) ·
[Card action icon measurements](../../tests/reference/ant-design-card-action-icons.json) ·
[Avatar icon measurements](../../tests/reference/ant-design-avatar-icon-prefix.json) ·
[Badge spinner measurements](../../tests/reference/ant-design-badge-spin-prefix.json)

## Style nonce

Pass `csp={{ nonce }}` to ConfigProvider to apply the document policy nonce to
library-generated styles for themes, prefixes, dialog scroll locking inside
ShadowRoot, and [Tour body scroll locking](components/tour.md).
A nested provider with `csp={undefined}` inherits the setting. An explicit object
replaces it in full. `csp={{}}` clears the inherited nonce. The `CSPConfig` type is
available from the package.

SSR includes the nonce on `<style>` elements. A nonce change gives the browser
new style elements and preserves control DOM and focus. Ant Design React 6.6.8
retains the nonce on previously cached styles. The application configures
bundler-generated stylesheets and the policy for `style` attributes.
[React measurements](../../tests/browser/fixtures/ant-design-config-provider-csp-reference.json) ·
[CSP and hydration checks in Chromium](../../tests/browser/config-provider/config-provider-csp.spec.ts)

## Global settings for static calls

`ConfigProvider.config({ prefixCls, iconPrefixCls, theme, holderRender })` configures
the separate roots used by static Modal methods. The deferred render reads prefixes
and theme. The call to `Modal.confirm()` or another static method captures
`holderRender`. Pass `holderRender: undefined` to remove the wrapper from future
calls. An empty prefix string restores the default.

The snippet receives the standard content and can render it inside its own
provider. The provider can set RTL, a shared prefix, locale, or `modal` button
options. The default confirmation status and close icons use `iconPrefixCls`.

For a computed holder, pass an object implementing `GlobalHolderRenderer`.
Its `render` method receives the original content snippet and a read-only
snapshot of the current static Modal options. Return the original, a wrapper
as `{ wrap: snippet }`, or replacement content. Arrays can combine results.
Returning `null` omits the dialog.

```svelte
<script lang="ts">
  import { ConfigProvider, type GlobalHolderRenderer } from '@woodger/antd';
  import type { Snippet } from 'svelte';

  const holder: GlobalHolderRenderer = {
    render(content, config) {
      return config.type === 'confirm' ? { wrap: scoped } : content;
    }
  };
  ConfigProvider.config({ holderRender: holder });
</script>

{#snippet scoped(content: Snippet)}
  <ConfigProvider direction="rtl">
    {@render content()}
  </ConfigProvider>
{/snippet}
```

The renderer runs for each deferred static render, including a close before
the first show. The original content manages button loading within the dialog.
Returned snippets retain their Svelte reactivity. Ordinary providers continue
using their own context. Global call settings are stored only in the browser.
[Global confirmations](components/modal.md#global-confirmations) ·
[React reference](../../tests/reference/ant-design-global-holder-render-reference.json) ·
[Browser scenarios](../../tests/browser/config-provider/global-holder-render.spec.ts)
