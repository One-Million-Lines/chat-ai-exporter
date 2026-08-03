/** Reads a Blob to text across environments (jsdom's Blob lacks .text()). */
export function readBlob(blob: Blob): Promise<string> {
  const anyBlob = blob as unknown as { text?: () => Promise<string> };
  if (typeof anyBlob.text === 'function') return anyBlob.text();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsText(blob);
  });
}
