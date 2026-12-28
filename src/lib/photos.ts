// Keep third-party uploads out of the server optimizer. Local and seeded crops use responsive images.
export function isExternalPhoto(src: string | undefined) {
  return !!src && !src.startsWith("/crops/") && !src.startsWith("https://krishihaatbangladesh.vercel.app/crops/");
}
