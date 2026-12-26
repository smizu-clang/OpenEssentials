export interface Point {
  x: number;
  y: number;
  z: number;
}

export function measure(first: Point, second: Point) {
  const x = second.x - first.x;
  const y = second.y - first.y;
  const z = second.z - first.z;
  return { x, y, z, distance: Math.hypot(x, y, z) };
}

export class Measurements {
  private readonly points = new Map<
    string,
    { dimension: string; point: Point }
  >();

  select(player: string, dimension: string, point: Point) {
    const first = this.points.get(player);
    if (!first || first.dimension !== dimension) {
      this.points.set(player, {
        dimension,
        point: { x: point.x, y: point.y, z: point.z },
      });
      return undefined;
    }
    this.points.delete(player);
    return measure(first.point, point);
  }

  clear(player: string): void {
    this.points.delete(player);
  }

  clearAll(): void {
    this.points.clear();
  }
}
