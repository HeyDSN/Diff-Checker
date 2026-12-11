/// <reference types="vite/client" />
declare global {
  namespace App {}
}
declare module "monaco-esm/*?worker&inline" {
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}
declare module "./monaco-entry.js";
export {};
