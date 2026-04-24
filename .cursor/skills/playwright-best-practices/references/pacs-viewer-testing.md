# PACS Viewer Testing — Three-Layer Coverage Strategy

## Table of Contents

1. [The Three Layers](#the-three-layers)
2. [Visual Layer — Pixel Comparison](#visual-layer--pixel-comparison)
3. [Functional Layer — White-Box Assertions](#functional-layer--white-box-assertions)
4. [Performance Layer — Timing Thresholds](#performance-layer--timing-thresholds)
5. [Cornerstone.js Interaction Patterns](#cornerstonejs-interaction-patterns)
6. [Study Ownership & Test Data](#study-ownership--test-data)
7. [Anti-Patterns & Gotchas](#anti-patterns--gotchas)
8. [Blind Spots](#blind-spots)

---

## The Three Layers

Every PACS viewer E2E test should cover one or more of these orthogonal layers:

| Layer | Question it answers | Tool | Example bug it catches |
|-------|-------------------|------|----------------------|
| **Visual** | Does it look correct? | Pixelmatch / `toHaveScreenshot()` | WW/WC broken, LUT inverted, overlay moved, toolbar disappeared |
| **Functional** | Are the internal values correct? | White-box assertions via `page.evaluate()` | Measurement in px vs world coords, broken calibration |
| **Performance** | Does it complete in acceptable time? | `performance.now()` + thresholds | Slow rendering, memory leaks, degraded scroll |

These layers are **orthogonal** — all three failure combinations are possible:
- Looks correct + correct values + **takes 10s** → only performance catches it
- Looks wrong + correct values + fast → only visual catches it
- Looks correct + wrong values + fast → only functional catches it

### Test Layer Tags (Mandatory)

Every `test.describe` block **must** include a tag identifying its layer:

| Layer | Tag | Example |
|-------|-----|---------|
| Visual | `@visual` | `test.describe('@viewer @visual WW/WC visual regression', ...)` |
| Functional | `@functional` | `test.describe('@viewer @functional WW/WC functional tests', ...)` |
| Performance | `@performance` | `test.describe('@viewer @performance WW/WC performance tests', ...)` |

This enables filtering by layer:

```bash
npx playwright test -g "@visual"
npx playwright test -g "@functional"
npx playwright test -g "@performance"
npx playwright test -g "@viewer"          # all viewer tests, all layers
npx playwright test -g "@viewer.*@visual" # viewer visual only
```

---

## Visual Layer — Pixel Comparison

Compares screenshots pixel by pixel. Uses the YIQ color space which weights luminance over chrominance — ideal for grayscale DICOM images.

### Two Modalities

| Modality | How it works | When to use |
|----------|-------------|-------------|
| **Dynamic** (within-test) | Capture before/after in the same test run, compare with pixelmatch | DICOM canvas — rendering may vary between environments |
| **Golden image** (`toHaveScreenshot`) | Compare against a baseline committed in the repo | HTML elements (overlays, toolbars) — deterministic across environments |

### Screenshot Targets

The tool is the same (pixelmatch compares pixels); what changes is the element you screenshot:

| Target | What it validates | Example |
|--------|-----------------|---------|
| `canvas.screenshot()` | DICOM rendering | WW/WC, LUT, pan/zoom |
| `overlay.screenshot()` | HTML elements over the viewer | MPR controls, AI indicator, laterality |
| `toolbar.screenshot()` | Toolbar area | Visible buttons, active state |
| `page.screenshot()` | Everything together | General layout (more prone to false positives) |

### Pixelmatch Configuration for PACS

| Parameter | Value | Reason |
|-----------|-------|--------|
| `threshold` | `0.05` | Strict enough to detect subtle contrast changes, lenient enough to ignore anti-aliasing |
| `includeAA` | `false` | Ignores text/vector smoothing differences between environments |
| `alpha` | `0.2` | In the diff image, dims the background so errors stand out while keeping anatomical context |

### Pixelmatch Helper

```typescript
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

export interface PixelmatchResult {
  mismatchCount: number;
  totalPixels: number;
  mismatchRatio: number;
  diffBuffer: Buffer;
}

export function compareScreenshots(
  expected: Buffer,
  actual: Buffer,
  opts: { threshold?: number; includeAA?: boolean; alpha?: number } = {},
): PixelmatchResult {
  const imgExpected = PNG.sync.read(expected);
  const imgActual = PNG.sync.read(actual);

  if (imgExpected.width !== imgActual.width || imgExpected.height !== imgActual.height) {
    throw new Error(
      `Image size mismatch: expected ${imgExpected.width}x${imgExpected.height}, ` +
        `got ${imgActual.width}x${imgActual.height}`,
    );
  }

  const { width, height } = imgExpected;
  const diff = new PNG({ width, height });

  const mismatchCount = pixelmatch(imgExpected.data, imgActual.data, diff.data, width, height, {
    threshold: opts.threshold ?? 0.05,
    includeAA: opts.includeAA ?? false,
    alpha: opts.alpha ?? 0.2,
  });

  const totalPixels = width * height;

  return {
    mismatchCount,
    totalPixels,
    mismatchRatio: totalPixels > 0 ? mismatchCount / totalPixels : 0,
    diffBuffer: PNG.sync.write(diff),
  };
}
```

### Dynamic Comparison Pattern (WW/WC Round-Trip)

```typescript
test('round-trip: bone preset changes the image and reset restores it', async ({ page }, testInfo) => {
  const canvas = await waitForViewerCanvasReady(page);

  // 1. Capture original state
  const originalVoi = await getViewportVoi(page);
  const originalScreenshot = await canvas.screenshot();

  // 2. Apply bone preset via API
  await setViewportVoiAndWaitForRender(page, { windowWidth: 2000, windowCenter: 500 });

  const boneScreenshot = await canvas.screenshot();

  // 3. Assert image CHANGED
  const changeDiff = compareScreenshots(originalScreenshot, boneScreenshot);
  await testInfo.attach('diff-original-vs-bone', { contentType: 'image/png', body: changeDiff.diffBuffer });
  expect(changeDiff.mismatchRatio).toBeGreaterThan(0.05);

  // 4. Reset to original
  await setViewportVoiAndWaitForRender(page, originalVoi);
  const resetScreenshot = await canvas.screenshot();

  // 5. Assert image RESTORED
  const resetDiff = compareScreenshots(originalScreenshot, resetScreenshot);
  await testInfo.attach('diff-original-vs-reset', { contentType: 'image/png', body: resetDiff.diffBuffer });
  expect(resetDiff.mismatchRatio).toBeLessThan(0.001);
});
```

### Golden Image Pattern (Overlay/Toolbar)

```typescript
test('overlay positions controls on the correct side', async ({ page }) => {
  const overlay = page.locator('[data-testid="viewport-corner-overlay"]');

  // First run: generates baseline (run with --update-snapshots)
  // Subsequent runs: compares against committed baseline
  await expect(overlay).toHaveScreenshot('overlay-laterality-L.png', {
    maxDiffPixelRatio: 0.005,
  });
});
```

**Golden image lifecycle:**
1. First run with `--update-snapshots` → generates baseline
2. Commit baseline to repo with the test
3. Subsequent runs compare current state against golden
4. If different → test fails
5. If change is intentional → developer runs `--update-snapshots`, reviews, commits

**Recommendation:** golden images only for small locators (overlays, toolbars), NOT full page. A locator screenshot weighs ~5-30 KB.

---

## Functional Layer — White-Box Assertions

Reads data directly from the Cornerstone/cornerstoneTools API via `page.evaluate()`. Does not compare images — compares **numbers and states**.

### Cross-State Invariant Pattern

The most powerful pattern: a property that must hold true across transformations.

```typescript
// INVARIANT: measurement in mm does not change with zoom/pan/WW/WC
const baseline = await getMeasurementValue(page);

await zoomCanvas(page, canvas, 2.0);
expect(await getMeasurementValue(page)).toBeCloseTo(baseline, 1);

await panCanvas(page, canvas, 100, 50);
expect(await getMeasurementValue(page)).toBeCloseTo(baseline, 1);

await dragWindowLevel(page, canvas);
expect(await getMeasurementValue(page)).toBeCloseTo(baseline, 1);
```

This pattern catches coordinate system bugs (px vs world) on the first transformation.

### Multi-Resolution Invariant

Catches bugs where values depend on canvas size (e.g., measurements in pixels instead of world coordinates):

```typescript
for (const size of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
  await page.setViewportSize(size);
  await waitForRender(page);
  // Measurement value in mm must be identical at both resolutions
  expect(await getMeasurementValue(page)).toBeCloseTo(expectedMm, 1);
}
```

### VOI White-Box Verification

```typescript
// Verify the internal values match what was requested
const boneVoi = await getViewportVoi(page);
expect(boneVoi.windowWidth).toBeCloseTo(2000, 0);
expect(boneVoi.windowCenter).toBeCloseTo(500, 0);
```

---

## Performance Layer — Timing Thresholds

Neither visual nor functional layers catch this: **the result is correct, but takes 10 seconds instead of 500ms**. In a PACS viewer this is critical — a radiologist scrolls 500 CT slices and needs fluidity.

### Single Operation Timing

```typescript
// Measure rendering time after applying WW/WC
const start = await page.evaluate(() => performance.now());
await setViewportVoiAndWaitForRender(page, { windowWidth: 2000, windowCenter: 500 });
const elapsed = await page.evaluate((s) => performance.now() - s, start);

expect(elapsed).toBeLessThan(500); // Must render in under 500ms
```

### Scroll Throughput

```typescript
// Scroll through 50 images and measure total time
const scrollStart = await page.evaluate(() => performance.now());
for (let i = 0; i < 50; i++) {
  await page.keyboard.press('ArrowDown');
}
await waitForRender(page);
const scrollElapsed = await page.evaluate((s) => performance.now() - s, scrollStart);

// 50 images in under 5 seconds = at least 10fps effective
expect(scrollElapsed).toBeLessThan(5000);
```

### Threshold Recommendations

Start with generous thresholds and tighten over time. Better to catch gross regressions (10x slower) than generate false positives from normal CI variance.

| Operation | Suggested initial threshold |
|-----------|-----------------------------|
| WW/WC apply + render | < 500ms |
| Single image scroll | < 100ms |
| 50-image scroll burst | < 5000ms |
| Study initial load | < 10000ms |

---

## Cornerstone.js Interaction Patterns

### Global Exposure

Cornerstone is exposed on `window` at app init:

```typescript
// In the browser context (page.evaluate)
const cs = (window as Window & { cornerstone?: CornerstoneLike }).cornerstone;
const csTools = (window as Window & { cornerstoneTools?: any }).cornerstoneTools;
```

### Selectors

```
#viewport-element-0          ← app wrapper (Zustand-indexed)
  └── div.viewport-element   ← enabled element (react-cornerstone-viewport)
        └── canvas            ← actual canvas where pixels land
```

- **For `canvas.screenshot()`**: use `page.locator('[id^="viewport-element-"] canvas').first()`
- **For `cornerstone.getViewport()`**: use `document.querySelector('.viewport-element')`

### Reading VOI

```typescript
const getViewportVoi = async (page: Page): Promise<VoiSnapshot> => {
  const voi = await page.evaluate(() => {
    const host = document.querySelector('.viewport-element');
    const cs = (window as any).cornerstone;
    if (!host || !cs) return null;

    const ee = cs.getEnabledElement(host);
    if (!ee?.image?.imageId) return null;

    const vp = cs.getViewport(host);
    const ww = vp?.voi?.windowWidth;
    const wc = vp?.voi?.windowCenter;
    if (!Number.isFinite(ww) || !Number.isFinite(wc)) return null;

    return { windowWidth: Number(ww), windowCenter: Number(wc) };
  });

  if (!voi) throw new Error('Unable to resolve viewport VOI from Cornerstone.');
  return voi;
};
```

### Setting VOI + Waiting for Render (Race-Condition-Safe)

**Critical:** `cornerstone.setViewport()` does NOT trigger a render. You must call `cornerstone.updateImage()` after it. And the render listener must be registered BEFORE triggering the update.

```typescript
const setViewportVoiAndWaitForRender = async (page: Page, voi: VoiSnapshot): Promise<void> => {
  await page.evaluate(
    ({ ww, wc }) => {
      return new Promise<void>((resolve, reject) => {
        const host = document.querySelector('.viewport-element');
        const cs = (window as any).cornerstone;
        if (!host || !cs) return reject(new Error('Cornerstone not available'));

        const vp = cs.getViewport(host);
        if (!vp?.voi) return reject(new Error('Viewport VOI not available'));

        // Register listener BEFORE triggering the update
        host.addEventListener('cornerstoneimagerendered', () => resolve(), { once: true });

        vp.voi.windowWidth = ww;
        vp.voi.windowCenter = wc;
        cs.setViewport(host, vp);
        cs.updateImage(host); // mandatory — setViewport alone is silent
      });
    },
    { ww: voi.windowWidth, wc: voi.windowCenter },
  );
};
```

### Waiting for DICOM Image Load

Stronger than `waitForViewerCanvasReady` — ensures the DICOM image is fully decoded:

```typescript
const waitForCornerstoneImageLoaded = async (page: Page): Promise<void> => {
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const host = document.querySelector('.viewport-element');
          const cs = (window as any).cornerstone;
          if (!host || !cs) return false;

          const ee = cs.getEnabledElement(host);
          if (!ee?.image?.imageId) return false;

          const vp = cs.getViewport(host);
          return Number.isFinite(vp?.voi?.windowWidth) && Number.isFinite(vp?.voi?.windowCenter);
        }),
      {
        timeout: 30_000,
        message: 'Waiting for Cornerstone to load a DICOM image with valid VOI.',
      },
    )
    .toBe(true);
};
```

### Render Complete Event

The event name is `'cornerstoneimagerendered'`. It fires on the `.viewport-element` DOM node after every render completes. Always register the listener before triggering the action to avoid race conditions.

---

## Test ID Convention

Every E2E test must have a unique ID that follows the pattern `{MODULE}-{NN}`, where the module prefix identifies the feature area and `NN` is a zero-padded sequential number. This ID is used in three places:

1. **`test.describe`** — the describe block must start with the ID: `test.describe('WWWC-01: bone preset visual regression', ...)`
2. **`owned-studies.ts`** — the key in the constant uses the same ID
3. **Notion** — the Test ID column in the Matriz de Estudios + Tests

| Prefix | Module | Spec files |
|--------|--------|------------|
| `SMOKE-` | Shell and basic render | `pacs-shell.spec.ts`, `viewer-render.spec.ts` |
| `WWWC-` | Window/Level | `window-level*.spec.ts` |
| `MEAS-` | Measurements | `measurement*.spec.ts` |
| `RPT-` | Reports / multi-window | `multi-window-report*.spec.ts` |
| `LAT-` | Laterality overlays | laterality-related specs |
| `PERF-` | Cross-cutting performance | `*-performance.spec.ts` |

When adding a new test, pick the module prefix that matches the feature area and increment the sequence number. If a new module is needed, propose a short prefix (3-5 chars) and add it to this table.

**Example mapping:**

```typescript
// test.describe must start with the Test ID
test.describe('WWWC-01: bone preset visual regression', () => { ... });
test.describe('WWWC-02: VOI precision and boundary values', () => { ... });
test.describe('MEAS-01: length annotation state validation', () => { ... });
test.describe('PERF-01: WW/WC rendering performance', () => { ... });
```

---

## Study Ownership & Test Data

Each E2E test "owns" a specific DICOM study that no one should modify or reuse for another purpose. There are **two complementary sources of truth**:

| Source | Role | Location |
|--------|------|----------|
| **Code** (`owned-studies.ts`) | Technical reference — used by tests at runtime | `tests/e2e/fixtures/owned-studies.ts` |
| **Notion** (Matriz de Estudios + Tests) | Team registry — tracks which studies exist in which environments | [Matriz de Estudios + Tests](https://www.notion.so/evacenter/Matriz-de-Estudios-Tests-321ea8a8244b80f397d1c4638d2359b9) |

```typescript
// tests/e2e/fixtures/owned-studies.ts
export const OWNED_STUDIES = {
  'WWWC-01': {
    studyId: '69a203e7-45ff-426e-857f-1e695cb974d6',
    description: 'CT Chest for WW/WC visual regression',
    owner: 'window-level-visual-regression.spec.ts',
  },
  'MEAS-01': {
    studyId: 'def-456-uuid',
    description: 'Mammo with known dimensions for curve measurement',
    owner: 'measurement.spec.ts',
  },
} as const;

// Validation: no duplicate study IDs
export function assertNoDuplicateStudyIds() {
  const entries = Object.values(OWNED_STUDIES);
  const ids = entries.map((e) => e.studyId);
  const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (duplicates.length > 0) {
    throw new Error(
      `Duplicate study IDs in OWNED_STUDIES: ${duplicates.join(', ')}. ` +
      'Each test must own a unique study.'
    );
  }
}
```

Call `assertNoDuplicateStudyIds()` in a global setup or as the first test of the suite so that duplicate IDs are caught immediately — before any test runs against the wrong study.

### Developer Workflow for Adding a New Test

```
1. Local development
   → Write the E2E test against a study in the testing environment
   → Use the Test ID convention: test.describe('MODULE-NN: description', ...)
   → Validate it passes locally

2. Register the study
   → Upload the study to the staging environment
   → Register the mapping in the Notion Matriz de Estudios + Tests:
     https://www.notion.so/evacenter/Matriz-de-Estudios-Tests-321ea8a8244b80f397d1c4638d2359b9
     Fields: Test ID (MODULE-NN) | Study ID (backend UUID) | Description

3. Add to owned-studies.ts
   → Add the study entry keyed by the Test ID in tests/e2e/fixtures/owned-studies.ts
   → The assertNoDuplicateStudyIds() check will catch accidental reuse

4. Push PR to develop
   → CI runs only new/modified E2E tests
   → Tests must pass to enable merge
```

### Study Ownership Rules

- The study must exist in **both** the `testing` and `staging` environments
- The `Study ID` must be the backend UUID (not the DICOM Study Instance UID)
- If a study is already assigned to another test, **do not reuse it** — find or upload another
- Each test must be registered in the Notion matrix before the PR is merged

### Checklist Before Pushing

- [ ] Test ID follows the `{MODULE}-{NN}` convention and is used in `test.describe`
- [ ] Study exists in **testing** environment
- [ ] Study exists in **staging** environment
- [ ] Mapping registered in the [Notion Matriz de Estudios + Tests](https://www.notion.so/evacenter/Matriz-de-Estudios-Tests-321ea8a8244b80f397d1c4638d2359b9)
- [ ] Study entry added to `owned-studies.ts` keyed by Test ID, with a **unique** study ID
- [ ] Description explains **what** the test validates (not how)
- [ ] Test passes locally
- [ ] Test passes locally

### Navigating to an Owned Study

```typescript
test.beforeEach(async ({ page }) => {
  await authenticateIfNeeded(page);
  await page.goto(`/viewer/${OWNED_STUDIES.WW_WC_REGRESSION.id}`);
  await waitForViewerCanvasReady(page);
  await waitForCornerstoneImageLoaded(page);
});
```

---

## Anti-Patterns & Gotchas

| Anti-Pattern | Problem | Solution |
|-------------|---------|----------|
| Separate `setViewport` then `waitForRender` | Race condition — event fires before listener is registered | Combine into `setViewportVoiAndWaitForRender` (listener first, then update) |
| `cornerstone.setViewport()` without `updateImage()` | No render fires, canvas stays unchanged | Always call `cs.updateImage(element)` after `cs.setViewport()` |
| Golden images of canvas with async overlays | AI annotations load asynchronously — first run may not have them | Wait for annotations to stabilize, or use dynamic comparison for canvas |
| Using `page.screenshot()` for DICOM comparison | Overlay text (patient info, WW/WC values) causes false positives | Use `canvas.screenshot()` to capture only the canvas, not DOM overlays |
| Using `#viewport-element-0` for cornerstone API | Wrong element — that's the app wrapper | Use `.viewport-element` (the inner div from react-cornerstone-viewport) |
| `waitForViewerCanvasReady` alone | Only checks canvas is mounted with non-zero size, not that an image is loaded | Follow with `waitForCornerstoneImageLoaded` which polls until VOI is valid |
| Hardcoded pixel-perfect thresholds | Fails on anti-aliasing differences between local and CI | Use `maxDiffPixelRatio` with a small tolerance (0.005 for golden, 0.001 for dynamic) |
| Using `openFirstViewerFromStudyList` | Picks an unpredictable study that may not have DICOM images | Navigate directly to an owned study via `/viewer/{studyId}` |

---

## Blind Spots

Known limitations of the 3 layers. They don't invalidate the strategy — but it's important to know what they **don't** cover.

| Blind spot | Why the 3 layers don't catch it | Concrete example |
|-----------|--------------------------------|-----------------|
| **Backend persistence** | All 3 layers validate browser state. None verifies data was saved to the server | A measurement looks correct but wasn't persisted via GraphQL → disappears on reload |
| **Complete user flows** | Tests validate isolated operations. They don't validate end-to-end flows | Open study → measure → save → reload → measurement is gone |
| **Error paths** | Tests assume the happy path | Network timeout loading a frame, unsupported transfer syntax, decode worker crash |
| **DICOM dataset diversity** | Each test uses 1 owned study. Doesn't cover format variations | MONOCHROME1, unusual pixel spacing, multi-frame, compressed syntaxes |
| **Multi-viewport synchronization** | The 3 layers test 1 viewport. Cross-viewport sync bugs aren't caught | Synchronized scroll between 2 viewports desyncs after layout change |
| **Fragile performance thresholds** | Fixed thresholds can fail from CI noise (runner load, browser GC) | A <500ms test fails because the CI runner was under load — false positive |

### Future Evolution: 4th Layer — Workflow / Resilience

Once the 3 base layers are adopted, the natural evolution is adding **complete flow** tests (black-box, user level):

- Open study → navigate series → measure → annotate → save → reload → verify persistence
- Verify annotations survive a browser refresh
- Verify pending requests are cancelled when switching series
- Verify safety overlays (orientation, laterality, patient data) are always present

This layer is **not needed for the initial adoption** — it's the next step once the team embraces the 3 base layers.

---

## Related References

- **Canvas basics**: See [canvas-webgl.md](canvas-webgl.md) for generic canvas screenshot and interaction patterns
- **Performance budgets**: See [performance-testing.md](performance-testing.md) for Web Vitals and Lighthouse integration
- **Test data management**: See [test-data.md](test-data.md) for factory patterns and fixture strategies
- **Flaky test mitigation**: See [flaky-tests.md](flaky-tests.md) for dealing with timing-related instability
