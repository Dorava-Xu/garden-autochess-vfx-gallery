(() => {
  const $ = (s, p = document) => p.querySelector(s);
  const state = {
    data: null,
    section: "all",
    category: "全部",
    query: "",
    autoPlay: true,
    filtered: [],
    lbIndex: -1,
    lbClipIdx: 0,
  };

  async function init() {
    const res = await fetch("assets/gallery_data.json?v=batch5");
    state.data = await res.json();
    $("#pageTitle").textContent = state.data.title;
    $("#pageSubtitle").textContent = state.data.subtitle;
    const st = state.data.stats;
    $("#cntAll").textContent = state.data.items.length;
    if ($("#cntPg")) $("#cntPg").textContent = st.polyomino_count || 0;
    if ($("#cntBc")) $("#cntBc").textContent = st.building_count || 0;
    $("#cntDm").textContent = st.dummy_count;
    $("#cntVfx").textContent = st.vfx_count;
    $("#statsRow").innerHTML = [
      `<b>${st.polyomino_count || 0} 项</b>多格建筑特效 (PG)`,
      `<b>${st.building_count || 0} 项</b>建筑对攻特效 (BC)`,
      `<b>${st.dummy_count} 项</b>白模打击感 (DM)`,
      `<b>${st.vfx_count} 项</b>基础自走棋特效 (AC)`,
      `<b>${st.clip_count} 组</b>${st.resolution} · ${st.fps} FPS WebP`,
    ].map(h => `<span class="stat-pill">${h}</span>`).join("");

    renderHighlights();
    bindToolbar();
    bindLightbox();
    renderCategories();
    renderGrid();
    handleHashOpen();
    window.addEventListener("hashchange", handleHashOpen);
  }

  function renderHighlights() {
    const grid = $("#highlightsGrid");
    grid.innerHTML = "";
    for (const h of state.data.highlights) {
      const card = document.createElement("article");
      card.className = "hl-card";
      card.innerHTML = `
        <img src="${state.autoPlay ? h.anim : h.poster}" data-anim="${h.anim}" data-poster="${h.poster}" alt="${h.title}" loading="eager">
        <div class="hl-cap"><div class="hl-tag">${h.id} · ${h.tag}</div><div class="hl-title">${h.title}</div></div>`;
      const img = $("img", card);
      card.addEventListener("mouseenter", () => { if (!state.autoPlay) img.src = h.anim; });
      card.addEventListener("mouseleave", () => { if (!state.autoPlay) img.src = h.poster; });
      card.addEventListener("click", () => openById(h.id));
      grid.appendChild(card);
    }
  }

  function bindToolbar() {
    document.querySelectorAll(".seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".seg-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.section = btn.dataset.sec;
        state.category = "全部";
        renderCategories();
        renderGrid();
      });
    });
    $("#searchInput").addEventListener("input", e => {
      state.query = e.target.value.trim().toLowerCase();
      renderGrid();
    });
    $("#themeBtn").addEventListener("click", () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      document.documentElement.setAttribute("data-theme", dark ? "light" : "dark");
      $("#themeBtn").textContent = dark ? "🌙 暗色影院" : "☀️ 日光草坪";
    });
    $("#playModeBtn").addEventListener("click", () => {
      state.autoPlay = !state.autoPlay;
      $("#playModeBtn").textContent = state.autoPlay ? "▶ 全部自动播放" : "⏸ 仅悬停播放";
      document.querySelectorAll("img[data-anim]").forEach(img => {
        img.src = state.autoPlay ? img.dataset.anim : img.dataset.poster;
      });
    });
  }

  function renderCategories() {
    const items = state.data.items.filter(x => state.section === "all" || x.section === state.section);
    const cats = ["全部", ...new Set(items.map(x => x.category).filter(Boolean))];
    const bar = $("#catBar");
    bar.innerHTML = "";
    for (const c of cats) {
      const b = document.createElement("button");
      b.className = "cat-chip" + (c === state.category ? " active" : "");
      b.textContent = c;
      b.addEventListener("click", () => { state.category = c; renderCategories(); renderGrid(); });
      bar.appendChild(b);
    }
  }

  function getFiltered() {
    const q = state.query;
    return state.data.items.filter(it => {
      if (state.section !== "all" && it.section !== state.section) return false;
      if (state.category !== "全部" && it.category !== state.category) return false;
      if (!q) return true;
      const hay = `${it.id} ${it.name} ${it.asset_id} ${it.badge} ${it.category} ${it.size} ${it.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderGrid() {
    state.filtered = getFiltered();
    const grid = $("#galleryGrid");
    grid.innerHTML = "";
    $("#emptyState").hidden = state.filtered.length > 0;
    $("#footerCount").textContent = `当前展示 ${state.filtered.length} / ${state.data.items.length} 项`;

    state.filtered.forEach((it, idx) => {
      const card = document.createElement("article");
      card.className = "card";
      let activeClip = 0;
      const c0 = it.clips[0];
      const isDm = it.section === "dummies";
      card.innerHTML = `
        <div class="stage">
          <img src="${state.autoPlay ? c0.anim : c0.poster}" data-anim="${c0.anim}" data-poster="${c0.poster}" alt="${it.name}" loading="lazy" decoding="async">
          <div class="stage-top">
            <span class="code-pill${isDm ? " dm" : ""}">${it.id}</span>
            ${it.badge ? `<span class="badge-pill">${it.badge}</span>` : ""}
          </div>
          <span class="zoom-hint">点击放大检视</span>
        </div>
        ${it.clips.length > 1 ? `<div class="angle-tabs">${it.clips.map((c, ci) =>
          `<button class="angle-btn${ci === 0 ? " active" : ""}" data-ci="${ci}">${c.label}</button>`).join("")}</div>` : ""}
        <div class="card-body">
          <h3 class="card-title">${it.name}</h3>
          <div class="card-meta"><span>${it.category}</span>${it.size ? `<span>${it.size}</span>` : ""}</div>
          <p class="card-summary">${it.summary}</p>
        </div>`;

      const stage = $(".stage", card);
      const img = $("img", stage);
      stage.addEventListener("mouseenter", () => { if (!state.autoPlay) img.src = img.dataset.anim; });
      stage.addEventListener("mouseleave", () => { if (!state.autoPlay) img.src = img.dataset.poster; });
      stage.addEventListener("click", () => openLightbox(idx, activeClip));

      card.querySelectorAll(".angle-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          activeClip = Number(btn.dataset.ci);
          const clip = it.clips[activeClip];
          img.dataset.anim = clip.anim;
          img.dataset.poster = clip.poster;
          img.src = state.autoPlay ? clip.anim : clip.poster;
          card.querySelectorAll(".angle-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
        });
      });
      grid.appendChild(card);
    });
  }

  function bindLightbox() {
    $("#lbBackdrop").addEventListener("click", closeLightbox);
    $("#lbClose").addEventListener("click", closeLightbox);
    $("#lbPrev").addEventListener("click", () => stepLightbox(-1));
    $("#lbNext").addEventListener("click", () => stepLightbox(1));
    $("#lbCopyLink").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        $("#lbCopyLink").textContent = "✓ 已复制直链";
        setTimeout(() => { $("#lbCopyLink").textContent = "🔗 复制直链"; }, 1400);
      } catch (_) {}
    });
    window.addEventListener("keydown", e => {
      if ($("#lightbox").hidden) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
    });
  }

  function openById(id) {
    let idx = state.filtered.findIndex(x => x.id === id);
    if (idx < 0) {
      state.section = "all"; state.category = "全部"; state.query = "";
      $("#searchInput").value = "";
      document.querySelectorAll(".seg-btn").forEach(b => b.classList.toggle("active", b.dataset.sec === "all"));
      renderCategories(); renderGrid();
      idx = state.filtered.findIndex(x => x.id === id);
    }
    if (idx >= 0) openLightbox(idx, 0);
  }

  function openLightbox(idx, clipIdx = 0) {
    state.lbIndex = idx;
    state.lbClipIdx = clipIdx;
    renderLightbox();
    $("#lightbox").hidden = false;
    document.body.style.overflow = "hidden";
    const it = state.filtered[idx];
    if (it && location.hash !== `#${it.id}`) history.replaceState(null, "", `#${it.id}`);
  }

  function closeLightbox() {
    $("#lightbox").hidden = true;
    document.body.style.overflow = "";
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }

  function stepLightbox(delta) {
    if (!state.filtered.length) return;
    state.lbIndex = (state.lbIndex + delta + state.filtered.length) % state.filtered.length;
    state.lbClipIdx = 0;
    renderLightbox();
    const it = state.filtered[state.lbIndex];
    if (it) history.replaceState(null, "", `#${it.id}`);
  }

  function renderLightbox() {
    const it = state.filtered[state.lbIndex];
    if (!it) return;
    const clip = it.clips[state.lbClipIdx] || it.clips[0];
    const codeEl = $("#lbCode");
    codeEl.textContent = it.id;
    codeEl.className = "code-pill" + (it.section === "dummies" ? " dm" : "");
    $("#lbTitle").textContent = it.name;
    $("#lbBadge").textContent = it.badge || it.category;
    $("#lbImg").src = clip.anim;
    $("#lbImg").alt = clip.caption || it.name;
    $("#lbDownload").href = clip.anim;
    $("#lbDownload").setAttribute("download", `${it.id}_${clip.anim.split("/").pop()}`);
    $("#lbSummary").textContent = it.summary;
    $("#lbMetrics").innerHTML = (it.metrics || []).map(m => `<span class="metric-tag"><b>${m.k}</b>${m.v}</span>`).join("");
    const clipsWrap = $("#lbClips");
    clipsWrap.innerHTML = it.clips.map((c, ci) =>
      `<button class="angle-btn${ci === state.lbClipIdx ? " active" : ""}" data-ci="${ci}">${c.label}</button>`).join("");
    clipsWrap.querySelectorAll(".angle-btn").forEach(b => {
      b.addEventListener("click", () => { state.lbClipIdx = Number(b.dataset.ci); renderLightbox(); });
    });
  }

  function handleHashOpen() {
    const id = location.hash.replace(/^#/, "").trim();
    if (id && state.data) openById(id);
  }

  init().catch(err => { $("#galleryGrid").innerHTML = `<div class="empty-state">加载失败：${err.message}</div>`; });
})();
