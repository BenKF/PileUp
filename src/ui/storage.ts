import { junctions } from '../game/catalog'

export interface SettingsState {
  sound: boolean
  shake: boolean
  performance: boolean
}

export interface Save {
  best: number[]
  vanUnlocked: boolean
  settings: SettingsState
}

const key = 'pileup.v1'

export function readSave(): Save {
  const fallback: Save = { best: junctions.map(() => 0), vanUnlocked: false, settings: {
    sound: true, shake: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, performance: false,
  } }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!raw || typeof raw !== 'object') return fallback
    for (const setting of ['sound', 'shake', 'performance'] as const) {
      if (typeof raw.settings?.[setting] === 'boolean') fallback.settings[setting] = raw.settings[setting]
    }
    if (Array.isArray(raw.best)) {
      fallback.best = fallback.best.map((value, i) =>
        Number.isSafeInteger(raw.best[i]) && raw.best[i] >= 0 ? raw.best[i] : value)
      // The original three-city save awarded gold at $1.7M on Tanker Row.
      const oldGold = raw.best.length === 3 && fallback.best[1] >= 1700000
      fallback.vanUnlocked = raw.vanUnlocked === true || oldGold || junctions.some((j, i) => fallback.best[i] >= j.targets[2])
    }
  } catch { return fallback }
  return fallback
}

export function persist(save: Save) {
  try { localStorage.setItem(key, JSON.stringify(save)) } catch { return }
}
