// Place names are drawn in a layer of their own, above roads and people, or those walking past would hide them.
// A portal keeps the tap working: touching a name still counts as touching the place it belongs to.
import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const NameLayer = createContext<SVGGElement | null>(null);

/** x and y are in the whole land's units, whatever group this is used in. */
export function Name({ x, y, className = '', children }: { x: number; y: number; className?: string; children: ReactNode }) {
  const layer = useContext(NameLayer);
  return layer && createPortal(<text x={x} y={y} textAnchor="middle" className={`lbl ${className}`}>{children}</text>, layer);
}
