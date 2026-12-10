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

export async function uploadArtwork(file) {
  const ticket = await grant({ purpose: 'upload', size: file.size });
  const form = new FormData();
  form.set('file', file); // Retain the owner's exact original bytes.
  return responseJSON(await fetch(ticket.url, { method: 'POST', body: form,
    headers: { Authorization: `Bearer ${ticket.token}` }, credentials: 'omit',
    cache: 'no-store', signal: AbortSignal.timeout(90000) }));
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
  link.href = url; link.download = object; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
