export interface SettingsState {
  sound: boolean
  shake: boolean
  performance: boolean
}

export interface Save {
  best: number[]
  settings: SettingsState
}

const key = 'pileup.v1'

export function readSave(): Save {
  const fallback: Save = { best: [0, 0, 0], settings: {
    sound: true, shake: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, performance: false,
  } }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!raw || typeof raw !== 'object') return fallback
    for (const setting of ['sound', 'shake', 'performance'] as const) {
      if (typeof raw.settings?.[setting] === 'boolean') fallback.settings[setting] = raw.settings[setting]
    }
    if (Array.isArray(raw.best)) fallback.best = fallback.best.map((value, i) =>
      Number.isSafeInteger(raw.best[i]) && raw.best[i] >= 0 ? raw.best[i] : value)
  } catch { return fallback }
  return fallback
}

export function persist(save: Save) {
  try { localStorage.setItem(key, JSON.stringify(save)) } catch { return }
}
