import type { CSSProperties } from 'react'
import { t } from '../i18n'
import { FAMILIES, getVariant, PALOS } from '../music/palos'
import { flowerPath } from './shape'

const TILES = PALOS.map((palo) => ({ palo, path: flowerPath(palo, getVariant(palo, undefined), 100) }))

export function Palos({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  return (
    <div className="palos">
      {FAMILIES.map((family) => (
        <section key={family} aria-labelledby={`family-${family}`}>
          <h3 id={`family-${family}`}>{t[family]}</h3>
          <div className="tiles">
            {TILES.filter(({ palo }) => palo.family === family).map(({ palo, path }) => (
              <button
                key={palo.id}
                className="tile"
                aria-pressed={palo.id === current}
                style={{ '--tile': palo.palette.bg, '--tile-petal': palo.palette.petal, '--tile-ink': palo.palette.ink } as CSSProperties}
                onClick={() => onPick(palo.id)}
              >
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <path d={path} />
                </svg>
                <span>{palo.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
