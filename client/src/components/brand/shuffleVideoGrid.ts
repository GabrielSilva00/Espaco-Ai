const columns = 3
const rows = 2
const cells = Array.from({ length: columns * rows }, (_, index) => index)
const holdMs = 4200
const fadeMs = 1800
const staggerMs = 350
const transitionMs = fadeMs + (cells.length / 2 - 1) * staggerMs

function shuffle(indices: number[]): number[] {
  const shuffled = [...indices]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1))
    const moved = shuffled[index]
    shuffled[index] = shuffled[other]
    shuffled[other] = moved
  }
  return shuffled
}

function createTransition(order: number[], start: number) {
  const pairs = shuffle(cells)
  const next = [...order]
  const delay = cells.map(() => 0)
  for (let index = 0; index < pairs.length; index += 2) {
    const first = pairs[index]
    const second = pairs[index + 1]
    next[first] = order[second]
    next[second] = order[first]
    const pairDelay = (index / 2) * staggerMs
    delay[first] = pairDelay
    delay[second] = pairDelay
  }
  return { start, next, delay }
}

/** Cada quadro do MP4 contém os seis clipes em posições fixas; o canvas os reorganiza na tela. */
export function shuffleVideoGrid(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context || !video.videoWidth || !video.videoHeight) return

  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const tileWidth = canvas.width / columns
  const tileHeight = canvas.height / rows
  const x = cells.map((index) => (index % columns) * tileWidth)
  const y = cells.map((index) => Math.floor(index / columns) * tileHeight)
  let order = shuffle(cells)
  let nextChange = performance.now() + holdMs
  let transition: ReturnType<typeof createTransition> | undefined
  let frame = 0
  let lastDraw = -Infinity

  const drawTile = (source: number, destination: number, opacity: number) => {
    context.globalAlpha = opacity
    context.drawImage(
      video, x[source], y[source], tileWidth, tileHeight,
      x[destination], y[destination], tileWidth, tileHeight,
    )
  }

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw)
    if (video.paused || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || now - lastDraw < 1000 / 30) return
    lastDraw = now

    if (transition && now - transition.start >= transitionMs) {
      order = transition.next
      transition = undefined
      nextChange = now + holdMs
    }
    if (!transition && now >= nextChange) transition = createTransition(order, now)

    for (const cell of cells) {
      const progress = transition ? (now - transition.start - transition.delay[cell]) / fadeMs : 0
      if (transition && progress >= 1) {
        drawTile(transition.next[cell], cell, 1)
        continue
      }
      drawTile(order[cell], cell, 1)
      if (transition && progress > 0) {
        const opacity = progress * progress * (3 - 2 * progress)
        drawTile(transition.next[cell], cell, opacity)
      }
    }
  }

  draw(performance.now())
  return () => cancelAnimationFrame(frame)
}
