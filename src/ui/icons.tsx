const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

export const Minus = () => <Icon d="M6 12h12" />
export const Plus = () => <Icon d="M6 12h12M12 6v12" />
export const Close = () => <Icon d="M7 7l10 10M17 7L7 17" />
export const Chevron = () => <Icon d="M7 10l5 5 5-5" />
export const Sliders = () => <Icon d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 100 4 2 2 0 000-4zM9 15a2 2 0 100 4 2 2 0 000-4z" />

export const PlayStop = ({ playing }: { playing: boolean }) => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">
    {playing ? <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" /> : <path d="M8 5.2v13.6a.7.7 0 001.07.6l10.6-6.8a.7.7 0 000-1.2L9.07 4.6A.7.7 0 008 5.2z" />}
  </svg>
)
