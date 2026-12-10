async function responseJSON(response) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Transfer failed.');
  return data;
}

async function grant(input) {
  return responseJSON(await fetch('/api/transfers', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    cache: 'no-store', signal: AbortSignal.timeout(90000) }));
}

export async function uploadArtwork(file, onProgress = () => {}) {
  const ticket = await grant({ purpose: 'upload', size: file.size });
  const form = new FormData();
  form.set('file', file); // This optimized WebP becomes the new retained original.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', ticket.url);
    xhr.withCredentials = false;
    xhr.timeout = 90000;
    xhr.setRequestHeader('Authorization', `Bearer ${ticket.token}`);
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.min(100, Math.round(event.loaded / event.total * 100))); };
    xhr.upload.onload = () => onProgress(100); // Bytes sent; backend validation/commit still pending.
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status < 200 || xhr.status >= 300) throw new Error(data.error || 'Transfer failed.');
        resolve(data);
      } catch (error) { reject(error); }
    };
    xhr.onerror = () => reject(new Error('Upload interrupted. Its outcome is unconfirmed; check the draft before retrying.'));
    xhr.ontimeout = xhr.onerror;
    xhr.onabort = xhr.onerror;
    onProgress(0);
    xhr.send(form);
  });
}

export async function downloadOriginal(src) {
  if (!/^\/api\/media\/[a-f0-9-]+\.webp$/.test(src)) throw new Error('Original unavailable.');
  const object = src.split('/').pop().replace(/\.webp$/, '.original');
  const ticket = await grant({ purpose: 'download', object });
  const response = await fetch(ticket.url, { headers: { Authorization: `Bearer ${ticket.token}` },
    credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error('Download failed. Request a new download.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  const filename = response.headers.get('content-disposition')?.match(/filename="([a-f0-9-]+(?:-original)?\.webp)"/)?.[1];
  link.href = url; link.download = filename || object; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
