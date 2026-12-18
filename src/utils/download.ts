/**
 * Hands text to the browser as a download (an .ics file, for example). Browser-only, so it lives
 * here rather than in the services (product §4).
 */
export function downloadFile(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download after this tick.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
