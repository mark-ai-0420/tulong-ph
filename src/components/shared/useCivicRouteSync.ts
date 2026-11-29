'use client';

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { getHtmlLang, isLanguage, type Language } from '@/lib/i18n';

export function useCivicRouteSync(
  setLanguage: Dispatch<SetStateAction<Language>>,
  language?: Language
) {
  const [privacyToast, setPrivacyToast] = useState(false);
  useEffect(() => {
    if (window.location.hash !== '#privacy-cleared') return;
    const timer = setTimeout(() => {
      setPrivacyToast(true);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }, 0);
    const dismiss = setTimeout(() => setPrivacyToast(false), 5000);
    return () => { clearTimeout(timer); clearTimeout(dismiss); };
  }, []);

  useEffect(() => {
    const syncLanguage = () => {
      try {
        const savedLanguage = localStorage.getItem('tulong_lang');
        const nextLang: Language = isLanguage(savedLanguage) ? savedLanguage : 'taglish';
        setLanguage(nextLang);
        document.documentElement.lang = getHtmlLang(nextLang);
      }
      catch {
        setLanguage('taglish');
        document.documentElement.lang = getHtmlLang('taglish');
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'tulong_lang' || event.key === null) syncLanguage();
    };
    syncLanguage();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [setLanguage]);

  useEffect(() => {
    if (language) {
      document.documentElement.lang = getHtmlLang(language);
    }
  }, [language]);

  return { privacyToast, setPrivacyToast };
}
