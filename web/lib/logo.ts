export interface Logo {
  img: HTMLImageElement
  // the part of the picture that is not empty margin
  sx: number
  sy: number
  sw: number
  sh: number
}

// Loads the logo and crops away its white margins, so any version of the file fits the banner.
export function loadLogo(url: string): Promise<Logo | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const full: Logo = { img, sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight }
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const g = canvas.getContext('2d', { willReadFrequently: true })
        if (!g) return resolve(full)
        g.drawImage(img, 0, 0)
        const { data, width, height } = g.getImageData(0, 0, canvas.width, canvas.height)
        let minX = width
        let minY = height
        let maxX = -1
        let maxY = -1
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4
            const visible = data[i + 3] > 40
            const notWhite = data[i] < 235 || data[i + 1] < 235 || data[i + 2] < 235
            if (visible && notWhite) {
              if (x < minX) minX = x
              if (x > maxX) maxX = x
              if (y < minY) minY = y
              if (y > maxY) maxY = y
            }
          }
        }
        if (maxX < 0) return resolve(full)
        resolve({ img, sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 })
      } catch {
        resolve(full)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}