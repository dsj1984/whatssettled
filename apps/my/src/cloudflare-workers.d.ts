// The one class that we use from there. The full types would come with those of another
// JavaScript environment, which do not get along with Node's.
declare module 'cloudflare:workers' {
  export class DurableObject {
    constructor(state: unknown, env: unknown);
  }
}
