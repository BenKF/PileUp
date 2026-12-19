export const junctions = [
  { name: 'Rush Hour', targets: [250000, 550000, 1000000] },
  { name: 'Tanker Row', targets: [750000, 1250000, 1700000] },
  { name: 'Midnight Mile', targets: [325000, 700000, 1250000] },
]

export type Kind = 'gt' | 'rs' | 'pickup' | 'taxi' | 'sedan' | 'van' | 'bus' | 'tanker' | 'truck'

export const ramp = { x: 1.8, near: 19, far: 13, width: 3.45, rise: 1.28 }
export const ramVan = { kind: 'van', name: 'Ram Van', color: 0x47526a, speed: 2, mass: 5 } as const

export const garage = [
  { kind: 'gt', name: 'Raven GT', color: 0xf32b21, speed: 4, mass: 3 },
  { kind: 'rs', name: 'Volt RS', color: 0xffbe14, speed: 5, mass: 2 },
  { kind: 'pickup', name: 'Bruiser', color: 0x158ce4, speed: 3, mass: 5 },
  ramVan,
] as const

export const vehicleCount = (best: number[]) => garage.length - Number(!junctions.some((j, i) => best[i] >= j.targets[2]))

export const handling = {
  gt: { mass: 1.9, cap: 33, acceleration: 10.8, steer: .43, blast: 14.2 },
  rs: { mass: 1.42, cap: 40, acceleration: 12.8, steer: .49, blast: 14.2 },
  pickup: { mass: 3.05, cap: 29, acceleration: 9.25, steer: .37, blast: 14.2 },
  van: { mass: 4.6, cap: 25, acceleration: 8.6, steer: .34, blast: 17 },
}
