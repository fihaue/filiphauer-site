/* =====================================================================
   MAIN — starts the page and reacts to the web address.
   ---------------------------------------------------------------------
   Like Start() + Update() in Unity:
     start()  runs once when the page has loaded,
     route()  runs every time the part after "#" in the address changes.

   Addresses the site understands:
     ?layout=f             choose a layout: a, b, c, d = design, e, f, p = presentation
     /presentation, /design  short addresses for ?layout=p and ?layout=d (see design/, presentation/)
     #lithium              open a project       (any project id)
     #games, #writing …    filter by tag (A–E) or jump to a section (F, D)
     #studio               layout D (design): the "Game & UX design" section
     #work, #about …       normal jump to a section on the page
   ===================================================================== */

window.Site = window.Site || {};

(function () {
  const h = Site.helpers;

  const state = {
    layout: Site.config.defaultLayout, // current layout letter
    tag: "all"                          // current tag filter
  };

  /* ----------------------------------------------------------- page texts */

  /* Fills every text on the page from content.js (Site.texts). Runs once at start. */
  function renderPageTexts() {
    const T = Site.texts;

    // Browser tab + search description
    document.title = h.t("page.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", h.t("page.description"));

    // Simple slots: <element data-text="path.in.content"> and aria labels (data-label)
    document.querySelectorAll("[data-text]").forEach(el => { el.textContent = h.t(el.dataset.text); });
    document.querySelectorAll("[data-label]").forEach(el => { el.setAttribute("aria-label", h.t(el.dataset.label)); });

    // News line (hidden when empty)
    const news = h.$("#news");
    news.hidden = !T.news || !T.news.text;
    if (!news.hidden) { h.$("#news-text").textContent = T.news.text; news.href = T.news.link || "#top"; }

    // Roles line: "Researcher / Critical game designer / …"
    h.$("#roles").innerHTML = (T.roles || []).map(h.escape).join(" <i>/</i> ");

    // Statement and bio paragraphs (may contain **bold** and [links](…))
    h.$("#statement").innerHTML = (T.statement || []).map(p => `<p>${h.rich(p)}</p>`).join("");
    h.$("#bio").insertAdjacentHTML("beforeend", (T.bio || []).map(p => `<p>${h.rich(p)}</p>`).join(""));
    const heroImage = h.$("#intro-image");   // the big image under the statement (may be removed)
    if (heroImage) heroImage.alt = T.heroImageAlt || "";
    const caption = h.$("#intro-caption");   // same text, as a visible caption in the presentation
    if (caption) caption.textContent = T.heroImageAlt || "";
    h.$("#portrait").alt = T.portraitAlt || "";

    // CV: one folding block per entry in Site.texts.cv.
    // hideIn: ["f"] adds class "hide-in-f", which the CSS hides in layout F.
    h.$("#cv").innerHTML = (T.cv || []).map(block => `
      <details class="${(block.hideIn || []).map(k => "hide-in-" + k).join(" ")}" ${block.open ? "open" : ""}
               data-open="${block.open ? 1 : 0}" data-closed-in="${(block.closedIn || []).join(" ")}">
        <summary>${h.escape(block.title)}</summary>
        <ul>${(block.entries || []).map(([years, text, kind]) => `
          <li><span>${h.escape(years)}</span><span${kind === "sub" ? ' class="sub"' : ""}>${h.rich(text)}</span></li>`).join("")}
        </ul>
      </details>`).join("");

    // Contact
    const email = (T.contact && T.contact.email) || "";
    h.$("#email").textContent = email;
    h.$("#email").href = "mailto:" + email;
    h.$("#contact-links").innerHTML = ((T.contact && T.contact.links) || [])
      .map(([label, url]) => `<a href="${h.escape(url)}" target="_blank" rel="noopener">${h.escape(label)}</a>`).join("");
  }

  /* ----------------------------------------------------------- drawing */

  /* Draws the Work section, tag buttons, archive and research. */
  function render() {
    const key = state.layout;
    document.body.dataset.layout = key;      // CSS uses this, e.g. class="hide-in-d"
    if (["f", "d", "p"].includes(key)) state.tag = "all";   // F, D and P have no filter buttons
    renderPathways();
    renderIntro();

    const all = Site.layouts.mainList(key);
    const list = state.tag === "all" ? all : all.filter(p => (p.tags || []).includes(state.tag));

    renderTagButtons(all);
    h.$("#work-view").innerHTML = list.length
      ? Site.layouts[key](list, state.tag !== "all")
      : `<p class="empty">${h.escape(h.t("ui.noProjects"))}</p>`;

    if (key === "c" && list.length) Site.layouts.showPreview(list[0].id);

    h.$("#archive-list").innerHTML = Site.layouts.archiveList(key);
    h.$("#research-view").innerHTML = Site.layouts.researchSection();

    renderSwitcher();
    renderWorkLinks();
    watchSections();
  }

  /* Menu links under "Work" to its practice sections; names from Site.practices in content.js.
     Layout D has its own links in index.html. */
  function renderWorkLinks() {
    const sections = state.layout === "d" ? [] : [...document.querySelectorAll("#work-view section.practice")];
    h.$("#nav-work").innerHTML = sections.map(s => {
      const practice = Site.practices.find(x => x.id === s.id);
      return practice ? `<a href="#${s.id}">${h.escape(practice.label)}</a>` : "";
    }).join("");
  }

  /* Layout D (design): the entry cards under the intro (Site.pathways in content.js). */
  function renderPathways() {
    const nav = h.$("#pathways");
    nav.hidden = state.layout !== "d";
    if (nav.hidden) return;
    nav.innerHTML = Site.pathways.map(p => `
      <a href="#${p.target}">${h.icon(p.icon, "pathway-icon")}<b>${p.label} ${h.icon("icons/ui-continue-arrow.svg", "pathway-arrow")}</b><span>${p.note}</span></a>`).join("");
  }

  /* Intro: layout D (design) shows the shorter design-portfolio text (introDesign in content.js)
     instead of the roles line, headline and statement. */
  function renderIntro() {
    const g = state.layout === "d" && Site.texts.introDesign;
    h.$("h1[data-text='headline']").textContent = g ? Site.texts.introDesign : h.t("headline");
    h.$("#roles").hidden = !!g;
    const contact = h.$("#intro-contact");
    contact.hidden = !(g && Site.texts.contactDesign);
    if (!contact.hidden) contact.innerHTML = h.rich(Site.texts.contactDesign);

    // CV blocks: "open" blocks start closed in the layouts listed in closedIn (content.js).
    // Only when the layout changes, so blocks a visitor opened stay open on redraws.
    if (renderIntro.layout !== state.layout) {
      renderIntro.layout = state.layout;
      document.querySelectorAll("#cv details").forEach(d => {
        d.open = d.dataset.open === "1" && !d.dataset.closedIn.split(" ").includes(state.layout);
      });
    }
    h.$("#statement").hidden = !!g;

    // The big image: layout D (design) can use its own (introImageDesign in content.js)
    const img = h.$("#intro-image"), alt = Site.texts.introImageDesign;
    if (img) {
      img.dataset.defaultSrc = img.dataset.defaultSrc || img.getAttribute("src");
      const useG = state.layout === "d" && alt && alt.src;
      img.src = useG ? alt.src : img.dataset.defaultSrc;
      img.alt = useG ? (alt.alt || "") : (Site.texts.heroImageAlt || "");
      img.classList.toggle("intro-image-wide", !!useG);
      if (useG && alt.full) img.dataset.full = alt.full; else delete img.dataset.full;
    }
  }

  /* Tag filter buttons above the Work view (hidden in layouts F, D and P). */
  function renderTagButtons(all) {
    const nav = h.$("#tag-filter");
    nav.hidden = ["f", "d", "p"].includes(state.layout);
    const count = t => t === "all" ? all.length : all.filter(p => (p.tags || []).includes(t)).length;
    const tags = ["all", ...Object.keys(Site.tags)].filter(t => count(t) > 0);
    nav.innerHTML = tags.map(t => `
      <a class="tag-button" href="#${t === "all" ? "work" : t}" data-tag="${t}" ${state.tag === t ? 'aria-current="true"' : ""}>
        ${h.escape(t === "all" ? h.t("ui.all") : Site.tags[t])}<span>${count(t)}</span></a>`).join("");
  }

  /* Layout switcher bar (only while testing — see config.js). */
  /* On filiphauer.com only the layouts in Site.config.publicLayouts open;
     on your computer (file or localhost) all of them do, for testing. */
  function layoutAllowed(key) {
    const onMyComputer = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
    return onMyComputer || (Site.config.publicLayouts || []).includes(key);
  }

  function renderSwitcher() {
    const bar = h.$("#layout-switcher");
    bar.hidden = !Site.config.showLayoutSwitcher;
    if (bar.hidden) return;
    const L = Site.config.layouts;
    bar.innerHTML = `
      <div class="switcher-inner">
        <span class="switcher-label">Layout</span>
        ${Object.keys(L).filter(layoutAllowed).map(k => `
          <a class="switcher-option" href="?layout=${k}" ${k === state.layout ? 'aria-current="true"' : ""}>
            <b>${k.toUpperCase()}</b> ${L[k].name}</a>`).join("")}
        <p class="switcher-note">${L[state.layout].note}</p>
      </div>`;
  }

  /* ----------------------------------------------------------- address */

  function route() {
    const id = decodeURIComponent(location.hash.slice(1));

    // A project id → open its popup (or expand it in layout A).
    const project = h.findProject(id);
    if (project && h.hasPopup(project)) {
      if (state.layout === "a" && project.level === "featured") {
        Site.popup.close();
        const details = document.getElementById("details-" + id);
        if (!details) { state.tag = "all"; render(); }
        document.getElementById("details-" + id).open = true;
        document.getElementById("card-" + id).scrollIntoView({ block: "start" });
      } else {
        const order = [...document.querySelectorAll("#work-view [id^='card-']")].map(el => el.id.slice(5));
        Site.popup.open(id, order);
      }
      return;
    }

    // A practice or tag id.
    const isPractice = Site.practices.some(s => s.id === id) || id === "studio";
    if ((state.layout === "f" || state.layout === "d") && isPractice && document.getElementById(id)) {
      Site.popup.close();
      document.getElementById(id)?.scrollIntoView({ block: "start" });
      return;
    }
    if (Site.tags[id]) {
      Site.popup.close();
      state.tag = id;
      render();
      h.$("#work").scrollIntoView({ block: "start" });
      return;
    }
    // #archive or an archive entry (#archive-…): unfold the list, then open the entry.
    if (id === "archive" || id.startsWith("archive-")) h.$("#archive-fold").open = true;
    const target = document.getElementById(id);
    if (target && target.tagName === "DETAILS") { target.open = true; target.scrollIntoView({ block: "start" }); }

    if (id === "work" && state.tag !== "all") { state.tag = "all"; render(); }
    Site.popup.close();
  }

  /* ----------------------------------------------------------- clicks */

  function setupClicks() {
    // Menu link "Archive" unfolds the list (also when the address already ends in #archive).
    document.addEventListener("click", ev => {
      if (ev.target.closest('a[href="#archive"]')) h.$("#archive-fold").open = true;
    });

    // Videos: replace the play button with the real player when clicked.
    document.addEventListener("click", ev => {
      const btn = ev.target.closest(".video[data-embed]");
      if (!btn) return;
      const frame = document.createElement("iframe");
      frame.src = btn.dataset.embed + (btn.dataset.embed.includes("?") ? "&" : "?") + "autoplay=1";
      frame.allow = "autoplay; fullscreen; picture-in-picture";
      frame.allowFullscreen = true;
      frame.title = btn.getAttribute("aria-label");
      const wrap = document.createElement("div");
      wrap.className = btn.className + " playing";
      wrap.style.cssText = btn.style.cssText;   // keeps an audio player's own height
      wrap.appendChild(frame);
      btn.replaceWith(wrap);
    });

    // Clicking the same project link twice: the address doesn't change, so open it directly.
    document.addEventListener("click", ev => {
      const a = ev.target.closest("a[data-open]");
      if (a && location.hash === "#" + a.dataset.open) { ev.preventDefault(); route(); }
    });

    // Layout C: hovering or focusing a row shows its preview.
    const preview = ev => {
      const row = ev.target.closest("[data-preview]");
      if (row) Site.layouts.showPreview(row.dataset.preview);
    };
    document.addEventListener("mouseover", preview);
    document.addEventListener("focusin", preview);
  }

  /* Phone menu: the ☰ button opens and closes the sidebar links (css/base.css). */
  function setupMenu() {
    const bar = h.$(".sidebar"), button = h.$("#menu-button");
    if (!button) return;
    button.hidden = false;   // index.html starts it hidden; from here the CSS decides (phones only)
    const setOpen = open => {
      bar.classList.toggle("menu-open", open);
      button.setAttribute("aria-expanded", String(open));
    };
    button.addEventListener("click", () => setOpen(!bar.classList.contains("menu-open")));
    h.$("#site-nav").addEventListener("click", ev => { if (ev.target.closest("a")) setOpen(false); });   // a link was chosen
    document.addEventListener("click", ev => { if (!bar.contains(ev.target)) setOpen(false); });        // tap outside
    document.addEventListener("keydown", ev => { if (ev.key === "Escape") setOpen(false); });
  }

  /* Highlights the current section(s) in the menu while scrolling ("Work" + "Critical games").
     Runs after every redraw, because the sections are redrawn too. */
  let navObserver;
  const inView = new Set();   // ids of the sections now in the middle of the screen
  function watchSections() {
    if (!navObserver) navObserver = new IntersectionObserver(entries => {
      entries.forEach(en => en.isIntersecting ? inView.add(en.target.id) : inView.delete(en.target.id));
      document.querySelectorAll(".sidebar nav a").forEach(a =>
        a.classList.toggle("active", inView.has(a.getAttribute("href").slice(1))));
    }, { rootMargin: "-40% 0px -55% 0px" });
    navObserver.disconnect();
    inView.clear();
    document.querySelectorAll(".sidebar nav a").forEach(a => {
      const section = document.getElementById(a.getAttribute("href").slice(1));
      if (section) navObserver.observe(section);
    });
  }

  /* ----------------------------------------------------------- start */

  function start() {
    // content.js failed to load (a typing mistake) → the red message explains; stop here.
    if (!Site.texts || !Site.projects) {
      const box = h.$("#content-error");
      if (box.hidden) { box.hidden = false; box.textContent = "content.js could not be loaded. Check the file for a typing mistake."; }
      return;
    }
    renderPageTexts();

    let fromAddress = new URLSearchParams(location.search).get("layout");
    if (fromAddress === "g") fromAddress = "d";   // old links: the design layout was "g" until Nov 2026
    if (fromAddress && Site.config.layouts[fromAddress] && layoutAllowed(fromAddress)) state.layout = fromAddress;

    render();
    Site.popup.setup();
    setupClicks();
    setupMenu();
    window.addEventListener("hashchange", route);
    route();
  }

  document.addEventListener("DOMContentLoaded", start);
})();
