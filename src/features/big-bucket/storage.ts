export type Fluid = "minecraft:water" | "minecraft:lava";
export const BUCKET_CAPACITY = 16;
export interface Bucket {
  fluid: Fluid | null;
  amount: number;
}

export function readBucket(value: unknown): Bucket | undefined {
  if (!value || typeof value !== "object") return undefined;
  const data = value as Partial<Bucket>;
  if (data.amount === undefined && data.fluid === undefined)
    return { fluid: null, amount: 0 };
  if (
    !Number.isInteger(data.amount) ||
    data.amount === undefined ||
    data.amount < 0 ||
    data.amount > BUCKET_CAPACITY
  )
    return undefined;
  if (data.amount === 0 && data.fluid === null)
    return { fluid: null, amount: 0 };
  if (
    data.amount > 0 &&
    (data.fluid === "minecraft:water" || data.fluid === "minecraft:lava")
  )
    return { fluid: data.fluid, amount: data.amount };
  return undefined;
}

export function fillBucket(bucket: Bucket, fluid: Fluid): Bucket | undefined {
  if (
    bucket.amount >= BUCKET_CAPACITY ||
    (bucket.fluid !== null && bucket.fluid !== fluid)
  )
    return undefined;
  return { fluid, amount: bucket.amount + 1 };
}

export function emptyBucket(bucket: Bucket): Bucket | undefined {
  if (!bucket.fluid || bucket.amount < 1) return undefined;
  return bucket.amount === 1
    ? { fluid: null, amount: 0 }
    : { fluid: bucket.fluid, amount: bucket.amount - 1 };
}
