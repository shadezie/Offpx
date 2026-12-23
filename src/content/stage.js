/**
 * The stage: the page, framed at a chosen size, beside the panel.
 *
 * The same URL is loaded into a same-origin iframe and the inspector reads
 * that frame instead of the top window. An iframe has a real viewport of its
 * own, so media queries, vh units and container sizes all respond to the size
 * picked here. What it does not change is the user agent, touch input or
 * pixel density: this is a viewport, not a device.
 *
 * Framing is the page's to refuse. A site that sends X-Frame-Options: DENY or
 * frame-ancestors 'none' loads nothing readable, and the tool falls back to
 * inspecting the page in place, with the panel docked over it.
 */
(() => {
  const DT = (window.__offpx = window.__offpx || {});
  const { prefs, overlay } = DT;

  /**
   * Device classes, default size first. [width, height, name]
   *
   * The names and sizes follow Figma's frame presets, since that is the list a
   * designer already has in their head, plus a few common sizes it leaves out.
   * Several phones share a size; the list keeps them all, because people look
   * for the device by name.
   */
  const DEVICES = {
    mobile: {
      name: 'Mobile',
      sizes: [
        [390, 844, 'iPhone 13 & 14'],
        [466, 678, 'iPhone Duo, Closed'],
        [951, 669, 'iPhone Duo, Open'],
        [402, 874, 'iPhone 18 Pro'],
        [440, 956, 'iPhone 18 Pro Max'],
        [402, 874, 'iPhone 17'],
        [402, 874, 'iPhone 16 & 17 Pro'],
        [393, 852, 'iPhone 16'],
        [440, 956, 'iPhone 16 & 17 Pro Max'],
        [430, 932, 'iPhone 16 Plus'],
        [420, 912, 'iPhone Air'],
        [430, 932, 'iPhone 14 & 15 Pro Max'],
        [393, 852, 'iPhone 14 & 15 Pro'],
        [428, 926, 'iPhone 14 Plus'],
        [375, 812, 'iPhone 13 mini'],
        [414, 896, 'iPhone 11 Pro Max'],
        [375, 667, 'iPhone 8'],
        [320, 568, 'iPhone SE'],
        [412, 917, 'Android Compact'],
        [700, 840, 'Android Medium'],
        [360, 800, 'Android Large'],
        [360, 640, 'Android Small'],
      ],
    },
    tablet: {
      name: 'Tablet',
      sizes: [
        [768, 1024, 'iPad'],
        [744, 1133, 'iPad mini 8.3'],
        [820, 1180, 'iPad Air'],
        [834, 1194, 'iPad Pro 11"'],
        [1024, 1366, 'iPad Pro 12.9"'],
        [1440, 960, 'Surface Pro 8'],
        [1368, 912, 'Surface Pro 4'],
        [1280, 800, 'Android Expanded'],
      ],
    },
    desktop: {
      name: 'Desktop',
      sizes: [
        [1440, 900, 'Laptop'],
        [1280, 832, 'MacBook Air'],
        [1512, 982, 'MacBook Pro 14"'],
        [1728, 1117, 'MacBook Pro 16"'],
        [1440, 1024, 'Desktop'],
        [1500, 1000, 'Surface Book'],
        [1152, 700, 'MacBook'],
        [1280, 720, 'iMac'],
        [1366, 768, 'HD'],
      ],
    },
    large: { name: 'Large desktop', sizes: [[1920, 1080, 'Full HD'], [2560, 1440, 'QHD']] },
  };
  const MIN = 240;
  const MAX = 3840;
  /** What the zoom list offers, and what minus and plus step through. */
  const ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const ZOOM_MIN = ZOOMS[0];
  const ZOOM_MAX = ZOOMS[ZOOMS.length - 1];
  /** How long a frame gets to start answering at all. */
  const LOAD_TIMEOUT = 20000;

  const STROKE =
    'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const ICONS = {
    mobile: `<svg ${STROKE}><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></svg>`,
    tablet: `<svg ${STROKE}><rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="M11 18h2"/></svg>`,
    desktop: `<svg ${STROKE}><rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20h6M12 16.5V20"/></svg>`,
    large: `<svg ${STROKE}><rect x="1.5" y="5" width="21" height="11" rx="2"/><path d="M8 20h8M12 16v4"/></svg>`,
    minus: `<svg ${STROKE}><path d="M6 12h12"/></svg>`,
    plus: `<svg ${STROKE}><path d="M6 12h12M12 6v12"/></svg>`,
    rotate: `<svg ${STROKE}><rect x="8" y="8" width="8" height="13" rx="2"/><path d="M4 9a8 8 0 0 1 8-6h2M12 1l2 2-2 2"/></svg>`,
  };

  const BLOCKED =
    'This site does not allow device preview, so you are inspecting it in place at your window size.';
  const SLOW =
    'This page did not load into the stage in time, so you are inspecting it in place at your window size.';
  const NOT_WEB = 'Device sizes need a page served over http or https. Inspecting this one in place.';

  let nodes = null;
  let callbacks = null;
  // index is which named size in the class was picked. Several devices share
  // a size, so the dimensions alone cannot say which name to show.
  // zoom is the scale the user picked, or null for the automatic one.
  let size = { cls: 'fit', w: 0, h: 0, index: 0, zoom: null };
  /** The scale on screen now, and whether the frame outgrows the stage. */
  let shown = 1;
  let over = { x: false, y: false };
  let timer = 0;
  let poll = 0;
  // Interact is where the stage opens: the page works as usual until the user
  // asks to inspect it. Kept across navigations inside the frame.
  let interact = true;
  let currentDoc = null;
  let everLoaded = false;
  let pausedMedia = [];
  let priorOverflow = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(className, label, onClick, icon) {
    const node = el('button', className, icon ? null : label);
    node.type = 'button';
    if (icon) {
      // Static markup from the ICONS table above, never page content.
      node.innerHTML = icon;
      node.title = label;
      node.setAttribute('aria-label', label);
    }
    node.addEventListener('click', onClick);
    return node;
  }

  function clampSize(value, fallback) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) && n > 0 ? Math.max(MIN, Math.min(MAX, n)) : fallback;
  }

  /** The class a typed width belongs to, so the right icon lights up. */
  function classFor(width) {
    return width <= 560 ? 'mobile' : width <= 1100 ? 'tablet' : width <= 1700 ? 'desktop' : 'large';
  }

  function clampZoom(value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, n)) : null;
  }

  /**
   * Draw the frame bigger or smaller. The page inside keeps its size, so the
   * breakpoint does not move: only the picture of it does.
   * @param {number|null} next a scale, or null to go back to automatic
   */
  function setZoom(next) {
    if (!nodes) return;
    const { view } = nodes;
    // Hold the middle of what was on screen. A view still at its top stays
    // there, so zooming a phone does not jump past its header.
    const midX = (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth;
    const midY = (view.scrollTop + view.clientHeight / 2) / view.scrollHeight;
    const atTop = view.scrollTop === 0;
    size.zoom = next === null ? null : clampZoom(next);
    commit();
    view.scrollLeft = midX * view.scrollWidth - view.clientWidth / 2;
    view.scrollTop = atTop ? 0 : midY * view.scrollHeight - view.clientHeight / 2;
  }

  let pinch = null;

  /**
   * Pinch, or Cmd / Ctrl + scroll: zoom towards the pointer. A trackpad pinch
   * reaches the page as a wheel event with ctrlKey set, so both arrive here.
   * Heard on the stage and inside the frame, where it would otherwise zoom
   * the whole browser tab.
   */
  function onZoomWheel(event) {
    if (!nodes || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    event.stopPropagation();
    const pixels = event.deltaMode === 0 ? event.deltaY : event.deltaY * 16;
    // A pinch sends many small steps, a mouse wheel one of 100 or more.
    const factor = Math.exp(-Math.max(-20, Math.min(20, pixels)) * 0.01);
    let { clientX: x, clientY: y } = event;
    if (event.view && event.view !== window) {
      const box = nodes.frame.getBoundingClientRect();
      x = box.left + x * shown;
      y = box.top + y * shown;
    }
    if (pinch) {
      pinch = { ...pinch, factor: pinch.factor * factor, x, y };
      return;
    }
    pinch = { factor, x, y };
    requestAnimationFrame(() => {
      const move = pinch;
      pinch = null;
      if (!nodes || !move) return;
      const { view, frame } = nodes;
      const before = frame.getBoundingClientRect();
      const px = (move.x - before.left) / shown;
      const py = (move.y - before.top) / shown;
      size.zoom = clampZoom(shown * move.factor);
      commit();
      // Pan so the same point of the page is still under the pointer.
      const after = frame.getBoundingClientRect();
      view.scrollLeft += after.left + px * shown - move.x;
      view.scrollTop += after.top + py * shown - move.y;
    });
  }

  /** To the next stop in that direction, from wherever the zoom is now. */
  function stepZoom(direction) {
    const next = direction > 0
      ? ZOOMS.find((z) => z > shown + 0.005)
      : ZOOMS.findLast((z) => z < shown - 0.005);
    if (next) setZoom(next);
  }

  function choose(cls, index = 0) {
    // A zoom picked for a phone is far too much for a desktop. Another phone
    // keeps it; another class starts from automatic.
    if (cls !== size.cls) size.zoom = null;
    size.cls = cls;
    size.index = index;
    if (cls !== 'fit') [size.w, size.h] = DEVICES[cls].sizes[index];
    commit();
    // A small settle, so a new size reads as a change and not a glitch. It is
    // opacity and a 1.5% scale on the wrapper: the frame itself jumps straight
    // to its new size, because tweening the width would reflow the page at
    // every width in between.
    overlay.motion(nodes?.turn, 'settle');
  }

  function commit() {
    prefs.set('device', { ...size });
    layout();
  }

  /**
   * Size the frame and scale it.
   *
   * The iframe is always laid out at the true size and scaled with a
   * transform, so the page inside sees real pixels however small it is drawn.
   * Fit is the largest size the stage can show at 100%.
   *
   * Left alone, the scale is 100%, or less when the size does not fit. A zoom
   * the user picked wins over that, and a frame that outgrows the stage can
   * then be panned.
   */
  function layout() {
    if (!nodes) return;
    const { view, fit, frame, caption, list, width, height, rotate, deviceButtons } = nodes;
    const { zoomLabel, zoomList, zoomIn, zoomOut } = nodes;
    const isFit = size.cls === 'fit';
    // Room around the frame, and above it for the caption.
    // The outer size, which scrollbars do not change.
    const availW = Math.max(MIN, view.offsetWidth - 56);
    const availH = Math.max(MIN, view.offsetHeight - 84);
    if (isFit) {
      size.w = availW;
      size.h = availH;
    }
    const { w, h } = size;
    const auto = Math.min(1, availW / w, availH / h);
    const zoom = size.zoom ?? auto;
    shown = zoom;
    over = { x: Math.round(w * zoom) > Math.ceil(availW), y: Math.round(h * zoom) > Math.ceil(availH) };
    view.toggleAttribute('data-over', over.x || over.y);

    fit.style.width = `${Math.round(w * zoom)}px`;
    fit.style.height = `${Math.round(h * zoom)}px`;
    // The frame's 10px corner is scaled with it; the corner handle follows.
    fit.style.setProperty('--corner', `${10 * zoom}px`);
    frame.style.width = `${w}px`;
    frame.style.height = `${h}px`;
    frame.style.transform = zoom === 1 ? 'none' : `scale(${zoom})`;

    const percent = `${Math.round(zoom * 100)}%`;
    const sizes = isFit ? [] : DEVICES[size.cls].sizes;
    const fits = (entry) => !!entry && ((entry[0] === w && entry[1] === h) || (entry[0] === h && entry[1] === w));
    // The size that was picked, if the frame still has its dimensions.
    // Otherwise the first size that happens to match, or none.
    const match = fits(sizes[size.index]) ? size.index : sizes.findIndex(fits);
    list.textContent = '';
    sizes.forEach(([sw, sh, label], index) => {
      list.add(new Option(`${label} · ${sw} × ${sh}`, String(index), false, index === match));
    });
    if (isFit) list.add(new Option('Fit to window', 'fit', true, true));
    else if (match === -1) list.add(new Option('Custom', 'custom', true, true));
    list.disabled = isFit;
    // Closed, the control says which device. The dimensions are in the two
    // fields beside it, and in the list for choosing between devices.
    nodes.listLabel.textContent = isFit ? 'Fit to window' : match === -1 ? 'Custom' : sizes[match][2];
    nodes.listWrap.toggleAttribute('data-disabled', isFit);

    width.value = w;
    height.value = h;
    nodes.gripX.setAttribute('aria-valuenow', String(w));
    nodes.gripY.setAttribute('aria-valuenow', String(h));
    rotate.disabled = isFit;
    zoomLabel.textContent = percent;
    zoomList.textContent = '';
    zoomList.add(new Option(`Auto · ${Math.round(auto * 100)}%`, 'auto', false, size.zoom === null));
    const stop = size.zoom === null ? -1 : ZOOMS.findIndex((z) => Math.abs(z - zoom) < 0.005);
    ZOOMS.forEach((z, index) => zoomList.add(new Option(`${z * 100}%`, String(z), false, index === stop)));
    if (size.zoom !== null && stop === -1) zoomList.add(new Option(percent, 'custom', true, true));
    zoomOut.disabled = zoom <= ZOOM_MIN + 0.005;
    zoomIn.disabled = zoom >= ZOOM_MAX - 0.005;
    nodes.gripZ.setAttribute('aria-valuenow', String(Math.round(zoom * 100)));
    caption.textContent = '';
    caption.append(el('b', null, isFit ? 'Fit' : DEVICES[size.cls].name), ` · ${w} × ${h} · ${percent}`);
    for (const node of deviceButtons) node.setAttribute('aria-pressed', String(node.dataset.device === size.cls));
  }

  function toolbar() {
    const bar = el('div', 'tb');

    const modes = el('div', 'seg');
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'Mode');
    const setMode = (next) => {
      interact = next;
      inspectBtn.setAttribute('aria-pressed', String(!interact));
      interactBtn.setAttribute('aria-pressed', String(interact));
      callbacks.onMode(interact);
    };
    const inspectBtn = button('mode-inspect', 'Inspect', () => setMode(false));
    const interactBtn = button('mode-interact', 'Interact', () => setMode(true));
    inspectBtn.title = 'Hover and click to inspect';
    interactBtn.title = 'Use the page normally: open menus, follow links';
    inspectBtn.setAttribute('aria-pressed', String(!interact));
    interactBtn.setAttribute('aria-pressed', String(interact));
    modes.append(interactBtn, inspectBtn);

    const devices = el('div', 'seg dev');
    devices.setAttribute('role', 'group');
    devices.setAttribute('aria-label', 'Device');
    const deviceButtons = Object.keys(DEVICES).map((key) => {
      const node = button('', DEVICES[key].name, () => choose(key), ICONS[key]);
      node.dataset.device = key;
      return node;
    });
    const fitBtn = button('fit-btn', 'Fit', () => choose('fit'));
    fitBtn.dataset.device = 'fit';
    fitBtn.title = 'Fill the stage at 100%';
    deviceButtons.push(fitBtn);
    devices.append(...deviceButtons);

    // A native list, for its keyboard and platform behaviour, laid invisibly
    // over a label of our own. A select always shows its selected option's
    // full text, and the closed control should only name the device.
    const listWrap = el('span', 'field pick');
    const listLabel = el('span', 'pick-label');
    const list = el('select', 'size-list');
    list.setAttribute('aria-label', 'Size');
    listWrap.append(listLabel, list);
    list.addEventListener('change', () => {
      if (list.value !== 'custom' && list.value !== 'fit') choose(size.cls, Number(list.value));
    });

    const dims = el('span', 'wh');
    const makeField = (key, label) => {
      const input = el('input', `field size-${key}`);
      input.type = 'number';
      input.min = String(MIN);
      input.max = String(MAX);
      input.setAttribute('aria-label', label);
      input.addEventListener('change', () => {
        const next = clampSize(input.value, size[key]);
        // Typing a size from Fit means "I want this size", so leave Fit.
        if (size.cls === 'fit') size.cls = classFor(key === 'w' ? next : size.w);
        size[key] = next;
        commit();
      });
      return input;
    };
    const width = makeField('w', 'Width');
    const height = makeField('h', 'Height');
    dims.append(width, '×', height);

    const rotate = button('ibtn rotate', 'Rotate', () => {
      [size.w, size.h] = [size.h, size.w];
      commit();
      // The frame is already in its new orientation. Turned back a quarter it
      // has exactly the outline it had a moment ago, so playing that turn
      // forward reads as the device being rotated in the hand.
      //
      // The caption and the handles belong to the frame's edges, and those
      // edges are mid-air for the length of the turn. Left where they were,
      // they sat on empty canvas beside a spinning frame. They step out for
      // the turn and come back once it has landed.
      const stageNode = nodes?.stage;
      const turning = overlay.motion(nodes?.turn, 'turn');
      if (turning && stageNode) {
        stageNode.setAttribute('data-turning', '');
        turning.finished.catch(() => {}).then(() => stageNode.removeAttribute('data-turning'));
      }
    }, ICONS.rotate);

    const zoom = el('div', 'zoom');
    zoom.setAttribute('role', 'group');
    zoom.setAttribute('aria-label', 'Zoom');
    const zoomOut = button('ibtn zoom-out', 'Zoom out', () => stepZoom(-1), ICONS.minus);
    const zoomIn = button('ibtn zoom-in', 'Zoom in', () => stepZoom(1), ICONS.plus);
    // The same invisible native list as the size, over a label of our own.
    const zoomWrap = el('span', 'zoom-pick');
    zoomWrap.title = 'Zoom the frame. The page keeps its size.';
    const zoomLabel = el('span', 'zoom-label');
    const zoomList = el('select', 'zoom-list');
    zoomList.setAttribute('aria-label', 'Zoom level');
    zoomList.addEventListener('change', () => {
      if (zoomList.value !== 'custom') setZoom(zoomList.value === 'auto' ? null : Number(zoomList.value));
    });
    zoomWrap.append(zoomLabel, zoomList);
    zoom.append(zoomOut, zoomWrap, zoomIn);

    // Three columns: the name at the left edge, the controls centred in the
    // stage, the zoom at the right edge.
    const brand = el('a', 'tb-brand');
    brand.href = 'https://offpx.com';
    brand.target = '_blank';
    brand.rel = 'noopener noreferrer';
    brand.title = 'Open offpx.com';
    // Static markup from the brand kit (src/ui/logo.js), never page content.
    brand.innerHTML = DT.LOGO;
    const mid = el('div', 'tb-mid');
    mid.append(modes, devices, listWrap, dims, rotate);
    bar.append(brand, mid, zoom);
    return { bar, list, listWrap, listLabel, width, height, rotate, zoomLabel, zoomList, zoomIn, zoomOut, deviceButtons };
  }

  /**
   * A desktop scrollbar takes about 15px out of the frame, so a 390px frame
   * lays the page out at 375. Phones draw theirs over the content. Hiding it
   * gives the page the width the toolbar says it has; the wheel and trackpad
   * still scroll.
   */
  function hideScrollbar(doc) {
    try {
      const style = doc.createElement('style');
      style.id = 'offpx-frame';
      style.textContent =
        'html{scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}';
      (doc.head || doc.documentElement).appendChild(style);
    } catch {
      // A document that will not take a style element keeps its scrollbar.
    }
  }

  /**
   * Paint the frame in the page's own background colour.
   *
   * Whatever the browser has not drawn yet shows the frame behind the page:
   * the part of a scaled page scrolled into view before it is painted, and
   * the page while it lays itself out again on every step of an edge drag.
   * A fixed white made that a white flash on dark sites, for one frame:
   * plain to see on a 120Hz screen, invisible in a screen share. In the
   * page's colour, it never shows. Pages that switch theme are followed.
   */
  let backgroundWatch = null;

  function matchBackground(doc, win) {
    backgroundWatch?.();
    backgroundWatch = null;
    const read = () => {
      if (!nodes) return;
      try {
        const clear = (c) => !c || c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c);
        let colour = win.getComputedStyle(doc.documentElement).backgroundColor;
        if (clear(colour) && doc.body) colour = win.getComputedStyle(doc.body).backgroundColor;
        if (clear(colour)) {
          // No colour set: the browser paints its own canvas, white unless
          // the page asks for a dark scheme.
          const scheme = win.getComputedStyle(doc.documentElement).colorScheme || '';
          const dark = /dark/.test(scheme) && (!/light/.test(scheme) || win.matchMedia('(prefers-color-scheme: dark)').matches);
          colour = dark ? '#121212' : '#fff';
        }
        nodes.frame.style.backgroundColor = colour;
      } catch {
        // Keep the last colour.
      }
    };
    let queued = 0;
    const later = () => {
      if (queued) return;
      queued = win.requestAnimationFrame(() => {
        queued = 0;
        read();
      });
    };
    read();
    try {
      const observer = new win.MutationObserver(later);
      const watchAttrs = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode'] };
      observer.observe(doc.documentElement, watchAttrs);
      if (doc.body) observer.observe(doc.body, watchAttrs);
      // A theme switch often fades its background: read again when it lands.
      doc.addEventListener('transitionend', later, true);
      const scheme = win.matchMedia('(prefers-color-scheme: dark)');
      scheme.addEventListener('change', later);
      backgroundWatch = () => {
        observer.disconnect();
        doc.removeEventListener('transitionend', later, true);
        scheme.removeEventListener('change', later);
      };
    } catch {
      // A page we cannot observe keeps the colour it had on arrival.
    }
  }

  /**
   * A handle on the frame's edge: drag to set that dimension, the way
   * DevTools does it. One on the right edge for width, one on the bottom for
   * height.
   *
   * The frame is centred on both axes, so an edge moves half as far as the
   * dimension changes: the size takes twice the pointer's travel, divided by
   * the zoom, and the handle stays under the cursor. Pointer capture keeps the
   * drag alive over the iframe, which would otherwise swallow every move.
   *
   * Zoomed past the stage's edge the frame is no longer centred on that axis:
   * its start stays put and the edge moves the full distance.
   * @param {'w'|'h'} key
   */
  function resizeGrip(key) {
    const wide = key === 'w';
    const grip = el('div', wide ? 'grip grip-x' : 'grip grip-y');
    grip.title = 'Drag to resize';
    grip.tabIndex = 0;
    grip.setAttribute('role', 'separator');
    grip.setAttribute('aria-orientation', wide ? 'vertical' : 'horizontal');
    grip.setAttribute('aria-label', wide ? 'Frame width' : 'Frame height');
    let from = null;

    const setSize = (next) => {
      const value = clampSize(next, size[key]);
      if (value === size[key]) return;
      // Dragging from Fit means "I want this size", so leave Fit.
      if (size.cls === 'fit') size.cls = classFor(wide ? value : size.w);
      size[key] = value;
      layout();
    };

    grip.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const box = nodes.frame.getBoundingClientRect();
      from = {
        at: wide ? event.clientX : event.clientY,
        size: size[key],
        zoom: box.width / nodes.frame.offsetWidth || 1,
        gain: (wide ? over.x : over.y) ? 1 : 2,
      };
      try {
        grip.setPointerCapture(event.pointerId);
      } catch {
        // Without capture the drag ends when the pointer crosses the frame.
      }
      nodes.stage.setAttribute('data-dragging', key);
    });
    // A high-rate mouse sends several moves per screen refresh, and each one
    // made the page lay itself out again. One resize per frame is all that
    // can be seen.
    let wanted = null;
    let frame = 0;
    grip.addEventListener('pointermove', (event) => {
      if (!from) return;
      const travel = (wide ? event.clientX : event.clientY) - from.at;
      wanted = from.size + (travel * from.gain) / from.zoom;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (wanted !== null) setSize(wanted);
      });
    });
    const end = () => {
      if (!from) return;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (wanted !== null) setSize(wanted);
      }
      wanted = null;
      from = null;
      nodes?.stage.removeAttribute('data-dragging');
      prefs.set('device', { ...size });
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('lostpointercapture', end);

    grip.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 50 : 10;
      const more = wide ? 'ArrowRight' : 'ArrowDown';
      const less = wide ? 'ArrowLeft' : 'ArrowUp';
      if (event.key === more) setSize(size[key] + step);
      else if (event.key === less) setSize(size[key] - step);
      else return;
      event.preventDefault();
      prefs.set('device', { ...size });
    });
    return grip;
  }

  /**
   * The corner: drag to zoom. The edges change the page's size; the corner
   * changes only how big it is drawn, along the frame's own diagonal.
   */
  function zoomGrip() {
    const grip = el('div', 'grip grip-z');
    grip.title = 'Drag to zoom';
    grip.tabIndex = 0;
    grip.setAttribute('role', 'slider');
    grip.setAttribute('aria-label', 'Frame zoom');
    grip.setAttribute('aria-valuemin', String(ZOOM_MIN * 100));
    grip.setAttribute('aria-valuemax', String(ZOOM_MAX * 100));
    let from = null;
    let wanted = null;
    let queued = 0;

    const apply = () => {
      queued = 0;
      if (wanted === null || !nodes) return;
      // Whole percents, and a soft catch at 100%.
      const z = clampZoom(Math.round(wanted * 100) / 100);
      size.zoom = Math.abs(z - 1) < 0.02 ? 1 : z;
      layout();
    };

    grip.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      from = { x: event.clientX, y: event.clientY, w: size.w * shown, h: size.h * shown, zoom: shown, over: { ...over } };
      try {
        grip.setPointerCapture(event.pointerId);
      } catch {
        // Without capture the drag ends when the pointer crosses the frame.
      }
      nodes.stage.setAttribute('data-dragging', 'z');
    });
    grip.addEventListener('pointermove', (event) => {
      if (!from) return;
      const dx = (event.clientX - from.x) * (from.over.x ? 1 : 2);
      const dy = (event.clientY - from.y) * (from.over.y ? 1 : 2);
      const { w, h } = from;
      wanted = Math.max(ZOOM_MIN, from.zoom * (((w + dx) * w + (h + dy) * h) / (w * w + h * h)));
      if (!queued) queued = requestAnimationFrame(apply);
    });
    const end = () => {
      if (!from) return;
      if (queued) {
        cancelAnimationFrame(queued);
        apply();
      }
      wanted = null;
      from = null;
      nodes?.stage.removeAttribute('data-dragging');
      prefs.set('device', { ...size });
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('lostpointercapture', end);
    grip.addEventListener('dblclick', () => setZoom(null));

    grip.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') stepZoom(1);
      else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') stepZoom(-1);
      else return;
      event.preventDefault();
    });
    return grip;
  }

  /** The page under the stage keeps running. Quiet it while it is covered. */
  function quietOriginal() {
    priorOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    pausedMedia = [];
    for (const media of document.querySelectorAll('video, audio')) {
      if (media.paused) continue;
      try {
        media.pause();
        pausedMedia.push(media);
      } catch {
        // A player that refuses to pause is not worth failing over.
      }
    }
  }

  function restoreOriginal() {
    if (priorOverflow !== null) document.documentElement.style.overflow = priorOverflow;
    priorOverflow = null;
    for (const media of pausedMedia) media.play?.().catch(() => {});
    pausedMedia = [];
  }

  function teardown() {
    clearTimeout(timer);
    clearInterval(poll);
    timer = 0;
    poll = 0;
    currentDoc = null;
    backgroundWatch?.();
    backgroundWatch = null;
    window.removeEventListener('resize', layout);
    if (nodes) {
      nodes.stage.remove();
      restoreOriginal();
      overlay.setMode('inplace');
    }
    nodes = null;
  }

  /** Give up on the frame and hand the top window back to the inspector. */
  function fallBack(notice) {
    teardown();
    callbacks?.onTarget(window, document, { notice, framed: false, interact: false });
  }

  /**
   * What the frame holds right now.
   *
   * - A refused frame holds an error page from another origin: asking for its
   *   document throws or hands back nothing.
   * - A frame that has not got a response yet still holds about:blank.
   * - Anything else is the page.
   * @returns {Document|'refused'|'pending'}
   */
  function frameState() {
    let doc = null;
    try {
      doc = nodes.frame.contentDocument;
    } catch {
      doc = null;
    }
    if (!doc) return 'refused';
    if (doc.body && /^https?:$/.test(doc.location?.protocol || '')) return doc;
    return 'pending';
  }

  /** Hand a document to the inspector, once per document. */
  function adopt(doc) {
    if (doc === currentDoc) return;
    currentDoc = doc;
    clearTimeout(timer);
    clearInterval(poll);
    const win = nodes.frame.contentWindow;
    if (!everLoaded) {
      everLoaded = true;
      // Pick up where the original page was scrolled to.
      try {
        win.scrollTo(0, window.scrollY);
      } catch {
        // Not worth more than a try.
      }
    }
    win.addEventListener('resize', () => callbacks?.onResize());
    win.addEventListener('wheel', onZoomWheel, { capture: true, passive: false });
    hideScrollbar(doc);
    matchBackground(doc, win);
    nodes.stage.removeAttribute('data-loading');
    callbacks.onTarget(win, doc, { notice: null, framed: true, interact });
  }

  /**
   * Watch for the page rather than wait for its load event.
   *
   * `load` waits for every image, video and font. On a media-heavy page that
   * can take longer than any sensible timeout, and the stage used to give up
   * and report the site as refusing to be framed when it was only slow. The
   * document is readable long before that, so it is taken as soon as it
   * exists, and a refusal is recognised as soon as it happens.
   */
  function watch() {
    if (!nodes) return;
    const state = frameState();
    if (state === 'refused') fallBack(BLOCKED);
    else if (state !== 'pending') adopt(state);
  }

  /**
   * Fires when a document finishes loading, including every later navigation
   * inside the frame, which is what lets Interact mode follow a link.
   */
  function onLoad() {
    if (!nodes) return;
    const state = frameState();
    // Finished loading and still not a web page: refused, or a dead end.
    if (state === 'refused' || state === 'pending') {
      fallBack(BLOCKED);
      return;
    }
    adopt(state);
    // Stylesheets that arrived after the document was adopted may define
    // tokens the first pass could not see.
    callbacks?.onResize();
  }

  DT.stage = {
    get active() {
      return nodes !== null;
    },

    /**
     * Frame the page, or report that it has to be inspected in place.
     * @param {{onTarget:Function, onResize:Function, onMode:Function}} cb
     *   onTarget(win, doc, {notice, framed}) fires once there is something to
     *   inspect, and again whenever the frame navigates.
     */
    open(cb) {
      callbacks = cb;
      everLoaded = false;
      interact = true;

      if (!/^https?:$/.test(location.protocol)) {
        fallBack(NOT_WEB);
        return;
      }

      const stored = prefs.get('device');
      size = stored?.cls && (stored.cls === 'fit' || DEVICES[stored.cls])
        ? { cls: stored.cls, w: clampSize(stored.w, 390), h: clampSize(stored.h, 844), index: Number(stored.index) || 0, zoom: clampZoom(stored.zoom) }
        : { cls: 'fit', w: 0, h: 0, index: 0, zoom: null };

      const stage = el('div', 'stage');
      stage.setAttribute('data-loading', '');
      const controls = toolbar();
      const view = el('div', 'view');
      const fit = el('div', 'fit');
      const caption = el('div', 'caption');
      const frame = el('iframe', 'frame');
      frame.title = 'The page being inspected';
      // Before it is attached: a frame attached with no src loads about:blank
      // first, and that load event looks exactly like a refusal.
      frame.src = location.href;
      frame.addEventListener('load', onLoad);
      // Rotation and the settle animate this wrapper, never the iframe: the
      // iframe's own transform is its zoom.
      const turn = el('div', 'turn');
      turn.appendChild(frame);
      const gripX = resizeGrip('w');
      const gripY = resizeGrip('h');
      const gripZ = zoomGrip();
      fit.append(caption, turn, gripX, gripY, gripZ);
      view.appendChild(fit);
      stage.append(controls.bar, view);
      stage.addEventListener('wheel', onZoomWheel, { passive: false });

      nodes = { stage, view, fit, frame, caption, turn, gripX, gripY, gripZ, ...controls };
      overlay.setMode('arena');
      quietOriginal();
      overlay.layer.insertBefore(stage, overlay.panel);
      layout();
      window.addEventListener('resize', layout);

      timer = setTimeout(() => fallBack(SLOW), LOAD_TIMEOUT);
      poll = setInterval(watch, 100);
    },

    close() {
      teardown();
      callbacks = null;
    },
  };
})();
