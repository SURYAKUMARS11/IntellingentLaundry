import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { useMongoAuthState } from './mongoAuthState';

export interface WhatsAppSendResult {
  ok: boolean;
  error?: string;
  jid?: string;
  messageId?: string;
}

let waSocket: any = null;
let currentQRCode: string | null = null;
let isConnected = false;
let isInitializing = false;
let connectedPhone: string | null = null;
let waVersion: string | null = null;
let lastDisconnectCode: number | null = null;
let lastDisconnectReason: string | null = null;
let lastSendError: string | null = null;
let lastSendErrorAt: string | null = null;
let lastSentAt: string | null = null;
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

const isSocketReady = (): boolean => {
  if (!waSocket || !isConnected) return false;
  if (waSocket.ws && typeof waSocket.ws.isOpen === 'boolean' && !waSocket.ws.isOpen) {
    return false;
  }
  return true;
};

const withTimeout = async <T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> => {
  let timer: NodeJS.Timeout | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const recordSendError = (error: string) => {
  lastSendError = error;
  lastSendErrorAt = new Date().toISOString();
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
        browser: Browsers.ubuntu('Chrome'),
        connectTimeoutMs: 30000,
        keepAliveIntervalMs: 25000,
        syncFullHistory: false,
        getMessage: async () => undefined,
      };

      try {
        const { version } = await fetchLatestBaileysVersion();
        socketConfig.version = version;
        waVersion = Array.isArray(version) ? version.join('.') : String(version);
      } catch (verErr: any) {
        waVersion = 'default';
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
          lastDisconnectCode = null;
          lastDisconnectReason = null;
          const jid = sock.user?.id || '';
          connectedPhone = jid.split(':')[0] || jid.split('@')[0] || 'Shop Phone';
          console.log(
            `[WhatsApp Gateway] Connected successfully to +${connectedPhone} (WA v${waVersion || 'unknown'}, saved in MongoDB Atlas)`
          );
        }

        if (connection === 'close') {
          isConnected = false;
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode ?? null;
          const reason = lastDisconnect?.error?.message || 'Unknown';
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

          lastDisconnectCode = statusCode;
          lastDisconnectReason = reason;

          if (statusCode === DisconnectReason.connectionReplaced) {
            console.warn(
              '[WhatsApp Gateway] Connection replaced (440): another backend instance is using the same WhatsApp session in MongoDB Atlas.'
            );
          }

          console.log(
            `[WhatsApp Gateway] Connection closed. StatusCode: ${statusCode}. Reason: ${reason}. Reconnecting: ${shouldReconnect}`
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
      lastDisconnectReason = err.message || 'Init error';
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
    connected: isSocketReady(),
    connecting: isInitializing,
    qrCode: currentQRCode,
    phone: connectedPhone,
    waVersion,
    lastDisconnectCode,
    lastDisconnectReason,
    lastSendError,
    lastSendErrorAt,
    lastSentAt,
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
  lastDisconnectCode = null;
  lastDisconnectReason = null;
  lastSendError = null;
  lastSendErrorAt = null;
  if (mongoClearState) {
    await mongoClearState();
  }
  scheduleReconnect(2000);
  return true;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitForGatewayConnection = async (timeoutMs = 8000): Promise<boolean> => {
  if (isSocketReady()) return true;
  // If a QR code is actively waiting to be scanned, don't stall API requests
  if (currentQRCode) return false;

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isSocketReady()) return true;
    if (currentQRCode) return false;
    await sleep(400);
  }
  return isSocketReady();
};

const normalizePhoneDigits = (mobile: string): string | null => {
  let digits = String(mobile || '').replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = '91' + digits;
  }
  return digits.length >= 10 ? digits : null;
};

const formatBaileysError = (
  err: any,
  context: { jid?: string; onWaNote?: string; meId?: string; meLid?: string }
): string => {
  const msg = err?.message || String(err);
  const rawCode = err?.data ?? err?.output?.statusCode;
  const code =
    rawCode === undefined || rawCode === null
      ? ''
      : typeof rawCode === 'object'
      ? JSON.stringify(rawCode)
      : String(rawCode);
  const stackLines = String(err?.stack || '')
    .split('\n')
    .slice(1)
    .map((l) => l.trim())
    .filter((l) => l.includes('baileys') || l.includes('whatsappGateway') || l.includes('libsignal'))
    .slice(0, 5)
    .map((l) =>
      l
        .replace(/^at\s+/, '')
        .replace(/.*node_modules[\\/]+@whiskeysockets[\\/]+baileys[\\/]+/, 'baileys/')
        .replace(/.*dist[\\/]+services[\\/]+/, 'gateway/')
    );
  const meServer = context.meId ? context.meId.split('@')[1] || 'unknown' : 'missing';
  const parts = [
    code ? `${msg} (code=${code})` : msg,
    context.jid ? `to=${context.jid}` : '',
    `me=${meServer}`,
    `lid=${context.meLid ? 'yes' : 'no'}`,
    context.onWaNote ? `lookup=${context.onWaNote}` : '',
    waVersion ? `wa=${waVersion}` : '',
    stackLines.length ? `at=[${stackLines.join(' <- ')}]` : '',
  ].filter(Boolean);
  return parts.join(' | ');
};

const resolveWhatsAppJid = async (
  mobile: string
): Promise<{ jid: string | null; lid?: string; error?: string; lookupNote?: string }> => {
  const digits = normalizePhoneDigits(mobile);
  if (!digits) {
    return { jid: null, error: `Invalid mobile number "${mobile}"` };
  }

  const fallbackJid = `${digits}@s.whatsapp.net`;
  let lookupNote = 'skipped';
  try {
    if (typeof waSocket?.onWhatsApp === 'function') {
      const results = await withTimeout<any>(
        waSocket.onWhatsApp(digits),
        10000,
        'WhatsApp number lookup'
      );
      if (Array.isArray(results) && results.length > 0) {
        const match = results[0];
        const matchServer = typeof match?.jid === 'string' ? match.jid.split('@')[1] || 'none' : 'none';
        lookupNote = `ok(exists=${String(match?.exists)},srv=${matchServer},hasLid=${Boolean(match?.lid)})`;
        if (match?.exists === false) {
          console.log(`[WhatsApp Gateway] Number +${digits} is not registered on WhatsApp.`);
          return { jid: null, error: `Number +${digits} is not registered on WhatsApp`, lookupNote };
        }
        return {
          jid: match?.jid || fallbackJid,
          lid: typeof match?.lid === 'string' && match.lid.endsWith('@lid') ? match.lid : undefined,
          lookupNote,
        };
      } else if (Array.isArray(results) && results.length === 0) {
        lookupNote = 'empty';
        console.warn(
          `[WhatsApp Gateway] onWhatsApp returned no match for +${digits}, trying fallback JID ${fallbackJid}`
        );
      } else {
        lookupNote = `unexpected(${typeof results})`;
      }
    }
  } catch (err: any) {
    lookupNote = `err:${err?.message || String(err)}`;
    console.warn(`[WhatsApp Gateway] onWhatsApp lookup failed for +${digits}, using fallback JID:`, err.message);
  }
  return { jid: fallbackJid, lookupNote };
};

const sendWithGatewayDetailed = async (
  mobile: string,
  payload: any,
  logLabel: string
): Promise<WhatsAppSendResult> => {
  const ready = await waitForGatewayConnection(8000);
  if (!ready || !waSocket) {
    const error = currentQRCode
      ? 'WhatsApp Gateway is waiting for QR code scan in Settings.'
      : lastDisconnectReason
      ? `WhatsApp Gateway is not connected (${lastDisconnectReason}).`
      : 'WhatsApp Gateway is not connected.';
    recordSendError(error);
    console.log(`[WhatsApp Gateway] ${logLabel} skipped: ${error}`);
    return { ok: false, error };
  }

  const resolved = await resolveWhatsAppJid(mobile);
  if (!resolved.jid) {
    const error = resolved.error || `Invalid or non-WhatsApp number "${mobile}".`;
    recordSendError(error);
    console.log(`[WhatsApp Gateway] ${logLabel} skipped: ${error}`);
    return { ok: false, error };
  }

  const meLid = waSocket?.authState?.creds?.me?.lid || waSocket?.user?.lid;
  // WhatsApp's newer servers reject PN JIDs (@s.whatsapp.net) with 400 bad-request on the encrypt
  // IQ when a user has a LID. Prefer LID addressing when both accounts have a LID.
  const targetCandidates: string[] = [];
  if (resolved.lid && meLid) {
    targetCandidates.push(resolved.lid);
  }
  if (!targetCandidates.includes(resolved.jid)) {
    targetCandidates.push(resolved.jid);
  }

  const errors: string[] = [];
  let lastJid = targetCandidates[0];

  for (const jid of targetCandidates) {
    lastJid = jid;
    let candidateError = 'Unknown WhatsApp send error';
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        if (!isSocketReady()) {
          const reconnected = await waitForGatewayConnection(6000);
          if (!reconnected || !waSocket) {
            candidateError = lastDisconnectReason
              ? `WhatsApp socket closed (${lastDisconnectReason})`
              : 'WhatsApp socket disconnected during send';
            break;
          }
        }
        const sentMsg = await withTimeout<any>(
          waSocket.sendMessage(jid, payload),
          20000,
          'WhatsApp sendMessage'
        );
        lastSentAt = new Date().toISOString();
        lastSendError = null;
        lastSendErrorAt = null;
        console.log(`[WhatsApp Gateway] ${logLabel} sent successfully to ${jid} (attempt ${attempt})`);
        return { ok: true, jid, messageId: sentMsg?.key?.id };
      } catch (err: any) {
        candidateError = formatBaileysError(err, {
          jid,
          onWaNote: resolved.lookupNote,
          meId: waSocket?.authState?.creds?.me?.id || waSocket?.user?.id,
          meLid: waSocket?.authState?.creds?.me?.lid || waSocket?.user?.lid,
        });
        console.error(
          `[WhatsApp Gateway] ${logLabel} error to ${jid} (attempt ${attempt}):`,
          candidateError,
          '\n',
          err?.stack || ''
        );
        const isBadRequest = err?.data === 400 || err?.output?.statusCode === 400 || err?.message === 'bad-request';
        if (attempt < 2 && !isBadRequest) {
          await sleep(2000);
        } else {
          break;
        }
      }
    }
    errors.push(candidateError);
  }

  const combinedError = errors.join(' || ');
  recordSendError(combinedError);
  return { ok: false, jid: lastJid, error: combinedError };
};

// Detailed Automated Message Helper
export const sendAutomatedWhatsAppMessageDetailed = async (
  mobile: string,
  text: string
): Promise<WhatsAppSendResult> => {
  return sendWithGatewayDetailed(mobile, { text }, 'Automated message');
};

// Detailed Automated Document (PDF Invoice) Helper
export const sendAutomatedWhatsAppDocumentDetailed = async (
  mobile: string,
  pdfBuffer: Buffer,
  fileName: string,
  caption?: string
): Promise<WhatsAppSendResult> => {
  return sendWithGatewayDetailed(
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

// Backward-compatible boolean helpers
export const sendAutomatedWhatsAppMessage = async (mobile: string, text: string): Promise<boolean> => {
  const result = await sendAutomatedWhatsAppMessageDetailed(mobile, text);
  return result.ok;
};

export const sendAutomatedWhatsAppDocument = async (
  mobile: string,
  pdfBuffer: Buffer,
  fileName: string,
  caption?: string
): Promise<boolean> => {
  const result = await sendAutomatedWhatsAppDocumentDetailed(mobile, pdfBuffer, fileName, caption);
  return result.ok;
};
