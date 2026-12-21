const AuditLog = require('../model/auditLog');
const Notification = require('../model/notification');

async function recordAudit({ req, actor, action, module, targetType = '', targetId = '', details = '' }) {
  try {
    const user = actor || req?.session?.user;
    if (!user || !user._id) return;
    await AuditLog.create({
      actor: user._id,
      actorName: user.name || '',
      actorRole: user.role || 'unknown',
      action,
      module,
      targetType,
      targetId: String(targetId || ''),
      details: String(details || ''),
      ip: req?.ip || ''
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}

async function createNotification({ userId, title, message, type = 'system', link = '' }) {
  try {
    if (!userId) return;
    await Notification.create({ user: userId, title, message, type, link });
  } catch (err) {
    console.error('Notification write failed:', err.message);
  }
}

module.exports = { recordAudit, createNotification };
