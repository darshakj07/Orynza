const express = require('express');
const router = express.Router();
const Contact = require('../../model/contact');
const nodemailer = require('nodemailer');
const { isLoggedIn } = require('../../middleware/auth');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Submit a Contact Inquiry / Support Ticket (Guest or Logged-in User)
router.post('/', async (req, res) => {
  try {
    const {
      name,
      email,
      subject,
      message,
      category = 'General',
      priority = 'Normal',
      orderNumber = ''
    } = req.body;

    const resolvedName = (name || req.session?.user?.name || '').trim();
    const resolvedEmail = (email || req.session?.user?.email || '').trim().toLowerCase();

    if (!resolvedName || !resolvedEmail || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, subject, and message are required.'
      });
    }
    if (!/^\S+@\S+\.\S+$/.test(resolvedEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    if (String(message).trim().length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least 8 characters describing your inquiry or issue.'
      });
    }

    const newTicket = await Contact.create({
      user: req.session?.user?._id || null,
      name: resolvedName,
      email: resolvedEmail,
      category,
      priority,
      orderNumber: String(orderNumber || '').trim(),
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: 'Open'
    });

    // Best-effort email notification to support desk (non-blocking)
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });

      transporter
        .sendMail({
          from: `"Orynza Client Care" <${process.env.EMAIL_USER}>`,
          to: process.env.ADMIN_EMAIL || process.env.EMAIL_USER,
          subject: `[${newTicket.ticketNumber}] ${newTicket.subject}`,
          html: `
            <div style="background:#FAF7F0;padding:24px;font-family:Georgia,serif;">
              <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D6B8;">
                <div style="background:#111111;padding:22px;text-align:center;border-bottom:2px solid #C6A15B;">
                  <p style="margin:0;color:#D4AF76;letter-spacing:4px;font-size:11px;text-transform:uppercase;">Orynza Client Care</p>
                  <h2 style="margin:6px 0 0;color:#FAF7F0;font-weight:400;font-size:20px;">New Support Ticket ${escapeHtml(newTicket.ticketNumber)}</h2>
                </div>
                <div style="padding:24px;font-family:sans-serif;font-size:13px;color:#24211D;line-height:1.6;">
                  <p><strong>Client:</strong> ${escapeHtml(resolvedName)} (${escapeHtml(resolvedEmail)})</p>
                  <p><strong>Category:</strong> ${escapeHtml(newTicket.category)} · <strong>Priority:</strong> ${escapeHtml(newTicket.priority)}</p>
                  ${newTicket.orderNumber ? `<p><strong>Order Reference:</strong> ${escapeHtml(newTicket.orderNumber)}</p>` : ''}
                  <p><strong>Subject:</strong> ${escapeHtml(newTicket.subject)}</p>
                  <div style="background:#FAF7F0;border-left:3px solid #C6A15B;padding:14px;margin-top:12px;">${escapeHtml(newTicket.message).replace(/\n/g, '<br/>')}</div>
                </div>
              </div>
            </div>
          `
        })
        .catch(mailErr => console.warn('Support ticket email notification skipped:', mailErr.message));
    }

    res.status(201).json({
      success: true,
      message: `Support ticket ${newTicket.ticketNumber} created! Our client care specialists will respond shortly.`,
      contact: newTicket,
      ticket: newTicket
    });
  } catch (err) {
    console.error('Contact/Ticket API error:', err);
    res.status(500).json({ success: false, message: 'Failed to submit support ticket.' });
  }
});

// Logged-in user's own submitted tickets & admin resolutions
router.get('/my-tickets', isLoggedIn, async (req, res) => {
  try {
    const tickets = await Contact.find({
      $or: [{ user: req.user._id }, { email: req.user.email.toLowerCase() }]
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, tickets });
  } catch (err) {
    console.error('Load my tickets error:', err);
    res.status(500).json({ success: false, message: 'Failed to load your support tickets.' });
  }
});

module.exports = router;
