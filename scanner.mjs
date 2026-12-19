export async function scannerData() {
  return window.ocr ?? window.loadOcr();
}
