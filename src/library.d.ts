/* virtual:library (vite.config.ts): the pictures of public/library, their topics from public/library/tags.json */
declare module 'virtual:library' {
  /** the topics (MoMo services), in filter order */
  export const topics: string[];
  const items: { url: string; group: string; file: string; tags: string[] }[];
  export default items;
}
