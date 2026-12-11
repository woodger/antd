// Resolves the hover boundary when a portaled submenu crosses a shadow root.
import { popupConnections } from '../popup/popup-ownership.dom';

/** When moving into an open ShadowRoot, the browser supplies the host instead of the target inside it. */
export function getMenuHoverRelatedTarget(event: MouseEvent, entering: boolean): Node | null {
  const target = event.relatedTarget;
  if (!(target instanceof Node)) {
    return null;
  }
  if (entering || !(target instanceof Element) || !target.shadowRoot) {
    return target;
  }

  let hit = target.shadowRoot.elementFromPoint(event.clientX, event.clientY);
  while (hit?.shadowRoot) {
    const inner = hit.shadowRoot.elementFromPoint(event.clientX, event.clientY);
    if (!inner || inner === hit) break;
    hit = inner;
  }
  return hit ?? target;
}

/** Finds the first popup of this branch in the origin's portal and shadow-host chain. */
export function findMenuPopupOwner(origin: Node, belongsToBranch: (target: Node) => boolean) {
  let element = origin instanceof Element ? origin : origin.parentElement;
  const visited = new Set<Element>();

  while (element && !visited.has(element)) {
    visited.add(element);
    const surface = element.closest<HTMLElement>('[popover]:popover-open');
    if (surface?.hasAttribute('data-menu-popup-path') && belongsToBranch(surface)) {
      return surface;
    }

    const owner = surface ? popupConnections.get(surface) : undefined;
    const root = element.getRootNode();
    element = owner?.anchor ?? (root instanceof ShadowRoot ? root.host : null);
  }
}

/** Сохраняет логическую границу пункта, когда портал пересоздаёт его под указателем. */
export function createMenuPopupItemHover() {
  let hovered: { key: string; row: HTMLElement; x: number; y: number; } | undefined;

  /** Снимает слежение при уходе указателя, смене пункта или размонтировании Menu. */
  function clear() {
    if (!hovered) return;

    const document = hovered.row.ownerDocument;
    hovered = undefined;
    document.removeEventListener('pointermove', move, true);
    document.removeEventListener('pointerout', exitDocument, true);
  }

  /** Запоминает позицию внутри пункта и освобождает состояние при реальном уходе. */
  function move(event: PointerEvent) {
    if (!hovered) return;

    const { clientX, clientY } = event;
    if (event.composedPath().includes(hovered.row)) {
      hovered.x = clientX;
      hovered.y = clientY;
    }
    else if (hovered.row.isConnected || clientX !== hovered.x || clientY !== hovered.y) {
      clear();
    }
  }

  /** Выход из окна может произойти без последующего pointermove в документе. */
  function exitDocument(event: PointerEvent) {
    if (event.relatedTarget === null) clear();
  }

  /** Повторный hit test после замены DOM сохраняет hover прежнего ключа. */
  function shouldNotify(key: string, event: MouseEvent) {
    const row = event.currentTarget;
    if (!event.isTrusted || !(row instanceof HTMLElement) || !row.closest('[data-menu-popup-path]')) {
      return true;
    }

    const { clientX: x, clientY: y } = event;
    if (hovered?.key === key && !hovered.row.isConnected && hovered.x === x && hovered.y === y) {
      hovered.row = row;
      return false;
    }

    clear();
    hovered = { key, row, x, y };
    const document = row.ownerDocument;
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerout', exitDocument, true);
    return true;
  }

  return { clear, shouldNotify };
}
