'use client';

import { useEffect, useState, type ComponentType } from 'react';
import type { Language } from '@/lib/i18n';

const failureCopy: Record<Language, { message: string; retry: string }> = {
  taglish: { message: 'Hindi ma-load ang bahaging ito. Pakisubukan ulit.', retry: 'Subukan Ulit' },
  en: { message: 'This section could not be loaded. Please try again.', retry: 'Try Again' },
  cebuano: { message: 'Wala ma-load kini nga bahin. Palihug sulayi pag-usab.', retry: 'Sulayi Pag-usab' },
  hil: { message: 'Wala ma-load ini nga bahin. Palihog tilawi liwat.', retry: 'Tilawi Liwat' },
  war: { message: 'Waray ma-load ini nga bahin. Alayon pagsulayi utro.', retry: 'Sulayi Utro' },
  ilocano: { message: 'Saan a na-load daytoy a paset. Pangngaasiyo a padasen manen.', retry: 'Padasen Manen' },
};

function languageOf(props: object): Language {
  const value = (props as { language?: unknown }).language;
  return typeof value === 'string' && value in failureCopy ? (value as Language) : 'taglish';
}

/**
 * Renders a component from a separate chunk the first time it is shown.
 * Unlike React.lazy, the loader starts in an effect, so server rendering and
 * unit harnesses that only call the page function never touch it.
 * If the chunk cannot be loaded, an alert with a retry button is shown instead
 * of leaving the section blank.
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
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      if (component) return;
      let active = true;
      loadOnce().then((next) => {
        if (active) setComponent(() => next);
      }).catch(() => {
        if (active) setFailed(true);
      });
      return () => {
        active = false;
      };
    }, [component, attempt]);
    const Loaded = component;
    if (Loaded) return <Loaded {...props} />;
    if (!failed) return null;
    const copy = failureCopy[languageOf(props)];
    return (
      <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="flex-1">{copy.message}</p>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((count) => count + 1);
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm focus-ring"
        >
          {copy.retry}
        </button>
      </div>
    );
  }
  return LazyOnDemand;
}
