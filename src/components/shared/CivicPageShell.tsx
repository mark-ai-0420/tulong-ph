import type { ReactNode } from 'react';
import { civicContainer } from './civicStyles';

interface Props { navigation: ReactNode; footer: ReactNode; children: ReactNode; overlays?: ReactNode; mainId?: string; className?: string }
export function CivicPageShell({ navigation, footer, children, overlays, mainId = 'main-content', className = '' }: Props) {
  return <div className={`min-h-[100dvh] flex flex-col w-full bg-[#FAF9F5] text-slate-900 font-sans antialiased ${className}`}>
    <a href={`#${mainId}`} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-[#1E2D40] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-lg focus-ring">Skip to main content</a>
    {navigation}<main id={mainId} tabIndex={-1} className={`flex-1 min-w-0 py-6 space-y-6 focus:outline-none ${civicContainer}`}>{children}</main>{footer}{overlays}
  </div>;
}
