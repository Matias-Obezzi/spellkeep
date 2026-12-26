/** Sends a picture through the phone's share sheet, or saves it where there is none. */
export async function sharePicture(file: File, text: string): Promise<string> {
  try {
    if (navigator.canShare?.({ files: [file] })) {
      // Apps that take a picture tend to drop the link, so it goes in the words.
      await navigator.share({ files: [file], text: `${text} ${location.origin + location.pathname}` })
      return ''
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
    return 'Imagen guardada en tus descargas.'
  } catch (e) {
    return (e as Error).name === 'AbortError' ? '' : 'No se pudo compartir.'
  }
}

/** Opens the phone's share sheet, or copies the text where there is none. Returns what to tell the player.
 * `dare` is a challenge to carry in the link, as its query. */
export async function share(text: string, dare?: string): Promise<string> {
  const url = location.origin + location.pathname + (dare ? `?${dare}` : '')
  try {
    if (navigator.share) {
      await navigator.share({ text, url })
      return ''
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    return dare ? 'Enlace copiado. Pégalo donde quieras.' : 'Resultado copiado.'
  } catch (e) {
    return (e as Error).name === 'AbortError' ? '' : 'No se pudo compartir.'
  }
}
