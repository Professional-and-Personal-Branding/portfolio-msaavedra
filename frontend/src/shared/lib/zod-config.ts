import { config } from 'zod/mini';

/**
 * Zod 4 prueba si el entorno permite `new Function` (para compilar sus parsers) y, con una CSP sin
 * `'unsafe-eval'`, esa prueba atrapada igual dispara un `securitypolicyviolation` en la consola
 * (change `enforce-strict-site-csp`). `jitless` salta la prueba y usa el camino interpretado: los
 * esquemas del sitio son chicos y el costo es despreciable. La configuración es global y la comparten
 * `zod` y `zod/mini`, así que alcanza con importar este módulo una vez, antes que cualquier esquema.
 */
config({ jitless: true });
