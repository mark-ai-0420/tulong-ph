import {
  canPersistRouteMemory,
  clearRouteMemory,
  readCurrentRestoreMarker,
  reconcileRouteMemoryRestoreMarker,
  ROUTE_MEMORY_RESTORE_MARKER_KEY,
  ROUTE_MEMORY_STEP_PREFIX,
  ROUTE_MEMORY_TAB_PREFIX,
  type RouteMemoryKey,
} from './storage.ts';

export type PillarRouteTab = 'triage' | 'print_forms' | 'directory';
export type PillarWizardStep = 1 | 2 | 3;

export { clearRouteMemory, reconcileRouteMemoryRestoreMarker, type RouteMemoryKey };

function isValidTab(value: string | null): value is PillarRouteTab {
  return value === 'triage' || value === 'print_forms' || value === 'directory';
}

function parseStep(value: string | null): PillarWizardStep {
  if (value === '2') return 2;
  if (value === '3') return 3;
  return 1;
}

export function loadRouteTab(route: RouteMemoryKey): PillarRouteTab {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return 'triage';
  const reconciled = reconcileRouteMemoryRestoreMarker();
  if (!reconciled.ok) return 'triage';
  try {
    const raw = sessionStorage.getItem(`${ROUTE_MEMORY_TAB_PREFIX}${route}`);
    return isValidTab(raw) ? raw : 'triage';
  } catch {
    return 'triage';
  }
}

export function saveRouteTab(route: RouteMemoryKey, tab: PillarRouteTab): boolean {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return false;
  if (!canPersistRouteMemory()) return false;
  const reconciled = reconcileRouteMemoryRestoreMarker();
  if (!reconciled.ok) return false;
  if (!canPersistRouteMemory()) return false;
  if (readCurrentRestoreMarker() !== reconciled.marker) return false;
  try {
    sessionStorage.setItem(`${ROUTE_MEMORY_TAB_PREFIX}${route}`, tab);
    sessionStorage.setItem(ROUTE_MEMORY_RESTORE_MARKER_KEY, reconciled.marker);
    return true;
  } catch {
    return false;
  }
}

export function loadRouteStep(route: RouteMemoryKey): PillarWizardStep {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return 1;
  const reconciled = reconcileRouteMemoryRestoreMarker();
  if (!reconciled.ok) return 1;
  try {
    const raw = sessionStorage.getItem(`${ROUTE_MEMORY_STEP_PREFIX}${route}`);
    return parseStep(raw);
  } catch {
    return 1;
  }
}

export function saveRouteStep(route: RouteMemoryKey, step: PillarWizardStep): boolean {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return false;
  if (!canPersistRouteMemory()) return false;
  const reconciled = reconcileRouteMemoryRestoreMarker();
  if (!reconciled.ok) return false;
  if (!canPersistRouteMemory()) return false;
  if (readCurrentRestoreMarker() !== reconciled.marker) return false;
  try {
    sessionStorage.setItem(`${ROUTE_MEMORY_STEP_PREFIX}${route}`, String(step));
    sessionStorage.setItem(ROUTE_MEMORY_RESTORE_MARKER_KEY, reconciled.marker);
    return true;
  } catch {
    return false;
  }
}
