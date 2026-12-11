// A custom CSS effect can share the portal's plane while its phase rules leave the panel box intact.
const phases = ['appear', 'enter', 'leave'] as const;
const steps = ['prepare', 'start', 'active'] as const;
const frameMetadata = new Set(['offset', 'computedOffset', 'easing', 'composite']);
const paintProperties = [
  'backgroundColor', 'borderColor', 'boxShadow', 'color', 'filter',
  'opacity', 'outlineColor', 'textShadow', 'visibility'
] as const;
const framePaintProperties = new Set<string>(paintProperties);
const geometryProperties = [
  'position', 'top', 'right', 'bottom', 'left', 'width', 'height',
  'min-width', 'max-width', 'min-height', 'max-height', 'margin', 'zoom',
  'transform', 'transform-origin', 'translate', 'rotate', 'scale',
  'offset-path', 'offset-position', 'offset-anchor', 'offset-distance', 'offset-rotate',
  'perspective', 'perspective-origin'
];

/** Classifies effects on the panel itself using the browser's resolved keyframes. */
export function getPickerMotionEffect(node: HTMLElement) {
  const view = node.ownerDocument.defaultView;
  if (!view?.KeyframeEffect || typeof node.getAnimations !== 'function') {
    return 'geometry';
  }

  const animations = node.getAnimations();
  if (!animations.length) {
    return 'none';
  }

  const animatesGeometry = animations.some(animation => {
    const effect = animation.effect;
    return !(effect instanceof view.KeyframeEffect) || effect.getKeyframes().some(frame =>
      Object.keys(frame).some(key => !frameMetadata.has(key) && !framePaintProperties.has(key)));
  });

  return animatesGeometry ? 'geometry' : 'paint';
}

/** Reads the used box and paint endpoints with the author's transitions suspended. */
function readPhaseStyle(probe: HTMLElement, view: Window) {
  const style = view.getComputedStyle(probe);
  const box = probe.getBoundingClientRect();
  const values = geometryProperties.map(property => style.getPropertyValue(property));

  return {
    geometry: JSON.stringify([box.x, box.y, box.width, box.height, ...values]),
    paint: JSON.stringify(paintProperties.map(property => style[property])),
    animationName: style.animationName
  };
}

/** Uses the real portal CSS scope with inert content and pauses effects while classifying them. */
function inspectMotion(
  popup: HTMLElement, classes: string, name: string, authoredStyle: string | undefined
): boolean {
  const { ownerDocument } = popup;
  const view = ownerDocument.defaultView;
  if (!view) {
    return false;
  }

  const probe = ownerDocument.createElement(popup.localName);
  probe.inert = true;
  probe.setAttribute('aria-hidden', 'true');
  probe.className = classes;
  probe.dir = popup.dir;
  for (const attribute of popup.attributes) {
    if (attribute.name.startsWith('data-')) {
      probe.setAttribute(attribute.name, attribute.value);
    }
  }

  probe.style.cssText = authoredStyle ?? '';
  probe.style.setProperty('display', 'block', 'important');
  probe.style.setProperty('visibility', 'hidden', 'important');
  probe.style.setProperty('pointer-events', 'none', 'important');
  probe.style.setProperty('transition', 'none', 'important');
  probe.style.setProperty('animation-play-state', 'paused', 'important');

  // A nonempty intrinsic box lets percentage-based motion resolve to its used transform.
  const content = ownerDocument.createElement('span');
  content.style.setProperty('all', 'initial', 'important');
  content.style.setProperty('display', 'block', 'important');
  content.style.setProperty('width', `${Math.max(1, popup.clientWidth)}px`, 'important');
  content.style.setProperty('height', `${Math.max(1, popup.clientHeight)}px`, 'important');
  probe.append(content);
  popup.before(probe);

  try {
    const base = readPhaseStyle(probe, view);
    if (getPickerMotionEffect(probe) === 'geometry') {
      return false;
    }

    let hasNamedPaint = false;
    for (const phase of phases) {
      for (const step of steps) {
        probe.className = `${classes} ${name} ${name}-${phase} ${name}-${phase}-${step}`;
        const style = readPhaseStyle(probe, view);
        const effect = getPickerMotionEffect(probe);
        if (style.geometry !== base.geometry || effect === 'geometry') {
          return false;
        }

        const paintsWithKeyframes = effect === 'paint' && style.animationName !== base.animationName;
        hasNamedPaint ||= style.paint !== base.paint || paintsWithKeyframes;
      }
    }

    // A selector that matches only the live panel leaves no evidence on this probe.
    return hasNamedPaint;
  }
  finally {
    probe.remove();
  }
}

/** Rechecks a custom name on a new motion or when the authored popup or its portal changes. */
export function createPickerPaintMotionProbe(
  popup: HTMLElement,
  getAuthoredStyle: () => string | undefined
) {
  let previous: {
    name: string;
    revision: number;
    parent: ParentNode;
    classes: string;
    style?: string;
    paintOnly: boolean;
  } | undefined;

  return usesPaintOnlyMotion;

  /** Reuses the phase reads while the authored CSS scope and popup styling stay the same. */
  function usesPaintOnlyMotion(name: string, revision: number) {
    const parent = popup.parentNode;
    if (!parent) {
      return false;
    }

    const motionClasses = new Set([name]);
    for (const phase of phases) {
      motionClasses.add(`${name}-${phase}`);
      for (const step of steps) motionClasses.add(`${name}-${phase}-${step}`);
    }
    const classes = Array.from(popup.classList).filter(value => !motionClasses.has(value)).join(' ');
    const style = getAuthoredStyle();
    if (previous?.name === name && previous.revision === revision && previous.parent === parent
      && previous.classes === classes && previous.style === style) {
      return previous.paintOnly;
    }

    const paintOnly = inspectMotion(popup, classes, name, style);
    previous = { name, revision, parent, classes, style, paintOnly };
    return paintOnly;
  }
}
