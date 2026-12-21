import {
  PHOTO_HEIC_HINT,
  PHOTO_MAX_EDGE,
  PHOTO_MAX_INPUT_BYTES,
  PHOTO_MAX_OUTPUT_BYTES,
  PHOTO_MIME,
} from '@/features/spots/constants'

export type EncodedPhoto = {
  blob: Blob
  width: number
  height: number
}

const HEIC_MIME = ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'] as const

export function isHeicPhoto(file: { type: string; name?: string }): boolean {
  const mime = file.type.trim().toLowerCase()
  if (HEIC_MIME.some((item) => item === mime)) return true
  const name = file.name?.trim().toLowerCase() ?? ''
  return name.endsWith('.heic') || name.endsWith('.heif')
}

export function photoInputIssue(file: { type: string; size: number; name?: string }): string | null {
  const heic = isHeicPhoto(file)
  const mime = file.type.trim().toLowerCase()
  if (!heic && mime && !PHOTO_MIME.some((item) => item === mime)) {
    return 'Yalnızca JPEG, PNG, WebP veya HEIC.'
  }
  if (file.size <= 0 || file.size > PHOTO_MAX_INPUT_BYTES) return 'Dosya boyutu sınırı aşıldı.'
  return null
}

export function encodedPhotoIssue(input: { type: string; size: number; width: number; height: number }): string | null {
  if (input.type !== 'image/jpeg') return 'Görsel yeniden kodlanamadı.'
  if (input.size <= 0 || input.size > PHOTO_MAX_OUTPUT_BYTES) return 'Sıkıştırılmış görsel çok büyük.'
  if (
    input.width < 1 ||
    input.height < 1 ||
    input.width > PHOTO_MAX_EDGE ||
    input.height > PHOTO_MAX_EDGE
  ) {
    return 'Çözünürlük sınırı aşıldı.'
  }
  return null
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/** Yeni JPEG üretir; EXIF ve GPS metaverisi taşınmaz. */
export async function recodePhoto(file: File): Promise<EncodedPhoto> {
  const issue = photoInputIssue(file)
  if (issue) throw new Error(issue)
  if (typeof document === 'undefined') throw new Error('Görsel işlenemedi.')

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    if (isHeicPhoto(file) || !file.type) throw new Error(PHOTO_HEIC_HINT)
    throw new Error('Görsel işlenemedi.')
  }
  try {
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Görsel işlenemedi.')
    context.drawImage(bitmap, 0, 0, width, height)

    let quality = 0.72
    let blob: Blob | null = null
    for (let attempt = 0; attempt < 3; attempt += 1) {
      blob = await canvasBlob(canvas, quality)
      if (blob && blob.size <= PHOTO_MAX_OUTPUT_BYTES) break
      quality -= 0.18
    }
    if (!blob) throw new Error('Görsel işlenemedi.')
    const encodedIssue = encodedPhotoIssue({ type: blob.type || 'image/jpeg', size: blob.size, width, height })
    if (encodedIssue) throw new Error(encodedIssue)
    return { blob, width, height }
  } finally {
    bitmap.close()
  }
}
