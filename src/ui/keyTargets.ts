/** Roles whose widgets use the arrow keys themselves (WAI-ARIA keyboard patterns). */
const ARROW_ROLES = ['slider', 'tablist', 'listbox', 'radiogroup', 'combobox'];
const ARROW_ROLE_SELECTOR = ARROW_ROLES.map(role => `[role="${role}"]`).join(', ');

/**
 * True when a key belongs to the focused control: any input (a range or a number box uses the arrows), a select, a text area,
 * editable text, or a widget with an arrow-key role (or inside one). The camera's movement keys leave these alone.
 */
export function ownsNavigationKeys(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return true;
  // jsdom does not implement isContentEditable, so the contentEditable property is read too.
  if (target.isContentEditable || target.contentEditable === 'true' || target.closest('[contenteditable="true"], [contenteditable=""]')) return true;
  return target.closest(ARROW_ROLE_SELECTOR) !== null;
}
