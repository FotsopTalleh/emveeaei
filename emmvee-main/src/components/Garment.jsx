import { BY_ID } from '../data/products';
import GARMENTS from '../data/garments.json';

// Garments are product mockups (public/images/fp/garments): blank garments with the Footprints artwork printed on.
// garments.json places each one on a 400 x 900 figure grid so pieces stack into one outfit:
// x / y = top-left, w = width (all in grid units), ar = height / width.

const key = (id, c) => `${id}--${c}`;

export const garmentFor = (id, c) => {
  const p = BY_ID[id];
  if (!p) return null;
  return GARMENTS[key(id, c)] || GARMENTS[key(id, p.colors[0])] || null;
};

/** Product image: the garment mockup on a transparent background. */
export function Thumb({ id, c, className = '' }) {
  const g = garmentFor(id, c);
  if (!g) return null;
  const p = BY_ID[id];
  return <img className={`thumb ${className}`} src={g.src} alt="" loading="lazy" draggable="false" data-kind={g.kind} title={p?.name} />;
}

/** "Ghost mannequin" outfit: bottom, then top, then jacket, then cap, each placed on the shared grid. */
export function Mannequin({ outfit }) {
  const o = outfit || {};
  // Tuck the bottoms up under the hem of the top (garments come from different photos, so hems vary).
  const hemOf = entry => {
    const g = entry && garmentFor(entry.id, entry.c);
    return g && g.kind === 'top' ? g.y + g.w * (g.hem ?? g.ar) : 0;
  };
  const hem = Math.max(hemOf(o.top), hemOf(o.outer));
  const placed = [
    [o.bottom, 1],
    [o.top, 2],
    [o.outer, 3],
    [o.cap, 4]
  ]
    .map(([entry, z]) => {
      const g = entry && garmentFor(entry.id, entry.c);
      if (!g) return null;
      const y = (g.kind === 'bottom' || g.kind === 'short') && hem > 340 ? Math.min(g.y, hem - 22) : g.y;
      return { entry, z, g, y, bottom: y + g.w * (g.hem ?? g.ar) };
    })
    .filter(Boolean);
  // Scale the whole outfit so it stands on the floor line (short outfits would otherwise float).
  const top = Math.min(...placed.map(p => p.y), 120);
  const low = Math.max(...placed.map(p => p.bottom), 300);
  const k = Math.min(1.55, Math.max(1, (868 - top) / (low - top)));
  const shift = 868 - (top + (low - top) * k);
  const layer = ({ entry, z, g, y }) => (
    <img
      key={`${entry.id}${entry.c}`}
      className={`fig-piece fig-${g.kind}`}
      src={g.src}
      alt=""
      draggable="false"
      style={{
        left: `${((200 + (g.x - 200) * k) / 400) * 100}%`,
        top: `${((top + (y - top) * k + shift) / 900) * 100}%`,
        width: `${((g.w * k) / 400) * 100}%`,
        zIndex: z
      }}
    />
  );
  return (
    <div className="fig" aria-hidden="true">
      <span className="fig-floor" />
      {placed.map(layer)}
    </div>
  );
}
