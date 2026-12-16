export type SendResult = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap';

/**
 * Offers `file` to the device's share sheet (on the iPad: Save to Files,
 * AirDrop, Mail, Messages) where the browser can share files, and downloads
 * it everywhere else.
 *
 * Safari lets a page open the share sheet only straight after a tap. When
 * preparing the file took long enough for that to lapse, the share is
 * refused with NotAllowedError; the caller then shows a button whose tap
 * opens the sheet.
 */
export async function sendFile(file: File): Promise<SendResult> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      if (e instanceof DOMException && e.name === 'NotAllowedError') return 'needs-tap';
      // Any other refusal: fall through to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoking at once can cancel the download before the browser reads it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
}
