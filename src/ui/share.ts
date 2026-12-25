/** Opens the phone's share sheet, or copies the text where there is none. Returns what to tell the player. */
export async function share(text: string): Promise<string> {
  const url = location.origin + location.pathname
  try {
    if (navigator.share) {
      await navigator.share({ text, url })
      return ''
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'Resultado copiado.'
  } catch (e) {
    return (e as Error).name === 'AbortError' ? '' : 'No se pudo compartir.'
  }
}
