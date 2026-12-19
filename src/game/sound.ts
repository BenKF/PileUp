export class Sound {
  private context?: AudioContext
  private master?: GainNode
  private motor?: OscillatorNode
  private overtone?: OscillatorNode
  private motorGain?: GainNode
  private motorFilter?: BiquadFilterNode
  private noise?: AudioBuffer
  private voices = new Set<AudioScheduledSourceNode>()
  private enabled = true
  private active = true

  gesture(): void {
    if (!this.enabled || typeof AudioContext === 'undefined') return
    if (!this.context) {
      let ctx: AudioContext
      try { ctx = new AudioContext() } catch { return }
      this.context = ctx
      const compressor = ctx.createDynamicsCompressor()
      this.master = ctx.createGain()
      this.master.gain.value = this.active ? .52 : 0
      this.master.connect(compressor).connect(ctx.destination)
      this.motor = ctx.createOscillator()
      this.motor.type = 'sawtooth'
      this.motor.frequency.value = 39
      this.overtone = ctx.createOscillator()
      this.overtone.type = 'triangle'
      this.overtone.frequency.value = 77
      this.motorFilter = ctx.createBiquadFilter()
      this.motorFilter.type = 'lowpass'
      this.motorFilter.frequency.value = 280
      this.motorFilter.Q.value = 1.2
      this.motorGain = ctx.createGain()
      this.motorGain.gain.value = 0
      this.motor.connect(this.motorFilter)
      this.overtone.connect(this.motorFilter)
      this.motorFilter.connect(this.motorGain).connect(this.master)
      this.motor.start()
      this.overtone.start()
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      let k = 83729
      for (let i = 0; i < data.length; i++) {
        k = (Math.imul(k, 1664525) + 1013904223) | 0
        data[i] = k / 2147483648
      }
    }
    void this.context.resume().catch(() => {})
  }

  settings(on: boolean) {
    this.enabled = on
    this.volume()
  }

  activity(on: boolean) {
    this.active = on
    this.volume()
  }

  private volume() {
    const ctx = this.context
    if (!ctx || !this.master) return
    this.master.gain.setTargetAtTime(this.active && this.enabled ? .52 : 0, ctx.currentTime, .015)
    if (!this.active || !this.enabled) this.stopVoices()
  }

  engine(speed: number, boost: boolean, running: boolean) {
    const ctx = this.context
    if (!ctx || !this.motor || !this.overtone || !this.motorGain || !this.motorFilter) return
    const rpm = Math.max(0, speed) * 2.35
    this.motor.frequency.setTargetAtTime(38 + rpm + (boost ? 14 : 0), ctx.currentTime, .08)
    this.overtone.frequency.setTargetAtTime(76 + rpm * 1.96 + (boost ? 22 : 0), ctx.currentTime, .08)
    this.motorFilter.frequency.setTargetAtTime(240 + rpm * 5.5 + (boost ? 380 : 0), ctx.currentTime, .08)
    this.motorGain.gain.setTargetAtTime(running && this.active && this.enabled ? .043 + rpm * .0005 + (boost ? .035 : 0) : 0, ctx.currentTime, .045)
  }

  private voice(source: AudioScheduledSourceNode, time: number, duration: number) {
    if (this.voices.size >= 25) {
      const oldest = this.voices.values().next().value
      if (oldest) { oldest.stop(); this.voices.delete(oldest) }
    }
    this.voices.add(source)
    source.onended = () => { this.voices.delete(source); source.disconnect() }
    source.start(time)
    source.stop(time + duration)
  }

  private tone(freq: number, end: number, level: number, duration: number, delay = 0, type: OscillatorType = 'sine') {
    const ctx = this.context
    if (!ctx || !this.master || !this.active || !this.enabled) return
    const when = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, when)
    osc.frequency.exponentialRampToValueAtTime(end, when + duration * .85)
    gain.gain.setValueAtTime(.001, when)
    gain.gain.exponentialRampToValueAtTime(level, when + .018)
    gain.gain.exponentialRampToValueAtTime(.001, when + duration)
    osc.connect(gain).connect(this.master)
    this.voice(osc, when, duration)
  }

  private burst(cutoff: number, level: number, duration: number, metallic: boolean) {
    const ctx = this.context
    if (!ctx || !this.noise || !this.master || !this.active || !this.enabled) return
    const when = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = metallic ? 'bandpass' : 'lowpass'
    filter.Q.value = metallic ? .75 : 1.6
    filter.frequency.setValueAtTime(cutoff, when)
    filter.frequency.exponentialRampToValueAtTime(cutoff * .28, when + duration)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(level, when)
    gain.gain.exponentialRampToValueAtTime(.001, when + duration)
    src.connect(filter).connect(gain).connect(this.master)
    this.voice(src, when, duration)
  }

  impact(strength: number) {
    const power = Math.min(1, strength / 24)
    this.burst(1850 + power * 1800, .23 + power * .28, .18 + power * .13, true)
    this.tone(113 + power * 37, 43, Math.max(.02, power * .31), .21)
  }

  explosion() {
    this.burst(630, .84, .75, false)
    this.burst(3000, .49, .31, true)
    this.tone(93, 24, .63, .56)
  }

  charge() {
    this.tone(606, 606, .13, .19, 0, 'triangle')
    this.tone(909, 909, .11, .26, .12, 'triangle')
  }

  pickup() {
    this.tone(820, 930, .10, .13, 0, 'triangle')
    this.tone(1230, 1360, .09, .19, .072, 'triangle')
  }

  results(hit: boolean) {
    for (const [i, pitch] of (hit ? [392, 494, 587, 784] : [349, 294, 220]).entries()) {
      this.tone(pitch, pitch, .10, .28 + i * .04, i * .105, 'triangle')
    }
  }

  stopVoices() {
    for (const src of this.voices) src.stop()
    this.voices.clear()
  }

  dispose() {
    this.stopVoices()
    this.motor?.stop()
    this.overtone?.stop()
    if (this.context) void this.context.close().catch(() => {})
    this.context = undefined
  }
}
