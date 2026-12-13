export function isReadOnlyOnlineMode(): boolean {
  return process.env.NODE_ENV === "production";
}
