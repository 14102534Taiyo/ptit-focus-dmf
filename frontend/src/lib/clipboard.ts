/**
 * Copy text to the clipboard, following Modern Web Guidance "copy-button".
 * Uses the Async Clipboard API; only if that is missing or refused, falls back
 * to the legacy execCommand copy. Returns false when both fail, so the caller
 * can show a "copy failed" message instead of a blocking prompt.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), { value: text });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    // Selecting the temporary field can move focus; restore it even if copying fails
    previousFocus?.focus({ preventScroll: true });
  }
}
