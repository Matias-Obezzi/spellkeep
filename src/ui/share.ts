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
