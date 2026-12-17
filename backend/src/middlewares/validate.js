import { HttpError } from '../utils/httpError.js';

/**
 * Valide req.body / req.query / req.params avec un schéma Zod.
 */
export function validate({ body, query, params }) {
  return (req, _res, next) => {
    try {
      if (body) req.body = body.parse(req.body);
      if (query) req.query = query.parse(req.query);
      if (params) req.params = params.parse(req.params);
      next();
    } catch (err) {
      const details = err.errors?.map((e) => ({ path: e.path.join('.'), message: e.message }));
      next(new HttpError(400, 'Données invalides', details));
    }
  };
}
