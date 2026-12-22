/**
 * Window events Search or add (`components/CommandPalette.tsx`) fires to open
 * the two older tools the shell owns (`shell/AppShell.tsx` listens). An event
 * rather than a prop because the panel mounts in `App`, outside the shell.
 */
/** Opens Quick add. `CustomEvent.detail`, when a string, pre-fills its field. */
export const OPEN_QUICK_ADD = 'bujo:quick-add'
/** Opens Ask Relay. */
export const OPEN_RELAY = 'bujo:talk'
