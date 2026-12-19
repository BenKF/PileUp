import * as THREE from 'three'
import { Boxes } from './art'
import { prizeColors, type Course, type Pickup, type Prize } from './courses'

const face: Record<Prize, { fill: number; shine: number; ink: number; pixels: string[] }> = {
  cash: { fill: 0x5a3a0a, shine: 0xffef9a, ink: 0x3b2609, pixels: ['0001000','0011100','0101010','0111000','0011100','0001110','0101010','0011100','0001000'] },
  nitro: { fill: 0x135367, shine: 0xc7ffff, ink: 0x093146, pixels: ['0001110','0011100','0011000','0111110','0001100','0011000','0010000'] },
  blast: { fill: 0x752e1d, shine: 0xffe1ad, ink: 0x48201c, pixels: ['0000011','0000101','0011100','0111110','1111111','1111111','0111110','0011100'] },
  double: { fill: 0x661c53, shine: 0xffe1fa, ink: 0x461638, pixels: ['1100101','0010101','0100010','1000101','1110101'] },
}

function lit(boxes: Boxes, material: THREE.MeshBasicMaterial) {
  const mesh = boxes.mesh()
  mesh.material.dispose()
  return new THREE.Mesh(mesh.geometry, material)
}

function token(pickup: Pickup, material: THREE.MeshBasicMaterial) {
  const { kind, x, z, air } = pickup
  const style = face[kind], color = prizeColors[kind]
  const body = new Boxes(), pads = new Boxes(), oct = [.52, .76, .94, .94, .94, .94, .94, .76, .52]
  for (const [row, half] of oct.entries()) {
    const y = (row - 4) * .196
    body.box(0, y, -.09, half * 2 + .126, .196, .34, 0x15182a)
      .box(0, y, .095, half * 2, .195, .13, color)
      .box(0, y, .169, half * 2 - .29, .195, .045, row % 2 ? style.fill : style.ink)
    if (row > 5) body.box(-half + .15, y, .182, .105, .196, .055, style.shine)
  }
  body.box(0, .779, .202, .81, .083, .047, style.shine).box(0, -.779, .202, .79, .060, .047, style.fill)
  const scale = kind === 'double' ? .196 : .136
  for (const [j, row] of style.pixels.entries()) for (const [i, bit] of [...row].entries()) {
    if (bit === '1') body.box((i - 3) * scale, ((style.pixels.length - 1) / 2 - j) * scale,
      .231, scale, scale, .055, style.shine)
  }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    body.box(side * (1.13 + i * .20), (i - 1) * .27 * side, -.005, .106 - i * .019, .10, .106 - i * .019, i % 2 ? style.shine : color)
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8
    pads.box(Math.sin(angle) * 1.20, .052, Math.cos(angle) * 1.06, .22, .019, .19, i % 2 ? style.fill : color)
  }
  const mesh = lit(body, material), pad = lit(pads, material)
  mesh.position.set(x, air ?? 1.53, z)
  pad.position.set(x, 0, z)
  const group = new THREE.Group()
  group.add(mesh, pad)
  return { group, mesh, height: mesh.position.y }
}

export class Pickups {
  private readonly tokens: ReturnType<typeof token>[]

  constructor(group: THREE.Group, course: Course) {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    this.tokens = course.pickups.map(p => {
      const prize = token(p, material)
      group.add(prize.group)
      return prize
    })
  }

  update(time: number, collected?: ReadonlySet<number>, scouting = false, crash = false): void {
    for (const [i, { group, mesh, height }] of this.tokens.entries()) {
      group.visible = !crash && !collected?.has(i)
      if (!group.visible) continue
      mesh.position.y = height + .10 * Math.sin(time * 2.6 + i)
      mesh.rotation.x = scouting ? -1.16 : 0
      mesh.rotation.y = .19 * Math.sin(time * 2.1 + i * .7)
      mesh.scale.setScalar(scouting ? 1.45 : 1)
    }
  }
}
