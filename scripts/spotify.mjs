// Genera img/spotify.svg con la última canción escuchada y los artistas del mes.
// Sin credenciales dibuja una tarjeta fija, así el README nunca muestra una imagen rota.
import { writeFile } from 'node:fs/promises';

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cut = (s, n) => ([...s].length > n ? [...s].slice(0, n - 1).join('').trimEnd() + '…' : s);

async function request(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`Spotify respondió ${res.status} en ${new URL(url).pathname}`);
  return res;
}

async function getData() {
  const token = await request('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
  }).then((r) => r.json());
  const api = (path) =>
    request(`https://api.spotify.com/v1/me/${path}`, {
      headers: { Authorization: `Bearer ${token.access_token}` },
    }).then((r) => r.json());

  const [recent, top] = await Promise.all([
    api('player/recently-played?limit=1'),
    api('top/artists?time_range=short_term&limit=3'),
  ]);
  const track = recent.items[0]?.track;
  if (!track) return null;

  const image = track.album.images.find((i) => i.width <= 300) ?? track.album.images[0];
  let cover = null;
  if (image) {
    const bytes = await request(image.url).then((r) => r.arrayBuffer());
    cover = `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`;
  }
  return {
    cover,
    label: 'LO ÚLTIMO QUE HE ESCUCHADO',
    title: track.name,
    subtitle: track.artists.map((a) => a.name).join(', '),
    footer: top.items.length ? `Este mes: ${top.items.map((a) => a.name).join(' · ')}` : '',
  };
}

const fallback = {
  cover: null,
  label: 'MÚSICA PARA PROGRAMAR',
  title: 'Mi perfil de Spotify',
  subtitle: 'Lo que suena mientras escribo código',
  footer: 'Pulsa para escucharlo →',
};

function render({ cover, label, title, subtitle, footer }) {
  const bars = Array.from({ length: 5 }, (_, i) =>
    `<rect class="b" style="animation-delay:-${(i * 0.37).toFixed(2)}s" x="${i * 9}" y="0" width="5" height="26" rx="2.5"/>`).join('');
  const art = cover
    ? `<image href="${cover}" x="20" y="20" width="120" height="120" clip-path="url(#c)"/>`
    : `<rect x="20" y="20" width="120" height="120" rx="10" fill="#1ed760"/><g fill="none" stroke="#0a0a0b" stroke-linecap="round"><path stroke-width="10" d="M48 64q34-10 65 6"/><path stroke-width="8.5" d="M51 83q29-8 55 6"/><path stroke-width="7" d="M54 101q24-6 45 5"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="160" viewBox="0 0 520 160" role="img" aria-label="${esc(`${title}, ${subtitle}`)}"><defs><clipPath id="c"><rect x="20" y="20" width="120" height="120" rx="10"/></clipPath></defs><style>text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}.b{fill:#1ed760;transform-box:fill-box;transform-origin:bottom;animation:e 1.1s ease-in-out infinite alternate}@keyframes e{0%{transform:scaleY(.25)}50%{transform:scaleY(1)}100%{transform:scaleY(.45)}}@media(prefers-reduced-motion:reduce){.b{animation:none}}</style><rect x=".5" y=".5" width="519" height="159" rx="14" fill="#0a0a0b" stroke="#303036"/>${art}<text x="162" y="42" font-size="11" letter-spacing="1.4" fill="#1ed760">${esc(label)}</text><text x="162" y="74" font-size="21" font-weight="600" fill="#f4efe6">${esc(cut(title, 28))}</text><text x="162" y="98" font-size="15" fill="#a5a5ab">${esc(cut(subtitle, 40))}</text><text x="162" y="134" font-size="12.5" fill="#8b8b90">${esc(cut(footer, 48))}</text><g transform="translate(458 20)">${bars}</g></svg>\n`;
}

const configured = id && secret && refresh;
const data = configured ? await getData() : null;
await writeFile(new URL('../img/spotify.svg', import.meta.url), render(data ?? fallback));
console.log(data ? `Tarjeta actualizada: ${data.title}` : 'Tarjeta fija generada');
