'use client';

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';

export interface CivicDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  descriptionId?: string;
  role?: 'dialog' | 'alertdialog';
  closeOnBackdropClick?: boolean;
  disableClose?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
  children: ReactNode;
}

export function CivicDialog({
  open,
  onClose,
  titleId,
  descriptionId,
  role = 'dialog',
  closeOnBackdropClick = true,
  disableClose = false,
  initialFocusRef,
  className = 'fixed inset-0 m-auto w-[calc(100%_-_24px)] max-w-lg max-h-[calc(100dvh_-_24px)] overflow-y-auto rounded-2xl border border-[#E2DFD6] bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/60',
  children,
}: CivicDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      node.showModal();
      const target = initialFocusRef?.current
        ?? node.querySelector<HTMLElement>('[data-dialog-initial-focus], button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      target?.focus();
    } else if (!open && node.open) {
      node.close();
      if (openerRef.current?.isConnected) {
        openerRef.current.focus({ preventScroll: true });
      }
    }
  }, [open, initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={event => {
        event.preventDefault();
        if (!disableClose) onClose();
      }}
      onClick={event => {
        if (closeOnBackdropClick && !disableClose && event.target === dialogRef.current) {
          onClose();
        }
      }}
      className={className}
    >
      {children}
    </dialog>
  );
}
