import { SUPPORT_IMAGE_MAX_SIDE } from '@/types/support'

/**
 * Shrinks a photo or screenshot before upload: at most SUPPORT_IMAGE_MAX_SIDE
 * px on the long side, WebP (JPEG where the browser can't write WebP).
 * A 4 MB phone screenshot usually becomes 150–400 KB.
 */
export async function shrinkImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, SUPPORT_IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.85))
  let out = await blob('image/webp')
  // Safari ignores WebP and returns PNG
  if (!out || out.type !== 'image/webp') out = await blob('image/jpeg')
  if (!out) throw new Error('Could not encode the image')
  return new File([out], out.type === 'image/webp' ? 'image.webp' : 'image.jpg', { type: out.type })
}
