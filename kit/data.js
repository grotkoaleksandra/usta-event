// Data layer: Supabase (live) or this browser only (demo). Same API for both.
// DEMO MODE when client.json has no supabaseUrl / supabaseAnonKey, or when the
// page is opened with ?demo=1 (handy for a safe local test once keys are set).
// LIVE MODE otherwise, also on a local preview: test replies there are real.
(() => {
  const cfg = window.INVITE;
  const forceDemo = new URLSearchParams(location.search).get("demo") === "1";
  const live = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase) && !forceDemo;
  const sb = live ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const KEY = `invite-demo-rsvps:${cfg.eventSlug}`;
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const loadDemo = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const saveDemo = (rows) => { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch {} };

  window.InviteData = {
    mode: live ? "live" : "demo",

    // guest: the "rsvp" edge function saves the reply and, for a yes with an
    // email, sends the opened invite to the guest.
    async submitRsvp(name, answers, lang) {
      if (live) {
        const { data, error } = await sb.functions.invoke("rsvp", { body: { slug: cfg.eventSlug, name, answers, lang } });
        if (error) throw error;
        return data;
      }
      const rows = loadDemo();
      rows.push({ id: Math.random().toString(36).slice(2), name, answers, created_at: new Date().toISOString() });
      saveDemo(rows);
      return { emailed: false };
    },

    // host: no login. The guest list opens with a private link (admin.html#k=…);
    // the key is checked in the database (host_rsvps in supabase/setup.sql).
    async listRsvps(key) {
      if (!live) return loadDemo();
      return ok(await sb.rpc("host_rsvps", { p_slug: cfg.eventSlug, p_key: key }));
    },
    async deleteRsvp(key, row) {
      if (!live) { saveDemo(loadDemo().filter((r) => r.id !== row.id)); return; }
      ok(await sb.rpc("host_delete_rsvp", { p_slug: cfg.eventSlug, p_key: key, p_id: row.id }));
    },
    resetDemo() { try { localStorage.removeItem(KEY); } catch {} },
  };
})();
