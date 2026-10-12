/**
 * validate(rules) - request validation middleware built on express-validator.
 *
 * Usage:
 *   router.post('/', validate(createJourneyRules), controller.create);
 *
 * On failure it throws a 422 with a field-level error list, which the central
 * error handler renders as:
 *   { success:false, message:'Validation failed', errors:[{field,message}] }
 */
'use strict';

const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

const validate = (rules = []) => [
  ...rules,
  (req, _res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();

    const errors = result.array().map((e) => ({
      field: e.path || e.param,
      message: e.msg,
    }));
    return next(ApiError.unprocessable('Validation failed', errors));
  },
];

module.exports = validate;
