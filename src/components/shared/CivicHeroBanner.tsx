import type { LucideIcon } from 'lucide-react';
import type { Language } from '@/lib/i18n';

interface Props {
  title: string;
  accent: string;
  subtitle: string;
  language?: Language;
  inlineActionLabel?: string;
  inlineActionIcon?: LucideIcon;
  onInlineAction?: () => void;
}

export function CivicHeroBanner({
  title,
  accent,
  subtitle,
  inlineActionLabel,
  inlineActionIcon: InlineIcon,
  onInlineAction,
}: Props) {
  return (
    <section className="print:hidden space-y-1.5">
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-slate-900">
        {title} <span className="text-blue-900">{accent}</span>
      </h1>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">{subtitle}</p>
        {inlineActionLabel && onInlineAction && (
          <button
            type="button"
            onClick={onInlineAction}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs sm:text-sm font-semibold text-blue-900 hover:underline focus-ring rounded cursor-pointer"
          >
            {InlineIcon && <InlineIcon className="w-4 h-4 shrink-0" aria-hidden="true" />}
            <span>{inlineActionLabel}</span>
          </button>
        )}
      </div>
    </section>
  );
}
