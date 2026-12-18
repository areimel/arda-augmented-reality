/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

// YAML module declarations
declare module '*.yaml' {
  const content: any;
  export default content;
}

declare module '*.yml' {
  const content: any;
  export default content;
}

// Typed site config (named exports are emitted by @rollup/plugin-yaml at runtime)
declare module 'src/data/siteData.yaml' {
  const content: import('./types/projectData').SiteData;
  export default content;
  export const siteURL: import('./types/projectData').SiteData['siteURL'];
  export const titleSuffix: import('./types/projectData').SiteData['titleSuffix'];
  export const companyName: import('./types/projectData').SiteData['companyName'];
  export const companyLogo: import('./types/projectData').SiteData['companyLogo'];
  export const companyLogoGlyph: import('./types/projectData').SiteData['companyLogoGlyph'];
  export const projectName: import('./types/projectData').SiteData['projectName'];
  export const fallbackDescription: import('./types/projectData').SiteData['fallbackDescription'];
  export const siteMetadata: import('./types/projectData').SiteData['siteMetadata'];
}
