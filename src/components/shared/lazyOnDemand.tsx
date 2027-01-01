'use client';

import { useEffect, useState, type ComponentType } from 'react';

/**
 * Renders a component from a separate chunk the first time it is shown.
 * Unlike React.lazy, the loader starts in an effect, so server rendering and
 * unit harnesses that only call the page function never touch it.
 */
export function lazyOnDemand<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const loadOnce = () => {
    if (!pending) {
      pending = load().then((component) => {
        loaded = component;
        return component;
      }).catch((error) => {
        pending = null;
        throw error;
      });
    }
    return pending;
  };
  function LazyOnDemand(props: P) {
    const [component, setComponent] = useState<ComponentType<P> | null>(() => loaded);
    useEffect(() => {
      if (component) return;
      let active = true;
      loadOnce().then((next) => {
        if (active) setComponent(() => next);
      }).catch(() => {});
      return () => {
        active = false;
      };
    }, [component]);
    const Loaded = component;
    return Loaded ? <Loaded {...props} /> : null;
  }
  return LazyOnDemand;
}
