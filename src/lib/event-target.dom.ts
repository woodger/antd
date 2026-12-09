/** Uses an authored event owner for one synchronous call and restores the native dispatch target. */
export function withEventCurrentTarget<T extends Event, E extends Element>(
  event: T, target: E, handler: (event: T & { currentTarget: E; }) => void
) {
  if (event.currentTarget === target) {
    handler(event as T & { currentTarget: E; });
    return;
  }

  const descriptor = Object.getOwnPropertyDescriptor(event, 'currentTarget');
  Object.defineProperty(event, 'currentTarget', { configurable: true, value: target });
  try {
    handler(event as T & { currentTarget: E; });
  }
  finally {
    if (descriptor) {
      Object.defineProperty(event, 'currentTarget', descriptor);
    }
    else {
      Reflect.deleteProperty(event, 'currentTarget');
    }
  }
}
