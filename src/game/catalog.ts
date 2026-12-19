export const junctions = [
  { name: 'Rush Hour', city: 'New York', country: 'USA', tip: 'Hit the taxi wave, or take the left ramp over it to catch the express buses.', targets: [250000, 550000, 1000000] },
  { name: 'Tanker Row', city: 'Rotterdam', country: 'NL', tip: 'Cut left for Blast+ and the tankers, or jump the queue on the right for double damage.', targets: [750000, 1750000, 3000000] },
  { name: 'Midnight Mile', city: 'Tokyo', country: 'JP', tip: 'Take the right ramp to the skyway, or stay low for the crossing beyond it.', targets: [325000, 700000, 1250000] },
  { name: 'Market Rush', city: 'Bangkok', country: 'TH', tip: 'Catch the turning tuk-tuks or thread the market to reach the heavy traffic.', targets: [200000, 600000, 1100000] },
  { name: 'Grand Tour', city: 'Paris', country: 'FR', tip: 'Choose a side of the gardens. Jump the outer ring to hit the inner convoy.', targets: [400000, 950000, 1500000] },
]

export type Kind = 'gt' | 'rs' | 'pickup' | 'taxi' | 'sedan' | 'van' | 'bus' | 'tanker' | 'truck' | 'tuktuk' | 'deux'

export const ramVan = { kind: 'van', name: 'Ram Van', color: 0x47526a, speed: 2, mass: 5 } as const

export const garage = [
  { kind: 'gt', name: 'Raven GT', color: 0xf32b21, speed: 4, mass: 3 },
  { kind: 'rs', name: 'Volt RS', color: 0xffbe14, speed: 5, mass: 2 },
  { kind: 'pickup', name: 'Bruiser', color: 0x158ce4, speed: 3, mass: 5 },
  ramVan,
] as const

export const vehicleCount = (vanUnlocked: boolean) => vanUnlocked ? garage.length : garage.length - 1

export const handling = {
  gt: { mass: 1.9, cap: 33, acceleration: 10.8, steer: .43, blast: 14.2 },
  rs: { mass: 1.42, cap: 40, acceleration: 12.8, steer: .49, blast: 14.2 },
  pickup: { mass: 3.05, cap: 29, acceleration: 9.25, steer: .37, blast: 14.2 },
  van: { mass: 4.6, cap: 25, acceleration: 8.6, steer: .34, blast: 17 },
}
