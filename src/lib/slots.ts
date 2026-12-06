interface Job { fn: () => void; dead: boolean; held: boolean }

function makePool(max: number) {
  let active = 0;
  const queue: Job[] = [];
  const pump = () => {
    while (active < max) {
      const j = queue.shift();
      if (!j) return;
      if (j.dead) continue;
      j.held = true;
      active++;
      j.fn();
    }
  };
  /** Wait for a free slot, then call fn. Returns a function that releases/cancels (safe to call twice). */
  return (fn: () => void): (() => void) => {
    const j: Job = { fn, dead: false, held: false };
    queue.push(j);
    pump();
    return () => {
      if (j.dead) return;
      j.dead = true;
      if (j.held) {
        active--;
        pump();
      }
    };
  };
}

/** Cap on simultaneous photo downloads, so fast scrolling never floods the vault. */
export const requestSlot = makePool(4);
/** Video preview frames are heavier: only 2 at a time. */
export const requestVideoSlot = makePool(2);

/** Small in-memory thumbnails (object URLs) keyed by file id, so scrolling back is instant. */
export const thumbCache = new Map<string, string>();
