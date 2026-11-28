/* virtual:library (vite.config.ts): the pictures of public/library */
declare module 'virtual:library' {
  const items: { url: string; group: string; file: string }[];
  export default items;
}
