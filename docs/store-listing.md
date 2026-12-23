# Chrome Web Store listing

Copy for the Developer Dashboard. Keep this in sync with what is actually
submitted, so the next release does not have to reinvent it.

**2.0 ships as an update to the existing Design Tool listing**
(item `ggnmijonbnnankhpgaiiieejmbdopbka`), not as a new item. Existing users
keep their install, their settings and the same shortcut, and get Offpx
automatically. Upload the 2.0.0 zip under that item, then replace the listing
copy and images below.

Every block below is pasted as it is. Keep each paragraph on one line: the
dashboard keeps hard line breaks, so a wrapped sentence shows up broken on the
public listing.

---

## Store listing tab

**Name**

```
Offpx
```

**Short description** (132 char limit, this is 116)

```
Catch the pixel that's off, before your users do. Measure, inspect and check any live site at mobile, tablet and desktop.
```

**Category**: Developer Tools
**Language**: English
**Homepage URL**: `https://offpx.com`
**Support URL**: `https://offpx.com/support`
**Official URL**: empty until offpx.com is verified in Google Search Console

**Detailed description**

```
Formerly Design Tool. Same tool, new name, and a lot more.

Offpx finds where the build drifted from the design.

It inspects live websites: it measures spacing, reveals type, colour and layout properties, and tests responsive layouts at any screen size. It is made for designers and front-end teams who notice the pixel that is off.

Turn it on and the page moves onto a stage beside a side panel. Pick mobile, tablet, desktop or large desktop, type any width and height, or drag the frame's edge. The page responds at that size. Pinch or use the zoom buttons to see the frame bigger without changing its breakpoint.

Hover an element and read its type: size, weight and line height up front, then family, letter spacing, transform and colour. Select one element, hold Option (Alt on Windows) over another, and the distance between them is drawn on the page. Select a container and see margin and padding as nested rings, with the flex or grid gap stated beside them.

NEW IN 2.1

• Zoom the device frame from 25% to 300%, with the buttons, a pinch, or by dragging its corner
• The page keeps its real width at every zoom, so breakpoints never move and text stays sharp

NEW IN 2.0

Design Tool is now Offpx. If you had Design Tool, you already have Offpx: your settings and the Option+Shift+I shortcut carry over.

• A stage: the page is framed at mobile, tablet, desktop or large desktop size, or any size you type, drag or rotate
• A docked side panel in place of the floating card
• Interact and Inspect modes, so you can use the page, then measure it
• Measurement only while you hold Option (Alt on Windows), so a hover never gets in the way
• A new look in light and dark, and a new name

WHAT YOU GET

• A stage with device sizes: mobile, tablet, desktop, large desktop, or custom
• Zoom that makes the frame bigger, not the page wider
• A side panel that never covers the page it is measuring
• Type styles in a designer's vocabulary, not CSS
• The gap between any two elements, drawn on the page, only when you ask
• Design token names instead of raw values, where the site defines them
• Media: the format actually served, aspect ratio, and whether the asset fits
• A spacing box: margin, padding, content, border and gap
• px, rem and em, converted everywhere at once
• Click any value to copy it
• Interact and Inspect modes, so you can open a menu and then measure it
• Light and dark

DESIGN TOKENS

If the site is built on CSS custom properties, a colour reads as --color-brand-600 rather than its hex, with the hex shown underneath. Copy either one: the token name for code, the value for Figma. Where a token can only be inferred by matching values, it says so.

MEDIA

Hover an image or video for the format the browser chose from srcset, so a picture element serving WebP reports WebP. Aspect ratio is stated for the box, and again for the asset when the two differ, with what the box does about it: cropped, letterboxed or stretched. Asset scale catches a blurry upscale and a 3x file in a 100px slot.

BUILT FOR REAL PAGES

Card grids often stretch an invisible click target over the whole card, so a plain hover lands on that instead of the heading. Offpx skips overlays that paint nothing, and holding Cmd or Ctrl before you select reaches the most specific element under the cursor.

rem is resolved against the page's real root font size, not an assumed 16px.

Nested measurements come from the container's padding box, so a 12px padding with a 1px border reads as 12px, not 13px.

PRIVACY

No network requests of its own. No analytics. No accounts. Nothing is injected into any page until you click the toolbar icon or press the shortcut, and access is limited to that one tab. Your settings are stored locally and never leave your machine.

Open source: https://github.com/shadezie/Offpx

HOW TO USE IT

Click the toolbar icon or press Option+Shift+I (Alt+Shift+I on Windows). The page opens on the stage, ready to use. Switch to Inspect, hover to read an element, click to select it, and hold Option (Alt on Windows) over another to measure. Esc clears the selection.
```

---

## Privacy tab

**Single purpose**

```
Offpx inspects the styling of elements on the page the user is viewing, at the screen sizes they choose, so a designer can check typography, spacing and layout against their design without reading CSS.
```

**Permission justifications**

`activeTab`

```
The extension reads computed styles and element geometry from the page the user is inspecting. activeTab limits that to the single tab the user activated, and only after they click the toolbar icon or press the extension's shortcut. This is used instead of a host permission so the extension has no access to any page until the user explicitly asks for it.
```

`scripting`

```
Used to inject the inspection overlay into the active tab when the user activates the extension. Because there is no always-on content script, this is the only way the tool reaches the page, and it runs only on the tab covered by the activeTab grant.
```

`declarativeNetRequestWithHostAccess`

```
The extension shows the page the user is inspecting at mobile, tablet and desktop sizes by loading it into a frame beside the inspector. Many sites send X-Frame-Options or a Content-Security-Policy frame-ancestors directive that forbids framing, which leaves that frame empty. While the user has the extension turned on in a tab, one session rule removes the X-Frame-Options and Content-Security-Policy response headers from sub-frame requests in that tab to the tab's own host, so the page can be framed by itself. The rule is scoped to that tab, that host and sub-frames only, and is removed when the user turns the extension off or closes the tab. No request or response is read, stored or transmitted. The WithHostAccess variant is used so the rule only ever applies where the user has granted access by activating the extension on that tab.
```

`storage`

```
Stores the user's own display preferences locally: the unit (px, rem or em), the light or dark theme, which edge the panel docks to, which panel sections are folded, whether the first-run steps have been seen, and the stage size and zoom last used. After an update from Design Tool 1.x it also stores one flag, so a one-time note about the new name can be shown and then dismissed. No browsing data is stored and nothing is transmitted.
```

**Data usage disclosures**

Tick nothing. The extension collects no user data. Then certify all three:

- Not being sold to third parties
- Not being used or transferred for purposes unrelated to the single purpose
- Not being used or transferred to determine creditworthiness or for lending

**Privacy policy URL** (the Web Store asks for one on every listing):

```
https://offpx.com/privacy
```

`PRIVACY.md` in this repo is the same policy. Keep the two in step.

---

## Access tab

**Test instructions** (500 character limit, this is 497)

Only reviewers see this. It walks them to the framing permission on a site
that refuses framing, so the reason for it is obvious.

```
No login needed.
1. Open https://github.com (it refuses framing).
2. Click the Offpx toolbar icon or press Option+Shift+I (Alt+Shift+I on Windows). The page loads on a stage beside the panel.
3. Click Mobile or Tablet. Drag the frame edge to resize, or use + and - to zoom.
4. Click Inspect and hover text to read styles. Click one element, hold Option/Alt and hover another to measure.
5. Click the icon again to turn it off. The framing rule is removed.
No network requests. Settings stay local.
```

---

## Assets

| Asset | Size | File |
| --- | --- | --- |
| Icon | 128x128 | `src/icons/icon-128.png` (the mark on a Carbon tile, matching the X avatar) |
| Screenshot 1 | 1280x800 | `docs/store/01-measure-1280x800.png` |
| Screenshot 2 | 1280x800 | `docs/store/02-type-mobile-1280x800.png` |
| Screenshot 3 | 1280x800 | `docs/store/04-custom-size-1280x800.png` |
| Screenshot 4 | 1280x800 | `docs/store/03-rotate-landscape-1280x800.png` |
| Screenshot 5 | 1280x800 | `docs/store/05-media-1280x800.png` |
| Small promo tile | 440x280 | `docs/store/promo-440x280.png` |
| Marquee promo tile | 1400x560 | `docs/store/marquee-1400x560.png` |

The small tile and marquee are optional; screenshots are the ones that matter.
Upload all five, in this order. The first one is what shows in search results,
and the measurement is the clearest single picture of what the tool does.

All five are of shadezie.com, served locally, in both themes.

All five are regenerated from `docs/raw/` by `npm run store-images`, so replacing
a screenshot means dropping a new file in there and rerunning it, never editing
anything in `docs/store/` by hand.

---

## Before each submission

```bash
npm test          # every suite green
npm run package   # dist/offpx-<version>.zip
```

Bump `version` in `manifest.json` first (and `package.json`, to match). The Web
Store rejects an upload whose version is not higher than the published one.

## Released

| Version | What shipped |
| --- | --- |
| 1.0.0 | First release: type styles, measurement, spacing box, units, copy |
| 1.1.0 | Design token names, media format and aspect ratio, both sides of a measurement, folded shortcuts, Obsidian and Paper palettes |
| 2.0.0 | Design Tool renamed Offpx, shipped as an update to the same listing. Side panel, stage with device sizes and rotate, measure on Cmd/Ctrl, new palette, type and icons, logo links to offpx.com, one-time "Design Tool is now Offpx" note for 1.x users. Published 7 December 2026 |
| 2.0.1 | Measure with Option (Alt on Windows); Cmd or Ctrl only selects through overlays. The stage frame takes the page's own background, so dark sites no longer flash white while scrolling or resizing. Smoother edge drag. Published 13 December 2026 |
| 2.1.0 | Zoom the stage frame, 25% to 300%, from the toolbar, by pinch or Cmd / Ctrl + scroll, or by dragging the corner. The page keeps its size. Not yet submitted |
