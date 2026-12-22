import { useEffect, useRef, type ReactNode } from 'react'
import { t } from '../i18n'
import { Close } from './icons'

/** Feuille modale sur téléphone. Sur grand écran le contenu est posé à côté, sans feuille. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-body">
        <header>
          <h2>{title}</h2>
          <button className="round" aria-label={t.close} onClick={onClose}>
            <Close />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
