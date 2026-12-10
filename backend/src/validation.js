import { z } from 'zod';

// Preserve the API's Zod 3 / HTML maxlength contract: UTF-16 code units.
// Zod 4.6's built-in string bounds count Unicode code points instead.
export function stringField({ trim = false, min, max } = {}) {
  let schema = z.string();
  if (trim) schema = schema.trim();
  if (min !== undefined) schema = schema.refine(value => value.length >= min, {
    error: `String must contain at least ${min} character(s)`,
  });
  if (max !== undefined) schema = schema.refine(value => value.length <= max, {
    error: `String must contain at most ${max} character(s)`,
  });
  return schema;
}

// Keep integer type validation separate from the existing revision comparison.
// Even an out-of-range integer must reach the unchanged 409 conflict check;
// it cannot match a current revision or authorize a write by itself.
export const integerField = () => z.number().refine(Number.isInteger, {
  error: 'Expected integer, received float',
});
