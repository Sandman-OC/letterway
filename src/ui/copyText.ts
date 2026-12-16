/**
 * Puts `text` on the clipboard and says whether the browser took it.
 *
 * navigator.clipboard exists only in a secure context (https, or localhost),
 * so on a plain http:// address on the home network it is missing. There the
 * text is copied the older way, by selecting it and running the copy command.
 * Safari copies only while handling the tap that asked for it, so that path
 * runs before this function first awaits anything: call it directly from the
 * click handler.
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // A refused write falls through to the copy command, which reports its
      // own refusal when the tap is no longer being handled.
    }
  }
  return copyBySelection(text);
}

function copyBySelection(text: string): boolean {
  const returnFocus = document.activeElement;
  const area = document.createElement('textarea');
  area.value = text;
  // Read-only keeps the iPad's keyboard closed and 16px text keeps Safari from
  // zooming in on the field. The page turns text selection off, and a field
  // that cannot be edited takes that on unless it turns selection back on.
  area.readOnly = true;
  area.style.cssText =
    'position:fixed;top:0;left:0;opacity:0;font-size:16px;-webkit-user-select:text;user-select:text';
  document.body.append(area);
  area.select();
  // Older iOS Safari ignores select(); the selection range selects the text there.
  area.setSelectionRange(0, text.length);
  let copied: boolean;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  if (returnFocus instanceof HTMLElement) returnFocus.focus();
  return copied;
}
