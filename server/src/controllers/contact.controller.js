/**
 * Contact controller - stores landing page contact form submissions.
 */
'use strict';

const { ContactMessage } = require('../models');
const { created } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');

const createContact = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;
  const doc = await ContactMessage.create({ name, email, subject, message });
  created(res, {
    id: doc._id,
    message: `Thanks ${doc.name.split(' ')[0]}, we will get back to you soon.`,
  });
});

module.exports = { createContact };
