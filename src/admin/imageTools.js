// Shrinks a photo in the browser before upload: phone photos are often 5–10 MB,
// which would slow the website down and exceed the upload limit.

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be read as a photo.'));
    };
    img.src = url;
  });
}

function toBlob(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the photo.'));
    r.readAsDataURL(blob);
  });
}

export async function shrinkImage(file, { maxSide = 1600, maxBytes = 900 * 1024 } = {}) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Please choose a photo (JPG or PNG).');
  const img = await loadImage(file);
  const w0 = img.naturalWidth;
  const h0 = img.naturalHeight;
  if (!w0 || !h0) throw new Error('That file could not be read as a photo.');

  let side = maxSide;
  let quality = 0.85;
  let blob = null;
  for (let i = 0; i < 6; i += 1) {
    const scale = Math.min(1, side / Math.max(w0, h0));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w0 * scale));
    canvas.height = Math.max(1, Math.round(h0 * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; // PNGs with transparency would otherwise turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    blob = await toBlob(canvas, quality);
    if (blob && blob.size <= maxBytes) break;
    quality = Math.max(0.5, quality - 0.1);
    side = Math.round(side * 0.85);
  }
  if (!blob) throw new Error('Could not prepare that photo.');
  const dataUrl = await blobToDataUrl(blob);
  return { dataUrl, base64: dataUrl.split(',')[1], name: file.name };
}
