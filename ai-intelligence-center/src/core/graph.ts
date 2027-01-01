export interface GraphNode { id: string; name: string; kind: 'bedrijf' | 'model' | 'onderwerp'; href: string; count: number }
export interface GraphEdge { a: string; b: string; count: number; events: { id: string; title: string }[] }
export const GRAPH_W = 900, GRAPH_H = 640
const W = GRAPH_W, H = GRAPH_H

/** Vaste berekening zonder willekeur, zodat de graaf bij dezelfde gegevens altijd gelijk is. */
export function layout(nodes: GraphNode[], edges: GraphEdge[]): (GraphNode & { x: number; y: number })[] {
  const p = nodes.map((_, i) => ({ x: W / 2 + Math.cos(i * 2.4) * (40 + i * 7), y: H / 2 + Math.sin(i * 2.4) * (30 + i * 5) })), at = new Map(nodes.map((n, i) => [n.id, i]))
  for (let step = 0; step < 320; step++) {
    const f = p.map((a) => ({ x: (W / 2 - a.x) * 0.012, y: (H / 2 - a.y) * 0.02 })), heat = 1 - step / 320
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { const dx = p[i]!.x - p[j]!.x, dy = (p[i]!.y - p[j]!.y) * 1.5, d = Math.max(60, dx * dx + dy * dy), k = 11000 / d, l = Math.sqrt(d); f[i]!.x += dx / l * k; f[i]!.y += dy / l * k; f[j]!.x -= dx / l * k; f[j]!.y -= dy / l * k }
    for (const e of edges) { const i = at.get(e.a)!, j = at.get(e.b)!, dx = p[j]!.x - p[i]!.x, dy = p[j]!.y - p[i]!.y, k = 0.004 * Math.min(4, 1 + Math.log(e.count)); f[i]!.x += dx * k; f[i]!.y += dy * k; f[j]!.x -= dx * k; f[j]!.y -= dy * k }
    p.forEach((a, i) => { a.x = Math.min(W - 70, Math.max(70, a.x + Math.max(-20, Math.min(20, f[i]!.x)) * heat)); a.y = Math.min(H - 34, Math.max(24, a.y + Math.max(-20, Math.min(20, f[i]!.y)) * heat)) })
  }
  // Uitrekken tot het vlak gevuld is, zodat namen zo min mogelijk over elkaar vallen.
  const xs = p.map((a) => a.x), ys = p.map((a) => a.y), x0 = Math.min(...xs), y0 = Math.min(...ys), sx = (W - 150) / Math.max(1, Math.max(...xs) - x0), sy = (H - 80) / Math.max(1, Math.max(...ys) - y0)
  const at2 = p.map((a) => ({ x: 75 + (a.x - x0) * sx, y: 30 + (a.y - y0) * sy }))
  // Namen staan onder de punten: schuif uit elkaar tot elk blokje van naam en punt vrij ligt.
  for (let n = 0; n < 250; n++) for (let i = 0; i < at2.length; i++) for (let j = i + 1; j < at2.length; j++) {
    const a = at2[i]!, b = at2[j]!, dx = b.x - a.x, dy = b.y - a.y, ox = 128 - Math.abs(dx), oy = 44 - Math.abs(dy)
    if (ox <= 0 || oy <= 0) continue
    if (ox / 128 < oy / 44) { const s = (ox / 2) * (dx < 0 ? -1 : 1) * 0.6; a.x -= s; b.x += s } else { const s = (oy / 2) * (dy < 0 ? -1 : 1) * 0.6; a.y -= s; b.y += s }
    for (const c of [a, b]) { c.x = Math.min(W - 70, Math.max(70, c.x)); c.y = Math.min(H - 34, Math.max(24, c.y)) }
  }
  return nodes.map((n, i) => ({ ...n, x: Math.round(at2[i]!.x), y: Math.round(at2[i]!.y) }))
}
