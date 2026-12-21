const Visit = require('../model/visit');
const mongoose = require('mongoose');

module.exports = function (req, res, next) {
  if (
    mongoose.connection.readyState === 1 &&
    req.method === 'GET' &&
    !req.path.startsWith('/api') &&
    !req.path.startsWith('/uploads') &&
    !req.path.startsWith('/assets') &&
    !req.path.startsWith('/favicon')
  ) {
    Visit.create({
      ip: req.ip,
      path: req.originalUrl,
      user: req.session?.user?._id,
      userAgent: req.headers['user-agent'] || ''
    }).catch(() => {});
  }
  next();
};
