import { registerHooks } from 'node:module';

/**
 * App source imports without a file extension (`../content/legal/entity`), the way Metro and
 * TypeScript expect. Node's ESM resolver insists on one, so a module that imports another one
 * could not be tested at all until this hook: it retries a failed relative specifier with
 * `.ts` appended, and changes nothing else.
 *
 * Loaded by the `test` script via --import. Keep it out of the app bundle - Metro never sees
 * this file, and nothing in app code may depend on it.
 */
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
        return next(`${specifier}.ts`, context);
      }
      throw error;
    }
  },
});
