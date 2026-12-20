// An iPad reports itself as a Mac.
const onApple = () => /^(Mac|iPad|iPhone)/.test(navigator.platform)

/** The search shortcut on this device: as people read it, and as `aria-keyshortcuts` needs it. */
export const searchShortcut = () =>
  onApple() ? { hint: '⌘K', ariaKeys: 'Meta+K' } : { hint: 'Ctrl K', ariaKeys: 'Control+K' }

/** True for Command + K on a Mac or iPad, or Ctrl + K elsewhere, with no other key held. */
export function isSearchShortcut(e: KeyboardEvent): boolean {
  const [wanted, other] = onApple() ? [e.metaKey, e.ctrlKey] : [e.ctrlKey, e.metaKey]
  // Caps Lock makes the key "K".
  return wanted && !other && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k'
}
