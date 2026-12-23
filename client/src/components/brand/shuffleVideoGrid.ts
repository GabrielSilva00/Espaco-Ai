const columns = 3
const rows = 3
const sourceRows = 2
const cells = Array.from({ length: columns * rows }, (_, index) => index)
const clips = cells.slice(0, columns * sourceRows)
const holdMs = 4200
const fadeMs = 1800
const staggerMs = 350
const transitionMs = fadeMs + (rows - 1) * staggerMs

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

function randomOrder(): number[] {
  const repeats = shuffle(clips).slice(0, cells.length - clips.length)
  const pool = [...clips, ...repeats]
  let order = shuffle(pool)
  // Evita colocar o mesmo evento lado a lado ou em cima do outro.
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const hasNeighbors = order.some((clip, index) =>
      (index % columns > 0 && clip === order[index - 1]) ||
      (index >= columns && clip === order[index - columns]),
    )
    if (!hasNeighbors) break
    order = shuffle(pool)
  }
  return order
}

function createTransition(start: number) {
  const queue = shuffle(cells)
  const delay = cells.map(() => 0)
  queue.forEach((cell, index) => {
    delay[cell] = Math.floor(index / columns) * staggerMs
  })
  return { start, next: randomOrder(), delay }
}

/** Cada quadro do MP4 contém os seis clipes em posições fixas; o canvas os reorganiza na tela. */
export function shuffleVideoGrid(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context || !video.videoWidth || !video.videoHeight) return

  const sourceWidth = video.videoWidth / columns
  const sourceHeight = video.videoHeight / sourceRows
  let tileWidth = sourceWidth
  let tileHeight = sourceHeight
  let cropWidth = sourceWidth
  let cropHeight = sourceHeight

  const resize = () => {
    const { clientWidth, clientHeight } = canvas
    if (!clientWidth || !clientHeight) return
    const scale = Math.min(1, video.videoWidth / clientWidth, sourceHeight * rows / clientHeight)
    tileWidth = Math.max(1, Math.round(clientWidth * scale / columns))
    tileHeight = Math.max(1, Math.round(clientHeight * scale / rows))
    const cover = Math.max(tileWidth / sourceWidth, tileHeight / sourceHeight)
    cropWidth = tileWidth / cover
    cropHeight = tileHeight / cover
    if (canvas.width !== tileWidth * columns || canvas.height !== tileHeight * rows) {
      canvas.width = tileWidth * columns
      canvas.height = tileHeight * rows
    }
  }
  const size = new ResizeObserver(resize)
  resize()
  size.observe(canvas)

  let order = randomOrder()
  let nextChange = performance.now() + holdMs
  let transition: ReturnType<typeof createTransition> | undefined
  let frame = 0
  let lastDraw = -Infinity

  const drawTile = (source: number, destination: number, opacity: number) => {
    context.globalAlpha = opacity
    context.drawImage(
      video,
      (source % columns) * sourceWidth + (sourceWidth - cropWidth) / 2,
      Math.floor(source / columns) * sourceHeight + (sourceHeight - cropHeight) / 2,
      cropWidth,
      cropHeight,
      (destination % columns) * tileWidth,
      Math.floor(destination / columns) * tileHeight,
      tileWidth,
      tileHeight,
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
    if (!transition && now >= nextChange) transition = createTransition(now)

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
  return () => {
    cancelAnimationFrame(frame)
    size.disconnect()
  }
}
