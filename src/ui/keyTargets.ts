/** Inputs that take typed text. Range, checkbox, radio, button, colour and file inputs do not, so hotkeys keep working after they were used. */
const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'color', 'file']);

/** True when the focused element takes typed text. jsdom does not implement isContentEditable, so the contentEditable property is read too. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type);
  return ['SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable || target.contentEditable === 'true';
}

/**
 * True while a modal window (Filters, a 3D shape) is open. Its own key handler only sees keys while the focus is inside, and
 * the focus falls back to the page when the focused button is disabled or removed. So the page's key handlers ask here.
 */
export function isDialogOpen(): boolean {
  return document.querySelector('dialog[open]') !== null;
}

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
