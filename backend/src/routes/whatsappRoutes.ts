import { Router } from 'express';
import {
  getWhatsAppStatus,
  disconnectWhatsApp,
  sendAutomatedWhatsAppMessageDetailed,
} from '../services/whatsappGateway';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.get('/status', (req, res) => {
  const status = getWhatsAppStatus();
  res.json({ success: true, ...status });
});

router.post('/disconnect', async (req, res) => {
  await disconnectWhatsApp();
  res.json({ success: true, message: 'WhatsApp Gateway disconnected. Scan new QR code.' });
});

router.post('/test', authMiddleware, async (req, res) => {
  const { mobile, text } = req.body || {};
  if (!mobile || !String(mobile).trim()) {
    return res.status(400).json({ success: false, message: 'Mobile number is required for test message.' });
  }

  const messageText =
    (typeof text === 'string' && text.trim()) ||
    `Intelligent Laundry™ WhatsApp test message (${new Date().toLocaleString('en-GB')}). Gateway is working!`;

  const result = await sendAutomatedWhatsAppMessageDetailed(String(mobile).trim(), messageText);
  if (result.ok) {
    return res.json({
      success: true,
      message: `Test message sent successfully to ${result.jid || mobile}.`,
      jid: result.jid,
      messageId: result.messageId,
    });
  }

  return res.status(400).json({
    success: false,
    message: result.error || 'Failed to send test WhatsApp message.',
    jid: result.jid,
  });
});

export default router;
