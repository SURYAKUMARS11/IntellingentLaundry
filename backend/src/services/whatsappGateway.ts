import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { useMongoAuthState } from './mongoAuthState';

let waSocket: any = null;
let currentQRCode: string | null = null;
let isConnected = false;
let isInitializing = false;
let connectedPhone: string | null = null;
let mongoClearState: (() => Promise<void>) | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let initPromise: Promise<void> | null = null;
let socketGeneration = 0;

const clearReconnectTimer = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
};

const cleanupExistingSocket = () => {
  if (!waSocket) return;
  try {
    waSocket.ev?.removeAllListeners('connection.update');
    waSocket.ev?.removeAllListeners('creds.update');
    waSocket.end?.(undefined);
  } catch (err) {}
  waSocket = null;
};

const scheduleReconnect = (delayMs = 5000) => {
  clearReconnectTimer();
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    initWhatsAppGateway();
  }, delayMs);
};

export const initWhatsAppGateway = async (): Promise<void> => {
  if (initPromise) return initPromise;

  clearReconnectTimer();
  isInitializing = true;

  initPromise = (async () => {
    const generation = ++socketGeneration;
    try {
      cleanupExistingSocket();

      const { state, saveCreds, clearState } = await useMongoAuthState();
      mongoClearState = clearState;

      let socketConfig: any = {
        auth: state,
        printQRInTerminal: false,
        browser: ['Intelligent Laundry', 'Chrome', '1.0.0'],
        connectTimeoutMs: 30000,
        keepAliveIntervalMs: 25000,
      };

      try {
        const { version } = await fetchLatestBaileysVersion();
        socketConfig.version = version;
      } catch (verErr: any) {
        console.warn('[WhatsApp Gateway] Could not fetch latest WA version, using built-in default:', verErr.message);
      }

      if (generation !== socketGeneration) return;

      const sock = makeWASocket(socketConfig);
      waSocket = sock;

      sock.ev.on('creds.update', async () => {
        if (generation !== socketGeneration) return;
        await saveCreds();
      });

      sock.ev.on('connection.update', async (update: any) => {
        if (generation !== socketGeneration) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          currentQRCode = await QRCode.toDataURL(qr);
          isConnected = false;
          console.log('[WhatsApp Gateway] New QR Code generated. Scan in Settings page!');
        }

        if (connection === 'open') {
          isConnected = true;
          currentQRCode = null;
          const jid = sock.user?.id || '';
          connectedPhone = jid.split(':')[0] || jid.split('@')[0] || 'Shop Phone';
          console.log(`[WhatsApp Gateway] Connected successfully to +${connectedPhone} (Saved in MongoDB Atlas)`);
        }

        if (connection === 'close') {
          isConnected = false;
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

          console.log(
            `[WhatsApp Gateway] Connection closed. StatusCode: ${statusCode}. Reason: ${
              lastDisconnect?.error?.message || 'Unknown'
            }. Reconnecting: ${shouldReconnect}`
          );

          if (shouldReconnect) {
            scheduleReconnect(5000);
          } else {
            // Logged out: Clear auth session from MongoDB Atlas, then generate a fresh QR
            currentQRCode = null;
            connectedPhone = null;
            if (mongoClearState) {
              await mongoClearState();
            }
            scheduleReconnect(2000);
          }
        }
      });
    } catch (err: any) {
      console.error('[WhatsApp Gateway Init Error]:', err.message);
      scheduleReconnect(8000);
    } finally {
      isInitializing = false;
      initPromise = null;
    }
  })();

  return initPromise;
};

export const getWhatsAppStatus = () => {
  return {
    connected: isConnected,
    connecting: isInitializing,
    qrCode: currentQRCode,
    phone: connectedPhone,
  };
};

export const disconnectWhatsApp = async () => {
  clearReconnectTimer();
  socketGeneration++;
  try {
    if (waSocket) {
      await waSocket.logout();
    }
  } catch (err) {}
  cleanupExistingSocket();
  isConnected = false;
  currentQRCode = null;
  connectedPhone = null;
  if (mongoClearState) {
    await mongoClearState();
  }
  scheduleReconnect(2000);
  return true;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitForGatewayConnection = async (timeoutMs = 8000): Promise<boolean> => {
  if (waSocket && isConnected) return true;
  // If a QR code is actively waiting to be scanned, don't stall API requests
  if (currentQRCode) return false;

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (waSocket && isConnected) return true;
    if (currentQRCode) return false;
    await sleep(400);
  }
  return Boolean(waSocket && isConnected);
};

const normalizePhoneDigits = (mobile: string): string | null => {
  let digits = String(mobile || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = '91' + digits;
  }
  return digits.length >= 10 ? digits : null;
};

const resolveWhatsAppJid = async (mobile: string): Promise<string | null> => {
  const digits = normalizePhoneDigits(mobile);
  if (!digits) return null;

  const fallbackJid = `${digits}@s.whatsapp.net`;
  try {
    const results = await waSocket?.onWhatsApp?.(digits);
    if (Array.isArray(results) && results.length > 0) {
      const match = results[0];
      if (match?.exists === false) {
        console.log(`[WhatsApp Gateway] Number +${digits} is not registered on WhatsApp.`);
        return null;
      }
      if (match?.jid) {
        return match.jid;
      }
    }
  } catch (err: any) {
    console.warn(`[WhatsApp Gateway] onWhatsApp lookup failed for +${digits}, using fallback JID:`, err.message);
  }
  return fallbackJid;
};

const sendWithGateway = async (
  mobile: string,
  payload: any,
  logLabel: string
): Promise<boolean> => {
  const ready = await waitForGatewayConnection(8000);
  if (!ready || !waSocket) {
    console.log(`[WhatsApp Gateway] ${logLabel} skipped: Gateway is not connected.`);
    return false;
  }

  const jid = await resolveWhatsAppJid(mobile);
  if (!jid) {
    console.log(`[WhatsApp Gateway] ${logLabel} skipped: Invalid or non-WhatsApp number "${mobile}".`);
    return false;
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      if (!waSocket || !isConnected) {
        const reconnected = await waitForGatewayConnection(6000);
        if (!reconnected || !waSocket) break;
      }
      await waSocket.sendMessage(jid, payload);
      console.log(`[WhatsApp Gateway] ${logLabel} sent successfully to ${jid} (attempt ${attempt})`);
      return true;
    } catch (err: any) {
      console.error(`[WhatsApp Gateway] ${logLabel} error to ${jid} (attempt ${attempt}):`, err.message);
      if (attempt < 2) {
        await sleep(2000);
      }
    }
  }

  return false;
};

// Send Automated Message Helper
export const sendAutomatedWhatsAppMessage = async (mobile: string, text: string) => {
  return sendWithGateway(mobile, { text }, 'Automated message');
};

// Send Automated Document (PDF Invoice) Helper
export const sendAutomatedWhatsAppDocument = async (
  mobile: string,
  pdfBuffer: Buffer,
  fileName: string,
  caption?: string
) => {
  return sendWithGateway(
    mobile,
    {
      document: pdfBuffer,
      mimetype: 'application/pdf',
      fileName,
      caption: caption || undefined,
    },
    `PDF document ${fileName}`
  );
};
