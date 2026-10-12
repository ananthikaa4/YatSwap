/**
 * ContactMessage - submissions from the public contact form on the landing
 * page. This is the one write endpoint that does not require auth, so the
 * route is rate limited.
 */
'use strict';

const mongoose = require('mongoose');

const contactMessageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^[\w.+-]+@[\w-]+\.[\w.]{2,}$/, 'Please provide a valid email'],
    },
    subject: { type: String, trim: true, maxlength: 120, default: 'General enquiry' },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      minlength: [10, 'Message must be at least 10 characters'],
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },
    handled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ContactMessage', contactMessageSchema);
