export function el(tag, className, textContent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined) node.textContent = textContent;
  return node;
}

export function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function copyToClipboard(text, feedbackBtn, originalLabel) {
  if (!navigator.clipboard) {
    feedbackBtn.textContent = 'Copy ready in preview';
    setTimeout(() => {
      feedbackBtn.textContent = originalLabel;
    }, 1800);
    return;
  }
  navigator.clipboard.writeText(text).then(() => {
    feedbackBtn.textContent = 'Copied';
    setTimeout(() => {
      feedbackBtn.textContent = originalLabel;
    }, 1800);
  });
}

export function setupHeaderAndNav() {
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-nav-drawer');

  const onScroll = () => {
    if (window.scrollY > 40) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
  };

  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('hashchange', onScroll);

  const desktopMq = window.matchMedia('(min-width: 769px)');
  desktopMq.addEventListener('change', (e) => {
    if (e.matches && !drawer.hidden) {
      toggle.setAttribute('aria-expanded', 'false');
      drawer.hidden = true;
      toggle.textContent = 'Menu';
    }
  });

  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    drawer.hidden = expanded;
    toggle.textContent = expanded ? 'Menu' : 'Close';
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', 'false');
      drawer.hidden = true;
      toggle.textContent = 'Menu';
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) {
      toggle.setAttribute('aria-expanded', 'false');
      drawer.hidden = true;
      toggle.textContent = 'Menu';
      toggle.focus();
    }
  });
}

export function setSelectedTab(tabs, activeTab) {
  tabs.forEach((t) => {
    t.setAttribute('aria-selected', t === activeTab ? 'true' : 'false');
  });
}

export function setupTabKeyboardNav(tablistEl, onActivate, panelEl) {
  const tabs = Array.from(tablistEl.querySelectorAll('[role="tab"]'));
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      activateTab(tab);
    });
    tab.addEventListener('keydown', (e) => {
      let nextIndex = null;
      if (e.key === 'ArrowRight') nextIndex = (idx + 1) % tabs.length;
      if (e.key === 'ArrowLeft') nextIndex = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') nextIndex = 0;
      if (e.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex !== null) {
        e.preventDefault();
        tabs[nextIndex].focus();
        activateTab(tabs[nextIndex]);
      }
    });
  });

  function activateTab(activeTab) {
    setSelectedTab(tabs, activeTab);
    if (panelEl && activeTab.id) {
      panelEl.setAttribute('aria-labelledby', activeTab.id);
    }
    if (typeof activeTab.scrollIntoView === 'function') {
      activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    onActivate(activeTab, tabs);
  }
}

export function mountPersonaSwitchers(containers, personas, activeId, onSelect) {
  const validContainers = containers.filter(Boolean);

  function syncActivePersonaUI(currentId) {
    validContainers.forEach((container) => {
      container.querySelectorAll('button[data-persona-id]').forEach((btn) => {
        const isActive = btn.dataset.personaId === currentId;
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    });
  }

  validContainers.forEach((container) => {
    container.innerHTML = '';
    const buttons = personas.map((p) => {
      const btn = el('button', 'persona-pill-btn', p.shortLabel);
      btn.type = 'button';
      btn.dataset.personaId = p.id;
      btn.setAttribute('aria-pressed', p.id === activeId ? 'true' : 'false');
      btn.addEventListener('click', () => {
        if (btn.dataset.personaId !== getPressedId(container)) {
          onSelect(p.id);
        }
      });
      container.appendChild(btn);
      return btn;
    });

    buttons.forEach((btn, idx) => {
      btn.addEventListener('keydown', (e) => {
        let nextIndex = null;
        if (e.key === 'ArrowRight') nextIndex = (idx + 1) % buttons.length;
        if (e.key === 'ArrowLeft') nextIndex = (idx - 1 + buttons.length) % buttons.length;
        if (e.key === 'Home') nextIndex = 0;
        if (e.key === 'End') nextIndex = buttons.length - 1;
        if (nextIndex !== null) {
          e.preventDefault();
          buttons[nextIndex].focus();
          onSelect(buttons[nextIndex].dataset.personaId);
        }
      });
    });
  });

  function getPressedId(container) {
    const activeBtn = container.querySelector('button[aria-pressed="true"]');
    return activeBtn ? activeBtn.dataset.personaId : null;
  }

  return syncActivePersonaUI;
}

const STAGE_NAV_LINKS = [
  { id: '101', href: 'stage-101.html', label: 'Stage 1: 101 Foundations' },
  { id: '201', href: 'stage-201.html', label: 'Stage 2: 201 Applied' },
  { id: '301', href: 'stage-301.html', label: 'Stage 3: 301 Mastery' },
];

export function renderSiteFooter({
  root = document.getElementById('site-footer'),
  currentStage = null,
  metaId = 'footer-meta',
  defaultMeta = 'Assertive Communication Curriculum: 101 Foundations, 201 Applied, 301 Mastery',
} = {}) {
  if (!root) return;

  const inner = el('div', 'container footer-inner');

  if (currentStage) {
    const cluster = el('div', 'brand-cluster');
    const brandLink = el('a', 'footer-brand', 'Stance');
    brandLink.href = 'index.html';
    brandLink.setAttribute('data-persona-link', '');
    cluster.appendChild(brandLink);

    STAGE_NAV_LINKS.filter((stage) => stage.id !== currentStage).forEach((stage) => {
      const link = el('a', 'roadmap-deep-link', stage.label);
      link.href = stage.href;
      link.setAttribute('data-persona-link', '');
      cluster.appendChild(link);
    });

    inner.appendChild(cluster);
  } else {
    inner.appendChild(el('span', 'footer-brand', 'Stance'));
  }

  const metaGroup = el('div', 'footer-meta-group');
  const meta = el('span', 'footer-meta', defaultMeta);
  meta.id = metaId;
  metaGroup.appendChild(meta);
  const trademarkLink = el('a', 'footer-trademark', 'By Son Vu');
  trademarkLink.href = 'https://www.linkedin.com/in/son-vu-hai-32226169/';
  trademarkLink.target = '_blank';
  trademarkLink.rel = 'noopener noreferrer';
  metaGroup.appendChild(trademarkLink);
  inner.appendChild(metaGroup);

  root.replaceChildren(inner);
}

export function syncPersonaLinks(personaId) {
  document.querySelectorAll('a[data-persona-link]').forEach((link) => {
    const rawHref = link.getAttribute('href');
    if (!rawHref) return;
    try {
      const url = new URL(rawHref, window.location.href);
      url.searchParams.set('persona', personaId);
      const filePart = url.pathname.split('/').pop() || 'index.html';
      link.setAttribute('href', `${filePart}${url.search}${url.hash}`);
    } catch {
      // Ignore malformed hrefs
    }
  });
}
