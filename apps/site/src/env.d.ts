declare namespace App {
  /** What the Worker passes to pages/on-demand/problem.astro. */
  interface Locals {
    view: import('./problem-pages/stored.ts').ProblemView;
    info: import('./lib/site-info.ts').SiteInfo;
  }
}
