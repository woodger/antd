# FloatButton, FloatButtonGroup, and FloatButtonBackTop

FloatButton keeps native Button and href behavior, type=default or primary,
shape=circle or square, icon, and content. Text, numbers, booleans, and Snippets
can be combined in nested readonly arrays. The number 0 and supplied content
arrays keep the fallback icon inactive. Without
renderable content or an icon, it uses FileTextOutlined from the pinned icons-svg.
The button is 40px and fixed at inline-end 24px and bottom 48px. The standard icon
is fontSizeIcon × 1.5, or 18px. Group shape takes priority over child shape.
Native htmlType, disabled, and events use the Button API.

The built-in FileText, Close, and BackTop icons follow the nearest provider's
`iconPrefixCls`. An icon-only button applies `fontSizeIcon × 1.5` to glyphs with
that class, including authored snippets. Buttons with text use the inherited
text size. Changing the icon prefix keeps an open Group and its focused trigger
in place and preserves BackTop's scroll position and progress.
[React icon measurements](../../../tests/reference/ant-design-float-button-icon-prefix.json)

Tooltip accepts scalars, Snippets, arrays of content, or Tooltip props. Zero
displays a tooltip. In React 6.6.8, a direct array is interpreted as a props
object and shows no tooltip. In Svelte it is rendered as Tooltip content.
[React reference](../../../tests/browser/fixtures/ant-design-button-content-reference.json)
Badge accepts Badge props except status, text, title, and children. The runtime
also excludes those props. Semantic classNames and styles for root, icon, and
content accept an object or a { props } callback that may return undefined.
Group context merges before local slots, and the button's style is last.
Direct and semantic styles accept CSS text or CSS objects. A property set to
`null` clears its inline declaration.

FloatButtonGroup accepts a children snippet or items=[{ key, children: Snippet }].
Items create separate Compact slots and take priority over children. An opaque
snippet uses CSS sibling geometry for square edges, with the exact Compact edge
classes outside that contract. Circle uses Flex and square uses Compact.
Click or hover trigger enables a menu. Omitting trigger renders the list directly.

FloatButton, Group, and BackTop support local and shared prefixCls. The Group
value is the base button prefix without -group. Child buttons inherit the owner
prefix when undefined. A nonempty local value takes priority, and an empty
value selects shared ConfigProvider. Button, Badge, Tooltip, and Compact keep
their own namespaces. Progress and animation parameters use the shared prefix
independently of the local class. Changing the prefix preserves DOM, refs, an
open menu, scroll and progress, drafts, selection, and focus.

Upstream Group leaves its local prefix out of children and the trigger. Raw UMD
measurements stay separate from matched public child prefixes and trigger
semantic aliases and styles. Svelte inherits the owner prefix. A shared local
class in a nested provider also exposed an upstream cache defect that drops
the BackTop progress background. The reference keeps the fresh Inner measurement
separate. The native implementation isolates the class and global namespace.

Placement stays physical for top, bottom, left, and right, including in RTL.
A supplied `open` controls visibility. `onOpenChange` reports requests that
the owner can decline. Removing `open` closes the list and returns control to
the group. The trigger's `onClick` follows the visibility request and uses the
listener from the start of the click, even if the request replaces the listener
or removes the group.

In React 6.6.8, releasing control makes the value undefined. CSSMotion
defaults to visible, so the list stays visible while the trigger shows the
closed icon. The next outside click or pointer exit requests closure. In Svelte,
the list and the icon both follow the closed state on release.
[React measurements](../../../tests/reference/ant-design-float-group-owner.json) ·
[Chromium](../../../tests/browser/float-button/float-group-owner.spec.ts)

Disabled blocks menu toggling and leaves children's disabled state alone.
Click-triggered menus close on an outside click. Hover-triggered menus close
when the pointer leaves the group. Clicking an item keeps the menu open.
`closeIcon` accepts Button content. The icon and the
root, list, item, itemIcon, itemContent, trigger, triggerIcon, and
triggerContent slots are available locally and through ConfigProvider.floatButtonGroup.
Group applies provider styles before local styles on the wrapper, list, items,
and trigger. Within each wrapper layer, `style` follows `styles.root`.

FloatButtonBackTop accepts target={() => window | document | element | null},
visibilityHeight (400), duration (450ms), and showProgress. SSR displays it only
with visibilityHeight=0 and defers target until the browser. Each subscription
resolves the target once. Scroll events from that target update visibility and
progress. Resize resolves the current target and updates progress alone.
Click resolves the current target and starts a cubic scroll to 0 before the user
callback. Reduced motion makes it instant.
The local style can override or clear the generated CSS scroll progress variable.
Unmount cancels its animation frames and listeners. Bind:nativeElement is
available on FloatButton and FloatButtonBackTop and exposes the group div on Group.
[React target trace](../../../tests/reference/ant-design-float-back-top-target-reference.json) ·
[Browser comparison](../../../tests/browser/float-button/float-back-top-target.spec.ts)

ConfigProvider.floatButton.backTopIcon supplies the FloatButtonBackTop icon,
including nested arrays. As in upstream 6.6.8, FloatButton's global class,
style, and semantic slots are declared
but unused. Local props apply. A nested provider inherits its config when
undefined and replaces it as a whole when given an object.

`theme.components.FloatButton` applies alias overrides and algorithms to buttons,
Group, and FloatButtonBackTop. The pinned FloatButton has no component tokens of
its own. ControlHeightLG sets size, fontSizeIcon sets the icon, and paddingXXS,
marginXXL, marginLG, and group padding set spacing. Button keeps its own component
tokens. Its config style, semantic styles, and local style take priority over the
theme. Nested and adjacent providers stay isolated, with support for a custom
CSS variable prefix, reactive changes, and returning to legacy defaults.

FloatButton, Group, and BackTop use the owner layer. Explicit CSS in `styles.root`
and `style` takes priority. Buttons in Group read the same owner context as the
group. React 6.6.8 sets an explicit layer through `style.zIndex`. Its computed layer
overrode `styles.root.zIndex` in the measurement. Svelte preserves explicit CSS in
that slot. [Owner layer](../theme-context.md#layering-nested-panels)

Button, Badge, and Tooltip keep their existing limitations. The CSS recipe
reproduces 42 rules. The global fade uses WAAPI with upstream durations and
reduced motion. FloatButtonBackTop changes only opacity with linear easing and
preserves local transform during entry and exit. The provider's
`theme.token.motion=false` skips new enter and leave animations in both Group
and BackTop, including when a local duration is positive. Reenabling motion
uses the current durations on subsequent visibility changes. Wave is inherited
through the shared Button, including BackTop and the group trigger.
[Motion test](../../../tests/browser/float-button/float-button-motion.spec.ts) ·
[React motion measurements](../../../tests/reference/ant-design-float-button-motion-theme-reference.json) ·
[CSS object measurements](../../../tests/browser/fixtures/ant-design-float-button-css-object-reference.json)

```svelte
<FloatButton tooltip="Help" aria-label="Help" onclick={showHelp} />
<FloatButtonGroup shape="square" trigger="click" aria-label="Actions">
  <FloatButton content="?" aria-label="Support" />
  <FloatButtonBackTop visibilityHeight={0} aria-label="Back to top" />
</FloatButtonGroup>
```
