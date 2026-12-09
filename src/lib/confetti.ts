/** Coriandoli leggeri su canvas (nessuna dipendenza). Rispetta "riduci movimento". */
export function fireConfetti(colors?: string[]) {
  if (typeof window === 'undefined') return
  navigator.vibrate?.([30, 40, 60])
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  const css = getComputedStyle(document.documentElement)
  const palette =
    colors ??
    ['--ul-accent', '--ul-success', '--ul-warning', '--ul-sonno', '--ul-checkin', '--ul-calendario']
      .map((v) => css.getPropertyValue(v).trim())
      .filter(Boolean)

  const canvas = document.createElement('canvas')
  const dpr = window.devicePixelRatio || 1
  canvas.width = window.innerWidth * dpr
  canvas.height = window.innerHeight * dpr
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:100'
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas.remove()
  ctx.scale(dpr, dpr)

  const W = window.innerWidth
  const H = window.innerHeight
  const parts = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3,
    y: H * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    c: palette[Math.floor(Math.random() * palette.length)],
  }))

  const start = performance.now()
  const frame = (t: number) => {
    const elapsed = t - start
    ctx.clearRect(0, 0, W, H)
    for (const p of parts) {
      p.vy += 0.35
      p.vx *= 0.99
      p.x += p.vx
      p.y += p.vy
      p.r += p.vr
      ctx.save()
      ctx.globalAlpha = Math.max(0, 1 - elapsed / 1800)
      ctx.translate(p.x, p.y)
      ctx.rotate(p.r)
      ctx.fillStyle = p.c
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx.restore()
    }
    if (elapsed < 1800) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
