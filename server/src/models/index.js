/**
 * Barrel file so controllers can do:
 *   const { User, Journey } = require('../models');
 */
'use strict';

module.exports = {
  User: require('./User'),
  Journey: require('./Journey'),
  SwapRequest: require('./SwapRequest'),
  Match: require('./Match'),
  Message: require('./Message'),
  Rating: require('./Rating'),
  Group: require('./Group'),
  Report: require('./Report'),
  ContactMessage: require('./ContactMessage'),
  BotUsage: require('./BotUsage'),
};
