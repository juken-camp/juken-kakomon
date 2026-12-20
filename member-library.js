/* Configure only a public Supabase URL and publishable key before production. */
(() => {
  "use strict";
  const config = { url: "https://poazmcaftdlneizhdzpe.supabase.co", key: "sb_publishable_HJ68mQUy6lMZRrbAZU5Crg__69oQE4n" };
  const client = config.url && config.key && window.supabase ? window.supabase.createClient(config.url, config.key, { auth: { storageKey: "kakomon-member-session", flowType: "pkce", persistSession: true } }) : null;
  let session = null, initialized = !client, generation = 0;
  const notify = () => window.dispatchEvent(new Event("member-library-change"));
  const el = (tag, text, className) => { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; };
  const button = (text, fn, className = "view-button") => { const b = el("button", text, className); b.type = "button"; b.addEventListener("click", fn); return b; };
  const status = (panel, message) => { const p = el("p", message); p.setAttribute("role", "status"); panel.append(p); return p; };
  const redirectTo = location.origin + "/?member=1";
  async function render(panel) {
    if (!panel) return;
    const version = ++generation;
    panel.replaceChildren();
    if (!client) { status(panel, "会員機能は公開準備中です。"); return; }
    if (!initialized) { status(panel, "ログイン状態を確認しています…"); return; }
    if (!session) {
      status(panel, "無料会員登録・ログインで、解説動画をまとめて視聴できます。");
      const login = button("Googleでログイン", async () => {
        login.disabled = true;
        try {
          const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
          if (error) throw error;
        } catch (_) { login.disabled = false; status(panel, "ログインできませんでした。時間をおいて再試行してください。"); }
      });
      panel.append(login);
      return;
    }
    panel.append(button("ログアウト", async () => {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) status(panel, "ログアウトできませんでした。再試行してください。");
    }, "plain-button"));
    const loading = status(panel, "動画を読み込んでいます…");
    const { data, error } = await client.from("kakomon_member_videos").select("id,title,kind,youtube_id,year_label,subject_label,section_label").order("sort_order");
    if (version !== generation || !panel.isConnected || !session) return;
    loading.remove();
    if (error) { status(panel, "動画を取得できませんでした。再試行してください。"); panel.append(button("再試行", () => render(panel))); return; }
    const entries = (data || []).filter(v => v.kind === "playlist" ? /^[A-Za-z0-9_-]{10,100}$/.test(v.youtube_id) : /^[A-Za-z0-9_-]{11}$/.test(v.youtube_id));
    if (!entries.length) { status(panel, "現在、動画は掲載準備中です。"); return; }
    const list = el("div", "", "question-list");
    const frame = el("div", "", "video-frame");
    frame.style.margin = "16px 0";
    const player = document.createElement("iframe");
    player.title = "解説動画";
    player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    player.allowFullscreen = true;
    player.referrerPolicy = "strict-origin-when-cross-origin";
    frame.append(player);
    const heading = el("h3");
    const pick = entry => {
      heading.textContent = entry.title;
      player.src = entry.kind === "playlist" ? "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(entry.youtube_id) : "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(entry.youtube_id);
    };
    const filter = document.createElement("input");
    filter.type = "search"; filter.placeholder = "年度・教科・動画名で絞り込む"; filter.setAttribute("aria-label", filter.placeholder);
    filter.style.cssText = "width:100%;min-height:44px;padding:8px;border:2px solid var(--line);border-radius:3px";
    function draw() {
      list.replaceChildren();
      const q = filter.value.trim().toLowerCase();
      entries.filter(v => [v.title,v.year_label,v.subject_label,v.section_label].join(" ").toLowerCase().includes(q)).forEach(entry => {
        const b = button([entry.year_label,entry.subject_label,entry.section_label,entry.title].filter(Boolean).join("｜"), () => { pick(entry); frame.scrollIntoView({block:"center"}); }, "plain-button");
        list.append(b);
      });
      if (!list.children.length) status(list,"該当する動画がありません。");
    }
    panel.append(heading, frame, filter, list);
    filter.addEventListener("input", draw);
    draw(); pick(entries[0]);
  }
  window.memberLibrary = { render };
  if (client) client.auth.onAuthStateChange((_event, next) => {
    session = next; initialized = true;
    setTimeout(notify, 0);
  });
  notify();
})();