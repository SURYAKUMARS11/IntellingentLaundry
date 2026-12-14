import WhatsAppSession from '../models/WhatsAppSession';
import { proto, BufferJSON, initAuthCreds } from '@whiskeysockets/baileys';

export const useMongoAuthState = async () => {
  // In-memory cache keeps Signal key lookups fast while preserving MongoDB Atlas persistence
  const cache = new Map<string, string>();
  try {
    const existingDocs = await WhatsAppSession.find().lean();
    for (const doc of existingDocs) {
      if (doc.key && doc.value) {
        cache.set(doc.key, doc.value);
      }
    }
  } catch (err: any) {
    console.error('[MongoAuthState Preload Error]:', err.message);
  }

  // Serialize writes so concurrent Signal key rotations / creds updates never race on upsert
  let writeQueue: Promise<void> = Promise.resolve();

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const next = writeQueue.then(task, task);
    writeQueue = next.catch(() => {});
    return next;
  };

  const writeData = (data: any, key: string) => {
    const serialized = JSON.stringify(data, BufferJSON.replacer);
    cache.set(key, serialized);
    return enqueue(async () => {
      try {
        await WhatsAppSession.findOneAndUpdate(
          { key },
          { key, value: serialized },
          { upsert: true, new: true }
        );
      } catch (err: any) {
        console.error(`[MongoAuthState Write Error for ${key}]:`, err.message);
      }
    });
  };

  const readData = async (key: string) => {
    try {
      let serialized = cache.get(key);
      if (serialized === undefined) {
        const doc = await WhatsAppSession.findOne({ key }).lean();
        if (!doc || !doc.value) return null;
        serialized = doc.value;
        cache.set(key, serialized);
      }
      return JSON.parse(serialized, BufferJSON.reviver);
    } catch (err: any) {
      console.error(`[MongoAuthState Read Error for ${key}]:`, err.message);
      return null;
    }
  };

  const removeData = (key: string) => {
    cache.delete(key);
    return enqueue(async () => {
      try {
        await WhatsAppSession.deleteOne({ key });
      } catch (err: any) {
        console.error(`[MongoAuthState Remove Error for ${key}]:`, err.message);
      }
    });
  };

  const creds = (await readData('creds')) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type: string, ids: string[]) => {
          const data: { [id: string]: any } = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            })
          );
          return data;
        },
        set: async (data: any) => {
          const tasks: Promise<any>[] = [];
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category][id];
              const key = `${category}-${id}`;
              tasks.push(value ? writeData(value, key) : removeData(key));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: () => {
      return writeData(creds, 'creds');
    },
    clearState: async () => {
      cache.clear();
      await enqueue(async () => {
        try {
          await WhatsAppSession.deleteMany({});
        } catch (err: any) {
          console.error('[MongoAuthState Clear Error]:', err.message);
        }
      });
    },
  };
};
