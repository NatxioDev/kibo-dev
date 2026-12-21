/** Lado mayor de la foto que se manda a leer: alcanza para un ticket y la achica mucho. */
const MAX_SIDE = 1600;
const QUALITY = 0.82;

/**
 * Achica la foto y la vuelve a codificar como JPEG en el navegador. Al pasar
 * por un canvas se pierden los metadatos (ubicación incluida).
 */
export async function prepareTicketPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(bitmap, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", QUALITY);
  } finally {
    bitmap.close();
  }
}
