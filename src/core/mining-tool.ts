export function paxelTier(type: string): "iron" | "diamond" | undefined {
  if (type === "openessentials:iron_paxel") return "iron";
  if (type === "openessentials:diamond_paxel") return "diamond";
  return undefined;
}
