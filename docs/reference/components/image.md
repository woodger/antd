# Image

Image displays an image and supports a preview. Use ImagePreviewGroup for
group previews.

```svelte
<script lang="ts">
  import { Image } from '@woodger/antd';
  let open = $state(false);
</script>
<Image src="/photo.jpg" alt="Photo" width={240}
  preview={{ open, onOpenChange: next => { open = next; } }} />
```

Image supports src, alt, width, height, and native image attributes. Numeric
sizes use pixels, and CSS strings remain intact. Class and style apply to
img. RootClassName and styles.root apply to the wrapper. Bind:nativeElement and
bind:imageElement expose native refs. Preview defaults to true. False gives a
passive image. The interactive wrapper uses a native non-submit button.
Enter and Space open preview, and onKeyDown is available. Pointer opening occurs
before onClick as in upstream. The click uses the same listener throughout the
event, including when the open request replaces that listener or removes the
thumbnail. Image is independent of Form and ConfigProvider control disabled.

PrefixCls sets the local Image base prefix. An empty string inherits the shared
ConfigProvider.prefixCls. Thumbnail, placeholder and cover, and preview classes
use that prefix. The viewer adds -preview by default. A prefix change preserves
DOM, refs, an open viewer, scale, and focus. Canonical theme variable names stay
in place.

Image.previewPrefixCls sets the complete viewer name independently. Undefined
uses the derived name. An empty string is retained as in rc-image. The thumbnail
classes stay the same, and the group viewer ignores this setting. Svelte loads
styles for both namespaces and preserves dialog, transform, and focus. The
upstream wrapper loses CSS with an independent name. The reference keeps raw
measurements and separately styled counterparts. [Reference data](../../../tests/browser/fixtures/ant-design-image-independent-preview-reference.json)

Fallback replaces the image on original src failure. The root keeps
ant-image-error even if fallback loads. A new src clears the error. The
source probe follows useStatus and ignores results from old src values and
events from detached img elements. OnError and onLoad receive the native event.
`placeholder=true` uses the upstream image background. Nonempty strings,
nonzero numbers, snippets, and nested lists render until the image loads.
An authored placeholder renders on its own when `src` is missing. After mount,
a cached complete image clears the placeholder. The pinned React wrapper
interprets a bare array as options. Svelte renders its nodes like the React
Fragment counterpart. [React loading reference](../../../tests/reference/ant-design-image-placeholder-content.json)

`placeholder={{ progress: true }}` replaces the thumbnail and preview with an
indeterminate loading surface. The owner enables the thumbnail request by
setting `progress` to `false` or removing the progress configuration.
Authored placeholder content can cover the resumed request until the image loads.
`progress.percent` rounds finite values and clamps them to 0–100. A finite
value gives the surface a progressbar role and a percentage label. An omitted
or non-finite value sets `aria-busy` and announces `Loading` in a polite status.

`progress.render` accepts a snippet with the default rail and rounded
percentage, or an object with a value-producing `render` method. During
indeterminate progress both receive `0` as the percentage. The snippet gets
an empty rail snippet, and the method gets `null` for the rail and its
attributes.

```svelte
<script lang="ts">
  import { Image, type ImageProgressRenderer } from '@woodger/antd';

  const progress: ImageProgressRenderer = {
    render(rail, percent) {
      return rail === null ? 'Preparing photo' : [rail, `Generating ${percent}%`];
    }
  };
</script>

<Image src="/photo.jpg" width={240}
  placeholder={{ progress: { percent: 48, render: progress } }} />
```

The method can return text, numbers, snippets, or nested content. A result
with `{ rail: { ...attributes } }` renders a copy of the default rail with
the supplied attributes. A supplied `style` replaces that copy's style.
An empty result leaves the loading surface active with empty content.
[React renderer measurements](../../../tests/reference/ant-design-image-progress-render-reference.json)

The `root`, `content`, `rail`, and `indicator` slots accept
`classNames.placeholder.progress` and CSS text or objects in
`styles.placeholder.progress`.
The progress root takes `width`, `height`, `styles.root`, and `style`, followed
by `styles.placeholder.progress.root`. [React measurements](../../../tests/browser/fixtures/ant-design-image-progress-reference.json)

Preview configuration includes src, alt, open, onOpenChange, afterOpenChange,
motionName, cover, closeIcon, mask, focusTrap, movable, wheel, scaleStep, minScale,
maxScale, and onTransform. Open remains controlled when onOpenChange is omitted.
Without open, the component owns state.
Programmatic open changes leave onOpenChange untouched. `preview.cover`
accepts passive strings, numbers, snippets, and nested lists. An object with
`coverNode` and `placement` positions the same content at the top, bottom,
or center. The default cover is empty, `false` hides it, and `0` renders as
text. In React 6.6.8, a placement-only object or an object with `coverNode: 0`
causes an invalid-child error. Svelte renders the empty or zero-valued cover.

`preview.closeIcon` accepts the same content for Image and Image.PreviewGroup.
`true`, `0`, and an empty string select the stock glyph. An empty list keeps
the accessible close button with empty content. Explicit `false` or `null`
hides it. [React cover and close control measurements](../../../tests/reference/ant-design-image-preview-content.json)

`preview.src` and `preview.alt` set the preview source and description. The
thumbnail keeps its own source and description. Omit `preview.alt` to reuse
the thumbnail's `alt`. An explicit `undefined` removes the preview image's
alt attribute, and an empty string leaves it empty. The viewer uses the
localized preview label when its alternative text is absent or empty.
`imageRender` and `actionsRender` receive the configured image metadata
even when the visible image uses a fallback. [React measurements](../../../tests/browser/fixtures/ant-design-image-preview-metadata-reference.json)

The viewer is a native dialog and opens only after SSR. Its DOM stays mounted
after the first opening. FocusTrap defaults to true. False allows focus outside
the viewer. Escape closes the top preview and focus returns to the opener.
Closing or unmounting releases scroll unless an open host Modal still needs
the lock. Mask accepts a boolean or { enabled, blur, closable }. Closable
defaults to true. ClassNames.popup.root on Image and ImagePreviewGroup and
preview.zIndex apply to the viewer.

`preview.getContainer` accepts a selector, an `Element`, a `DocumentFragment`
such as a `ShadowRoot`, a getter, or `false`. `false` keeps the viewer inline.
A local setting takes priority over `ConfigProvider.getPopupContainer`. The
selected getter receives no arguments and runs in the browser, including while
the preview is closed. The default is the nearest host dialog or open popover,
with `document.body` as the fallback. In an open popover, the inner preview
handles Escape first and restores focus to its image trigger when it closes.
A missing selector uses `document.body`. The viewer appears once it is connected
to the document, including when the owner inserts a detached target or fragment.
For a nested preview with `focusTrap: false`, use a target within its host dialog
to keep the preview interactive.

Image and ImagePreviewGroup mount `imageRender` in the initially selected host.
A host that appears with opening can replace the provisional viewer before it is
shown. The native viewer receives focus and reports `afterOpenChange(true)` in
the resolved host. [First mount measurements](../../../tests/reference/ant-design-popup-mount-host-observation.json)

Selectors and getters resolve again after `Image.src` changes or ImagePreviewGroup
displays a new active image. Changing which node the selector matches or the
getter returns takes effect on the next resolution.
The first declined close request also resolves the container. If a later
`onOpenChange` mounts or replaces the host while the viewer stays open,
the viewer follows that host in the same update.
[Prop update comparison](../../../tests/browser/image/image-container-update.spec.ts) ·
[Visibility request comparison](../../../tests/browser/dialog/dialog-request-host.spec.ts)

Changing the resolved container recreates the viewer panel while preserving the
transform and opener. The new panel reports `afterOpenChange(true)` after its
opening phase. A different getter that returns the same target preserves the
panel and focused control. A portaled preview inherits the
owner's CSS variables, and `styles.popup.root` can override them. Load the
stylesheet inside a `ShadowRoot` used as a destination. [React measurements](../../../tests/browser/fixtures/ant-design-image-container-reference.json)

## Preview motion

`preview.motionName` defaults to `<image-prefix>-preview-fade`. The first
opening uses `appear`, later openings use `enter`, and closing uses `leave`.
Each phase applies the base name and its phase, start, and active classes to
the viewer root. The built-in motion fades the viewer and scales its body with
the theme's `motionDurationSlow`. A custom name uses the corresponding CSS
transition or keyframe animation on the viewer root.

A thumbnail click or keyboard activation sets the body transform origin to the
event target's center in viewport coordinates. Programmatic opening before the
first thumbnail activation uses the origin from `styles.popup.body` or CSS.
An individual Image keeps the last thumbnail origin across close and reopen.
An independent `previewPrefixCls` keeps the body scaling and the source motion
name.

`onOpenChange` requests a visibility change. `afterOpenChange` runs after the
last active phase settles. Closing retains the native dialog and its scroll
lock through the exit, then restores focus before the callback. An empty motion
name, a theme with `token.motion: false`, and the browser's reduced-motion
preference skip the animation. Svelte also completes a named phase when its CSS
produces no effect. In the React reference, such a name can leave the preview
visible after closing. [React measurements](../../../tests/browser/fixtures/ant-design-image-motion-reference.json)

The default transform is x=y=rotate=0, scale=1, and flipX=flipY=false.
MinScale defaults to 1, maxScale to 50, and scaleStep to 0.5. Toolbar zoom
uses 1+step as a multiplier. Wheel zoom accounts for deltaY and clamps the
ratio while retaining the point under the cursor. Double click toggles zoom
and scale=1. Rotation uses 90° steps, and flipping reverses the corresponding
axis. Movable=false disables drag and touch movement. Wheel is controlled
separately. Pinch can temporarily scale below the minimum and restores it on
release. Mouse rebound preserves the upstream check for changes on both axes.

OnTransform({ transform, action }) reports changes through an animation frame
queue. Close resets a changed transform. Actions include zoomIn, zoomOut,
rotateLeft, rotateRight, flipX, flipY, wheel, doubleClick, move, dragRebound,
touchZoom, and reset or close. Native Pointer Events and capture handle mouse
and touch interaction and clean up on unmount.

## Preview renderers

`imageRender` and `actionsRender` accept snippets or objects with a
value-producing `render(original, info, props)` method. Both forms receive
the configured image and transform. The group image renderer also receives
the zero-based index. The toolbar renderer receives the index, total, icons,
and actions. Call `info.actions.onReset` to reset the transform.

The method can return the original snippet, custom content, or a nested list
combining them. Return `{ imageNode: attributes }` to render a copy of the
standard image with patched attributes. Return `{ actionsNode: attributes }`
to patch the toolbar. A supplied `style` replaces the copy's style. The image
loads the returned node's source and uses that node's fallback. The renderer
info continues to describe the configured image. [React renderer measurements](../../../tests/reference/ant-design-image-preview-render-reference.json)

## Preview action buttons

`actionsRender(original, info)` receives the six toolbar buttons as snippets in
`info.icons`. The snippets retain the button labels, actions, and disabled states.
`prevIcon` and `nextIcon` are available for groups with at least two images.
Render `original()` to use the complete toolbar with its semantic styles.

```svelte
<script lang="ts">
  import { Image, type ImagePreviewRenderInfo } from '@woodger/antd';
  import type { Snippet } from 'svelte';
</script>

{#snippet toolbar(_original: Snippet, info: ImagePreviewRenderInfo)}
  <div>
    {@render info.icons.zoomOutIcon()}
    {@render info.icons.zoomInIcon()}
  </div>
{/snippet}

<Image src="/photo.jpg" alt="Photo" preview={{ actionsRender: toolbar }} />
```

The standard Image and ImagePreviewGroup wrappers replace `preview.icons` with
their built-in artwork, as in Ant Design 6.6.8. Image semantic resolvers receive
that effective record. Use `closeIcon` to customize the close control and
`actionsRender` to customize the toolbar. [React measurements](../../../tests/browser/fixtures/ant-design-image-action-icons-reference.json)

The built-in close, navigation, zoom, rotation, and flip icons use
`ConfigProvider.iconPrefixCls`. In RTL, the navigation controls swap their
left and right glyphs. Updating the namespace keeps the open viewer and the
focused control. [Icon measurements](../../../tests/reference/ant-design-image-viewer-icons.json)

The preview supports themes, RTL, Russian and English accessible labels, and
reduced motion. The image recipe extracts 58 rules and four progress keyframes.
Icons come from Ant Design Icons SVG 4.6.0 with the existing MIT license.
The fixtures are `?fixture=image` and `?fixture=image-motion`.

ConfigProvider.theme.components.Image sets zIndexPopup, previewOperationSize,
previewOperationColor, previewOperationHoverColor, previewOperationColorDisabled,
and progressAnimationDuration. The shared theme applies to the thumbnail and
viewer, including ImagePreviewGroup. Aliases, algorithms, cssVar prefix and key,
and nested providers are supported. `styles.root` takes priority over thumbnail
variables. A theme change preserves the viewer, transforms, current, and focus.
`progressAnimationDuration` controls the ink and rail animations. The browser
fixture `?fixture=image-progress` checks animation, progress updates, and the
return to the interactive thumbnail.

The viewer adds 1 to the owner layer. An explicit `preview.zIndex` sets the layer,
including 0. A root viewer uses `styles.popup.root` for its custom layer and
defaults to `zIndexPopup`. The browser orders native dialogs in the top layer.
With `preview.zIndex=0`, React
6.6.8 uses the Image CSS token, and Svelte applies 0. [Owner layer](../theme-context.md#layering-nested-panels)

## Semantics and provider defaults

`classNames` and `styles` accept a slot record or a resolver `({ props }) => slots`.
The slots `root`, `image`, and `cover` address the thumbnail wrapper, its native
`img`, and the preview cover. Both Image and ImagePreviewGroup expose `popup.root`,
`popup.mask`, `popup.body`, `popup.footer`, `popup.actions`, and `popup.close`.
The actions slot applies to the original toolbar when a snippet renders it.

`ConfigProvider.image` supplies `class`, `style`, `fallback`, `classNames`,
`styles`, and `preview.mask` and `preview.closeIcon` defaults. An omitted `image`
inherits the parent record. An explicit record replaces it, including an empty
object. The fallback applies to Image and its standalone viewer. A group viewer
uses the group's own `fallback`.

Classes accumulate from the provider and the component. Thumbnail CSS declarations
apply in provider-to-local order. Direct and semantic styles accept CSS text or
CSS objects. A property set to `null` clears its inline declaration. Within the
`image` slot, each layer's `style`
comes after its semantic CSS. While progress is active, `style` applies to its root.
A local `styles.popup` replaces each supplied slot, and a local
`styles.placeholder.progress` replaces that progress style record. The preview layer
applies its resolved `z-index` after `styles.popup.root`.

Preview mask fields inherit individually. An undefined close icon inherits from
the provider. In the Svelte API, `closeIcon: null` hides the close button.
The pinned React example with a provider icon renders that icon for a local
`null`. The React progress render omits nested classes for `root`, `content`,
and `rail`. Svelte applies the progress classes from both layers.
[React renderer measurements](../../../tests/reference/ant-design-image-progress-render-reference.json)

An Image semantic resolver receives the effective `preview`, including its
container and a boolean `mask`. The resolver receives `preview: null` when
preview is disabled. A group resolver receives its
items and other group props except `preview` and `previewPrefixCls`. The provider's
resolver can receive either shape. Use the top-level semantic fields for settings
that affect the viewer. In the pinned React capture, the semantic fields under
`ConfigProvider.image.preview` have no effect. [React measurements](../../../tests/browser/fixtures/ant-design-image-semantics-reference.json)

Remaining work covers upstream fade, appear, leave, and mouse-position motion.
