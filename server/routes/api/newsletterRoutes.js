const express = require('express');
const router = express.Router();
const Newsletter = require('../../model/newsletter');

router.post('/', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    const existing = await Newsletter.findOne({ email });
    if (existing) {
      return res.json({ success: true, message: 'You are already subscribed to the Orynza Private Circle.' });
    }
    await Newsletter.create({ email });
    res.status(201).json({ success: true, message: 'Welcome to the Orynza Private Circle.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to subscribe.' });
  }
});

module.exports = router;
