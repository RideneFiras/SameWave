import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync(
  new URL('../../supabase/functions/send-notifications/index.ts', import.meta.url),
  'utf8',
);
function runtime(env: Record<string, string>, rows: unknown[] = []) {
  let handler: (request: Request) => Promise<Response>;
  const rpc = vi.fn(async (name: string) => ({
    data: name === 'claim_outbox' ? rows : null,
    error: null,
  }));
  const fetch = vi.fn(async () => new Response('', { status: 200 }));
  const js = ts.transpileModule(source.replace(/^\uFEFF/, '').replace(/^import .*;\r?\n/m, ''), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      moduleDetection: ts.ModuleDetectionKind.Legacy,
    },
  }).outputText;
  runInNewContext(js, {
    Deno: {
      env: { get: (key: string) => env[key] },
      serve: (fn: typeof handler) => {
        handler = fn;
      },
    },
    createClient: () => ({ rpc }),
    fetch,
    Response,
    Request,
    AbortSignal,
    encodeURIComponent,
  });
  return {
    call: (secret = 'test-cron') =>
      handler(
        new Request('http://localhost/send-notifications', {
          method: 'POST',
          headers: { 'x-cron-secret': secret },
        }),
      ),
    rpc,
    fetch,
  };
}
const defaults = {
  CRON_SECRET: 'test-cron',
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_SECRET_KEY: 'synthetic-secret',
  APP_URL: 'http://localhost:5173',
};
const row = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'listener@example.test',
  dedupeKey: 'synthetic-dedupe',
  unsubscribeToken: 'synthetic-token',
  kind: 'new_match',
};

describe('notification edge function (mocked, no network)', () => {
  it('rejects missing or incorrect shared secrets before any queue access', async () => {
    const app = runtime(defaults);
    expect((await app.call('wrong')).status).toBe(401);
    expect(app.rpc).not.toHaveBeenCalled();
    expect(app.fetch).not.toHaveBeenCalled();
    expect((await runtime({ ...defaults, CRON_SECRET: '' }).call()).status).toBe(401);
  });
  it('captures without any fetch when either delivery credential is absent', async () => {
    for (const env of [
      defaults,
      { ...defaults, RESEND_API_KEY: 'fake' },
      { ...defaults, EMAIL_FROM: 'test@example.test' },
    ]) {
      const app = runtime(env, [row]);
      expect(await (await app.call()).json()).toEqual({ completed: 1, capture: true });
      expect(app.fetch).not.toHaveBeenCalled();
      expect(app.rpc).toHaveBeenLastCalledWith('complete_outbox', {
        p_id: row.id,
        p_ok: true,
        p_error: 'captured',
      });
    }
  });
  it('uses the dedupe key and generic text for mocked delivery', async () => {
    const app = runtime({ ...defaults, RESEND_API_KEY: 'fake', EMAIL_FROM: 'test@example.test' }, [
      row,
    ]);
    await app.call();
    expect(app.fetch).toHaveBeenCalledOnce();
    const [url, options] = app.fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((options.headers as Record<string, string>)['Idempotency-Key']).toBe(row.dedupeKey);
    const payload = JSON.parse(options.body as string);
    expect(payload.text).toContain('http://localhost:5173/matches');
    expect(payload.text).toContain('/unsubscribe?token=synthetic-token');
    expect(payload.text).not.toContain(row.email);
    expect(payload.text).not.toContain('nickname');
  });
  it('records a generic failure after a mocked network error', async () => {
    const app = runtime({ ...defaults, RESEND_API_KEY: 'fake', EMAIL_FROM: 'test@example.test' }, [
      row,
    ]);
    app.fetch.mockRejectedValueOnce(new Error('private provider response'));
    await app.call();
    expect(app.rpc).toHaveBeenLastCalledWith('complete_outbox', {
      p_id: row.id,
      p_ok: false,
      p_error: 'delivery_failed',
    });
  });
});
