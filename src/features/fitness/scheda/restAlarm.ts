/**
 * Avviso di fine recupero: tre "bip" programmati con Web Audio all'istante esatto di fine
 * (così suonano anche se i timer JS rallentano con l'app in secondo piano) + vibrazione.
 * Su web non è garantito a schermo bloccato: il timer resta comunque basato su timestamp.
 */
let ctx: AudioContext | null = null
let scheduled: OscillatorNode[] = []
let vibrateTimer: number | undefined

/** Da chiamare dentro un gesto dell'utente: sblocca l'audio sui browser che lo richiedono. */
export function primeAudio() {
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

export function cancelRestAlarm() {
  for (const o of scheduled) {
    try {
      o.stop()
    } catch {
      /* già fermo */
    }
  }
  scheduled = []
  window.clearTimeout(vibrateTimer)
}

/** Programma l'avviso per `endsAt` (ms epoch); sostituisce quello precedente. */
export function scheduleRestAlarm(endsAt: number) {
  cancelRestAlarm()
  const delay = (endsAt - Date.now()) / 1000
  if (delay <= 0) return
  vibrateTimer = window.setTimeout(
    () => navigator.vibrate?.([200, 100, 200, 100, 300]),
    delay * 1000,
  )
  const ac = primeAudio()
  if (!ac) return
  const t0 = ac.currentTime + delay
  for (let k = 0; k < 3; k++) {
    const start = t0 + k * 0.28
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'sine'
    osc.frequency.value = k === 2 ? 1175 : 880
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2)
    osc.connect(gain).connect(ac.destination)
    osc.start(start)
    osc.stop(start + 0.22)
    scheduled.push(osc)
  }
}
