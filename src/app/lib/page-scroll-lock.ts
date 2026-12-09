let lockCount = 0;
let previousValues: Array<{ element: HTMLElement; overflowY: string }> = [];

/** Locks the app's actual scroll surfaces while a modal is open, including nested workspace views. */
export function acquirePageScrollLock() {
  if (lockCount === 0 && typeof document !== 'undefined') {
    previousValues = Array.from(document.querySelectorAll<HTMLElement>(
      '.workspace-page-scroll, .public-page-viewport'
    )).map((element) => {
      const overflowY = element.style.overflowY;
      element.style.overflowY = 'hidden';
      return { element, overflowY };
    });
  }
  lockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      previousValues.forEach(({ element, overflowY }) => {
        element.style.overflowY = overflowY;
      });
      previousValues = [];
    }
  };
}
