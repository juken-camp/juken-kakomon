/* Shared password is validated on the server; only an expiring token is stored locally. */
(() => {
  "use strict";
  const endpoint = "https://poazmcaftdlneizhdzpe.supabase.co/functions/v1/kakomon-unlock";
  const storageKey = "kakomon-access-token-v1";
  let token = null, generation = 0;
  try { token = localStorage.getItem(storageKey); } catch (_) {}
  function remember(value) { token=value; try { if(value) localStorage.setItem(storageKey,value); else localStorage.removeItem(storageKey); } catch(_) {} }
  async function access(body) {
    try {
      const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
      return await res.json();
    } catch(_) {return {status:"unavailable"};}
  }
  const notify = () => window.dispatchEvent(new Event("member-library-change"));
  const el = (tag, text, className) => { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; };
  const button = (text, fn, className = "view-button") => { const b = el("button", text, className); b.type = "button"; b.addEventListener("click", fn); return b; };
  const status = (panel, message) => { const p = el("p", message); p.setAttribute("role", "status"); panel.append(p); return p; };
  async function render(panel, scope = null) {
    if (!panel) return;
    const version=++generation;
    panel.replaceChildren();
    function promptPassword(message) {
      panel.replaceChildren();
      status(panel,scope ? "共通パスワードを入力すると、この解説動画をページ内で視聴できます。ほかの解説でも認証は引き継がれます。" : "教室から案内された共通パスワードを入力すると、すべての掲載動画を視聴できます。");
      const form=el("form","","login-form");
      const label=el("label","共通パスワード");
      label.htmlFor="kakomonPassword";
      const input=document.createElement("input");
      input.id="kakomonPassword"; input.type="password"; input.required=true; input.autocomplete="current-password"; input.maxLength=100;
      const submit=el("button",scope ? "パスワードで動画を表示" : "解説動画を見る","view-button");
      submit.type="submit";
      form.append(label,input,submit);
      const feedback=status(form,message||"");
      form.addEventListener("submit",async event=>{
        event.preventDefault(); submit.disabled=true; feedback.textContent="確認中…";
        const result=await access({password:input.value}); input.value="";
        if(version!==generation||!panel.isConnected)return;
        if(result.status==="ok"&&result.token){remember(result.token); showVideos(result.videos);return;}
        submit.disabled=false;
        feedback.textContent=result.status==="rate_limited"?"入力回数が多いため、1分後に再試行してください。":result.status==="denied"?"パスワードが違います。":"接続できませんでした。時間をおいて再試行してください。";
      });
      panel.append(form);
    }
    function showVideos(data) {
      panel.replaceChildren();
      panel.append(button("ログアウト",()=>{remember(null);render(panel,scope);},"plain-button"));
    const entries = matchingVideos(data, scope);
    if (!entries.length) { status(panel, scope ? "該当する解説動画はまだ掲載されていません。" : "現在、動画は掲載準備中です。"); return; }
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
      player.title = entry.title + "の解説動画";
      player.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(entry.youtube_id);
    };
    const filter = document.createElement("input");
    filter.type = "search"; filter.placeholder = "年度・教科・動画名で絞り込む"; filter.setAttribute("aria-label", filter.placeholder);
    filter.style.cssText = "width:100%;min-height:44px;padding:8px;border:2px solid var(--line);border-radius:3px";
    function draw() {
      list.replaceChildren();
      const q = filter.value.trim().normalize("NFKC").toLowerCase();
      entries.filter(v => [v.title,v.year_label,v.subject_label,v.section_label].join(" ").normalize("NFKC").toLowerCase().includes(q)).forEach(entry => {
        const b = button(entry.title, () => { pick(entry); frame.scrollIntoView({block:"center"}); }, "plain-button");
        list.append(b);
      });
      if (!list.children.length) status(list,"該当する動画がありません。");
    }
    panel.append(heading, frame);
    if (!scope || scope.section == null) panel.append(filter, list);
    else if (entries.length > 1) panel.append(list);
    filter.addEventListener("input", draw);
    draw(); pick(entries[0]);
    }
    if(!token){promptPassword();return;}
    status(panel,"視聴許可を確認しています…");
    const result=await access({token});
    if(version!==generation||!panel.isConnected)return;
    if(result.status==="ok"){showVideos(result.videos);return;}
    if(result.status==="denied"){remember(null);promptPassword("再度パスワードを入力してください。");return;}
    panel.replaceChildren(); status(panel,"接続できませんでした。"); panel.append(button("再試行",()=>render(panel,scope)));
  }
  // Circled numbers are parsed individually, before compatibility normalization
  // (e.g. ①② means sections 1 and 2, not section 12).
  function matchingVideos(data, scope) {
    const entries = (data || []).filter(v => v.kind === "video" && /^[A-Za-z0-9_-]{11}$/.test(v.youtube_id));
    if (!scope) return entries;
    const normalize = v => String(v || "").normalize("NFKC").replace(/\s+/g, "");
    return entries.filter(v => {
      if (normalize(v.subject_label) !== normalize(scope.subject)) return false;
      const year = normalize(scope.year), videoYear = normalize(v.year_label);
      if (videoYear === "令和7年度〜平成26年度" && scope.subject === "国語") {
        if (year === "平成の過去問") return scope.section == null;
        const writingSection = year === "令和4年度" ? 4 : 5;
        return /^令和[2-7]年度$/.test(year) && scope.section === writingSection;
      }
      if (year === "平成の過去問") {
        if (!/^平成\d+年度$/.test(videoYear)) return false;
      } else if (videoYear !== year) return false;
      if (scope.section == null) return true;
      const labels = String(v.section_label || "");
      if (scope.section === "all") return labels === "全体";
      const numbers = Array.from(labels.matchAll(/[①-⑳]/g), match => match[0].charCodeAt(0) - 0x245f);
      if (/[〜～]/.test(labels) && numbers.length === 2) return scope.section >= numbers[0] && scope.section <= numbers[1];
      return numbers.includes(scope.section);
    });
  }
  window.memberLibrary = { render };
  notify();
})();