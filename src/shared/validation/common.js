const AppError = require('../errors/AppError');

const requiredString = (value, field) => {
  if (!value || !String(value).trim()) {
    throw new AppError(`El campo ${field} es obligatorio`, 400);
  }
  return String(value).trim();
};

const optionalString = (value) => value === undefined || value === null ? '' : String(value).trim();

module.exports = { requiredString, optionalString };