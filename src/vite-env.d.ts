/// <reference types="vite/client" />
import 'react';

declare module 'react' {
  // React 18 passes `inert` through to the page but does not know its type yet
  interface HTMLAttributes<T> { inert?: '' | undefined }
}
