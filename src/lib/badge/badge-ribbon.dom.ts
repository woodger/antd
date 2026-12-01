import {
  getBadgeStyleDeclarations, resolveBadgeStyleLayers, type BadgeStyleInput
} from './badge-style.engine';

/** Preserves the upstream style diff. A shorthand does not force an unchanged longhand to be written again. */
export function connectBadgeRibbonStyle(node: HTMLElement) {
  const parser = node.ownerDocument.createElement('span').style;
  let previous = new Map<string, { value: string; priority: string; }>();

  return applyLayers;

  /** Drops invalid text values before applying any authored or generated CSS objects. */
  function readText(layer: string) {
    parser.cssText = layer;
    return parser.cssText;
  }

  /** Writes only properties whose authored values changed across inputs. */
  function applyLayers(input: readonly BadgeStyleInput[]) {
    const layers = resolveBadgeStyleLayers(input, readText);
    const next = new Map<string, { value: string; priority: string; }>();

    for (const layer of layers) {
      const resolved = typeof layer === 'string' ? readText(layer) : layer;
      for (const { property, value, priority } of getBadgeStyleDeclarations([resolved])) {
        next.set(property, { value, priority });
      }
    }

    for (const property of previous.keys()) {
      if (!next.has(property)) node.style.removeProperty(property);
    }
    for (const [property, current] of next) {
      const old = previous.get(property);
      if (old?.value !== current.value || old.priority !== current.priority) {
        node.style.setProperty(property, current.value, current.priority);
      }
    }
    previous = next;
  }
}
