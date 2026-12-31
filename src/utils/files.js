import { inApp, sendToApp } from './app'

// Files are kept inside Firestore (free plan), where one document must stay under 1 MB.
export const MAX_PDF_KB = 700

const readDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(new Error('Could not read the file.'))
  reader.readAsDataURL(blob)
})

// Shrinks any photo to a small JPEG.
export async function compressImage(file, maxSide, quality = 0.8) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG or PNG).')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => { throw new Error('This image format is not supported. Use JPG or PNG.') })
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) })
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function readPdf(file) {
  if ((await file.slice(0, 5).text()) !== '%PDF-') throw new Error('Choose a PDF file.')
  if (file.size > MAX_PDF_KB * 1024) throw new Error(`The PDF is ${Math.round(file.size / 1024)} KB. The limit is ${MAX_PDF_KB} KB, so compress it first.`)
  return readDataUrl(file.slice(0, file.size, 'application/pdf'))
}

export function downloadDataUrl(dataUrl, filename) {
  if (inApp()) return sendToApp(filename, dataUrl)
  Object.assign(document.createElement('a'), { href: dataUrl, download: filename }).click()
}
