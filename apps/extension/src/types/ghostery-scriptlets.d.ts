declare module '@ghostery/scriptlets' {
  interface Scriptlet {
    aliases: string[];
    requiresTrust?: boolean;
    world?: 'MAIN' | 'ISOLATED';
    func: (...args: unknown[]) => void;
  }
  const scriptlets: Record<string, Scriptlet>;
  export default scriptlets;
}
