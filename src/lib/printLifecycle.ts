/**
 * Client-side registry for active PDF print blob: URLs and hidden print iframes.
 * Kept free of jsPDF imports so storage.ts and route shells can purge print
 * artifacts on privacy wipe without pulling PDF generation into their bundles.
 */

interface TrackedPrintEntry {
  blobUrl: string;
  iframe: HTMLIFrameElement;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

const activePrintEntries = new Set<TrackedPrintEntry>();

export function registerPrintArtifact(
  blobUrl: string,
  iframe: HTMLIFrameElement,
  cleanupDelayMs = 60_000,
): () => void {
  const entry: TrackedPrintEntry = { blobUrl, iframe, cleanupTimer: null };
  activePrintEntries.add(entry);

  const release = () => {
    if (!activePrintEntries.has(entry)) return;
    activePrintEntries.delete(entry);
    if (entry.cleanupTimer !== null) {
      clearTimeout(entry.cleanupTimer);
      entry.cleanupTimer = null;
    }
    try {
      entry.iframe.remove();
    } catch {
      /* Iframe already detached. */
    }
    try {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(entry.blobUrl);
      }
    } catch {
      /* Ignore revocation failure in restricted contexts. */
    }
  };

  if (cleanupDelayMs > 0) {
    entry.cleanupTimer = setTimeout(release, cleanupDelayMs);
  }

  return release;
}

export function purgePrintArtifacts(): number {
  let purged = 0;
  for (const entry of Array.from(activePrintEntries)) {
    activePrintEntries.delete(entry);
    if (entry.cleanupTimer !== null) {
      clearTimeout(entry.cleanupTimer);
      entry.cleanupTimer = null;
    }
    try {
      entry.iframe.remove();
    } catch {
      /* Iframe already detached. */
    }
    try {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(entry.blobUrl);
      }
    } catch {
      /* Ignore revocation failure. */
    }
    purged += 1;
  }

  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('iframe[src^="blob:"]').forEach(node => {
      const src = node.getAttribute('src');
      try {
        node.remove();
      } catch {
        /* Already detached. */
      }
      if (src && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(src);
        } catch {
          /* Ignore revocation failure. */
        }
      }
      purged += 1;
    });
  }

  return purged;
}

export function getActivePrintArtifactCount(): number {
  return activePrintEntries.size;
}
