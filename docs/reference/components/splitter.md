# Splitter

Splitter supports Ant Design panel sizing, drag, lazy updates, collapse, and
styling. [Props and callbacks](../../../src/lib/splitter/splitter.types.ts)

```svelte
<script lang="ts">
  import { Splitter, SplitterPanel } from '@woodger/antd';
</script>

<Splitter style="height:320px">
  <SplitterPanel defaultSize="30%" min={120} collapsible>
    <nav>Sections</nav>
  </SplitterPanel>
  <SplitterPanel min="20%">
    <article>Content</article>
  </SplitterPanel>
</Splitter>
```

Use `SplitterPanel` declarations or an `items` array. Panel children support
scalars, snippets, and nested readonly arrays rendered in order. An explicit
`items` array takes precedence, including `[]`. Before rendering the measured
root, Splitter collects declarations in a hidden sibling.
The same `SplitterPanelProps` control sizing and collapse in both forms.
Splitter reads `defaultSize` at initialization. Setting `size` on any panel
controls the group and skips the other defaults. Accept a proposed resize by
writing sizes back to the panels.

Pane containers and their sizes stay at each position when declarations or items
are reordered. Replacing a position's Svelte snippet remounts its content.
A stable snippet at each position retains the editor node, draft, and focus when
only its data changes. The same editor state survives the equivalent reorder in
React 6.6.8. [React capture](../../../tests/reference/ant-design-splitter-panels-reference.json) ·
[Browser](../../../tests/browser/splitter/splitter-panels.spec.ts) ·
[SSR](../../../tests/package/splitter/splitter-panels.ssr.test.ts) ·
[Hydration](../../../tests/browser/splitter/splitter-panels-hydration.spec.ts)

Numbers are pixels and percent strings are fractions of the container. The
remaining space is shared between panels. Container changes normalize sizes
with the upstream min and max rules. Fully specified sizes keep their ratios
subject to constraints. There is no separate error callback for incompatible
constraints. In a nonzero group, size 0 stays collapsed even with min > 0.
A group of all zeros divides evenly. Orientation takes priority over boolean
vertical and defaults to horizontal.

Mouse and single-touch gestures measure from the start. Normal drag calls
onResizeStart, onResize, and onResizeEnd. The end callback reports current
sizes, including the original geometry if the owner rejects the change.
Lazy drag shows a preview and proposes sizes through onResizeEnd on release.
It leaves onResize unused. Write controlled lazy sizes back in onResizeEnd.
RTL reverses horizontal delta. As in the pinned SplitBar, lazy drag clamps
physical distance to its ARIA bounds before applying the RTL sign. Asymmetric
bounds can therefore differ from normal drag. Vertical direction keeps the sign.

Neighboring panels configure collapsible with start, end, and
showCollapsibleIcon set to true, false, or auto. Collapse calls resize,
resizeEnd, then collapse, saves the old size, and checks current constraints
when restoring. Resizable=false blocks drag and leaves collapse and double
click available. Hidden contents stay mounted unless destroyOnHidden is set.
The panel option overrides the root option. Collapsible.motion turns on a
CSS transition, disabled during drag and for prefers-reduced-motion.

As in 6.6.8, destroyOnHidden=false collapses the panel by clipping its content.
Controls still participate in Tab and the accessibility tree. The panel has
no inert or aria-hidden state, and focus remains in place. With
destroyOnHidden=true, descendants are removed and remounted on expansion, so
uncontrolled values reset. Store values outside the panel to keep them.

The separator keeps role=separator, orientation, and numeric ARIA limits.
It stays out of focus and has no keyboard resize, as in upstream. Collapse
uses native buttons with type=button, Enter and Space, and the English
Toggle start/end panel labels. Content controls retain native semantics.
ComponentDisabled alone leaves Splitter enabled. Bind:nativeElement supplies
the Svelte ref. Unmount clears ResizeObserver and node and window listeners
and prevents late callbacks.

SSR renders panels and snippets without measurement and keeps supplied pixels
or percentages and auto for unspecified size. ResizeObserver computes pixels
after mount. A zero measurement preserves the previous size. Changing
orientation without a root size change leaves measurement alone, as in the
pinned upstream.

ConfigProvider.splitter sets class, style, and semantic root, panel, and
dragger. A nested config replaces the object. Root style follows semantic
styles. Direct styles and semantic slots accept CSS text or CSS objects.
Computed flex-basis and flex-grow replace matching keys in a panel CSS
object, retaining their order relative to the other flex properties.
Dragger classes accept a string or default and active. Styles.dragger applies
only default as upstream does. A local CSS object replaces the corresponding
dragger style slot, including when the object is empty. CSS text values cascade
when both layers use text. Semantic callbacks receive resolved orientation
and vertical. `draggerIcon` and the start and end entries of `collapsible.icon`
accept the same content as panels. Omit a slot to use its default icon.
Explicit empty icon content keeps an empty custom wrapper.
[React comparison](../../../tests/browser/splitter/splitter-content.spec.ts)

[Ant Design 6.6.8 CSS object measurements](../../../tests/browser/fixtures/ant-design-splitter-css-object-reference.json) · [Browser test](../../../tests/browser/splitter/splitter-masonry-css-object.spec.ts)

The splitter and splitter-prefix recipes reproduce all 59 reference rules,
including reduced motion, with SHA-256 verification. Splitter-prefix supplies
a module template for a local prefix. Theme, primary, and RTL inherit.
The native theme keeps its local hover alias for the bar. The token theme
uses the configured aliases.

ConfigProvider.theme.components.Splitter applies splitBarSize, splitTriggerSize,
and splitBarDraggableSize, including 0. The regular splitBarDraggableSize is 20.
Global and component aliases and algorithms, cssVar.prefix, undefined, and
nested, reset, and sibling scopes are supported. Theme variables precede semantic
and user styles. Live updates preserve panel sizes, draft, selection, focus,
and the current lazy drag and preview. RTL metrics use explicit dir=rtl on the
host. A separate record captures upstream LTR inheritance without it.
The native provider direction is preserved. The theme fixture is
`?fixture=splitter-theme`. [UMD](../../../tests/browser/fixtures/ant-design-splitter-theme-reference.json) · [SSR](../../../tests/package/splitter/splitter-theme.ssr.test.ts) · [Browser](../../../tests/browser/splitter/splitter-theme.spec.ts)

PrefixCls sets root, panel, bar, collapse, preview, and mask classes. Empty and
undefined inherit ConfigProvider.prefixCls, giving ant-splitter by default.
The local prefix takes precedence and semantic callbacks receive its original
value. The internal preview-offset variable uses the shared prefix with dots
removed independently of local class and theme.cssVar.prefix. The canonical
token marker is preserved. Prefix changes preserve panels, refs, drafts, focus,
selection, and active lazy drag.

The 6.6.8 CSS cache binds a shared local class to its first namespace. A nested
Splitter with preview-offset=30px can get transform:none. A fresh document
at the same nested namespace gives a 30px offset. Native CSS scopes by local
class and shared namespace. The fixture is `?fixture=splitter-prefix`.
[Raw data](../../../tests/browser/fixtures/ant-design-splitter-prefix-reference.json) · [Fresh page](../../../tests/browser/fixtures/ant-design-splitter-prefix-isolated.json) · [Browser](../../../tests/browser/splitter/splitter-prefix.spec.ts) · [SSR](../../../tests/package/splitter/splitter-prefix.ssr.test.ts)

The main fixture is `?fixture=splitter`. Engine, DOM lifecycle, SSR, package,
and browser tests cover sizing, constraints, callbacks, controlled and lazy
behavior, collapse, native controls, touch, RTL, themes, semantic styles,
and cleanup.
