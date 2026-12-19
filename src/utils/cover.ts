export function readCover(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a capa.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export async function prepareCover(source: string): Promise<string> {
  const img = document.createElement('img');
  img.src = source;
  await img.decode();
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error('Imagem inválida.');
  const scale = Math.min(1, 1600 / w, 2400 / h);
  if (scale === 1 && source.length <= 1000000 && /^data:image\/(png|jpeg|webp);base64,/i.test(source)) return source;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar a capa.');
  for (const factor of [1, 0.85, 0.7, 0.55]) {
    canvas.width = Math.max(1, Math.round(w * scale * factor));
    canvas.height = Math.max(1, Math.round(h * scale * factor));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.95, 0.9]) {
      const result = canvas.toDataURL('image/webp', quality);
      if (result.startsWith('data:image/') && result.length <= 1500000) return result;
    }
  }
  throw new Error('A capa ficou muito pesada. Tente uma imagem JPG ou WebP.');
}
