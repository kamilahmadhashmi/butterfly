// Only keys owned by Butterfly are removed. Cloud data and sign-in are separate.
export const butterflyDeviceKeys = [
  "butterfly-v1",
  "butterfly-worlds-v1",
  "butterfly-checkpoints-1",
  "butterfly-projection-v1",
] as const;

export function removeButterflyDeviceData(
  storage: Pick<Storage, "removeItem">,
) {
  for (const key of butterflyDeviceKeys) storage.removeItem(key);
}
