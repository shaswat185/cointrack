/** Runs low-priority work once the browser is free. Returns a cancel function. */
export function whenIdle(task) {
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(task);
    return () => window.cancelIdleCallback(id);
  }
  const timer = setTimeout(task, 2000);
  return () => clearTimeout(timer);
}
