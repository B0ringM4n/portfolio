import { expect, test, type Page } from '@playwright/test';

// The production deadline is 2,500ms; 300ms covers browser scheduling plus one 50ms poll.
const preloaderHardDeadlineWithSchedulerTolerance = 2_800;
const classicScrollbarWidth = 15;

async function ensureClassicScrollbarContentViewport(
  page: Page,
  surface: { width: number; height: number },
) {
  const nativeClientWidth = await page.evaluate(
    () => document.documentElement.clientWidth,
  );
  if (nativeClientWidth === surface.width) {
    // Headless Chromium uses overlay scrollbars. Reserve the same content width
    // as the headed/classic browser while retaining the nominal surface in the test name.
    await page.setViewportSize({
      width: surface.width - classicScrollbarWidth,
      height: surface.height,
    });
  }
}

test('first visit announces completion and hard-dismisses the preloader', async ({ page }) => {
  await page.goto('/');

  const preloader = page.locator('[data-preloader]');
  const counter = page.locator('[data-preloader-counter]');
  const status = page.locator('[data-preloader-status]');

  await expect(preloader).toBeVisible();
  await expect(preloader).not.toHaveAttribute('aria-hidden', 'true');
  await expect(counter).toHaveAttribute('aria-hidden', 'true');
  await expect(status).toHaveAttribute('aria-live', 'polite');
  await expect(status).toHaveText('Contenido listo', { timeout: 2_500 });
  await expect(preloader).toBeHidden({ timeout: 2_500 });
  await expect(page.locator('html')).not.toHaveClass(/is-preloading/);
});

test('interrupted first visit does not persist preloader completion', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document.fonts, 'ready', {
      configurable: true,
      get() {
        return new Promise(() => {});
      },
    });
  });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeVisible();
  expect(
    await page.evaluate(() => sessionStorage.getItem('editorial-portfolio:preloader-seen')),
  ).toBeNull();

  await page.goto('/projects/atlas-commerce/');
  expect(
    await page.evaluate(() => sessionStorage.getItem('editorial-portfolio:preloader-seen')),
  ).toBeNull();
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeVisible();
});

test('successful preloader completion persists only after dismissal', async ({ page }) => {
  await page.goto('/');
  expect(
    await page.evaluate(() => sessionStorage.getItem('editorial-portfolio:preloader-seen')),
  ).toBeNull();
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });
  expect(
    await page.evaluate(() => sessionStorage.getItem('editorial-portfolio:preloader-seen')),
  ).toBe('true');
});

test('preloader storage failure dismisses safely without blocking navigation', async ({ page }) => {
  await page.addInitScript(() => {
    const nativeGetItem = Storage.prototype.getItem;
    Object.defineProperty(Storage.prototype, 'getItem', {
      configurable: true,
      value(key: string) {
        if (key === 'editorial-portfolio:preloader-seen') {
          throw new Error('Storage unavailable');
        }
        return nativeGetItem.call(this, key);
      },
    });
  });
  await page.goto('/');

  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 1_000 });
  await expect(page.locator('html')).not.toHaveClass(/is-preloading/);
  const projectCard = page.locator('[data-project-card]').first();
  await projectCard.scrollIntoViewIfNeeded();
  await expect(projectCard).toBeVisible();
  await projectCard.getByRole('link').click();
  await expect(page.locator('[data-project-hero]')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.getAnimations().every(({ playState }) => playState === 'finished'),
      ),
    )
    .toBe(true);
});

test('preloader font readiness failure dismisses safely', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document.fonts, 'ready', {
      configurable: true,
      get() {
        return Promise.reject(new Error('Fonts unavailable'));
      },
    });
  });
  await page.goto('/');

  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 1_000 });
  await expect(page.locator('[data-preloader-status]')).toHaveText('Contenido listo');
  await expect(page.locator('html')).not.toHaveClass(/is-preloading/);
});

test(
  'preloader hard-dismisses when font readiness never settles',
  async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(document.fonts, 'ready', {
        configurable: true,
        get() {
          return new Promise(() => {});
        },
      });
    });
    await page.goto('/');

    const preloader = page.locator('[data-preloader]');
    await expect(preloader).toBeVisible();
    await expect
      .poll(() => preloader.isHidden(), {
        timeout: preloaderHardDeadlineWithSchedulerTolerance,
        intervals: [50],
      })
      .toBe(true);
    await expect(page.locator('html')).not.toHaveClass(/is-preloading/);
  },
);

test('server-rendered content stays visible without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  await expect(page.locator('[data-preloader]')).toBeHidden();
  await expect(page.locator('[data-hero-line]').first()).toBeVisible();
  await expect(page.locator('[data-project-card]')).toHaveCount(3);

  await context.close();
});

test('sphere stays visible behind the next desktop section', async ({ page }) => {
  const viewport = { width: 1_440, height: 900 };
  await page.addInitScript(() => {
    sessionStorage.setItem('editorial-portfolio:preloader-seen', 'true');
  });
  await page.setViewportSize(viewport);
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({
    timeout: preloaderHardDeadlineWithSchedulerTolerance,
  });
  await page.locator('#statement').scrollIntoViewIfNeeded();

  await expect(page.locator('.home-orb-stage')).toHaveCSS('position', 'fixed');
  const sphere = await page.locator('[data-sphere]').boundingBox();
  expect(sphere).not.toBeNull();
  expect(sphere!.x + sphere!.width).toBeGreaterThan(0);
  expect(sphere!.x).toBeLessThan(viewport.width);
  expect(sphere!.y + sphere!.height).toBeGreaterThan(0);
  expect(sphere!.y).toBeLessThan(viewport.height);
});

test('sphere reflection follows the pointer, softens at the edge and settles on exit', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('editorial-portfolio:preloader-seen', 'true');
  });
  await page.setViewportSize({ width: 1_440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({
    timeout: preloaderHardDeadlineWithSchedulerTolerance,
  });

  const sphere = page.locator('[data-sphere]');
  const pointerLight = sphere.locator('.gradient-sphere__pointer-light');
  const surface = sphere.locator('.gradient-sphere__surface');
  const moveOverSphere = async (x: number, y: number) => {
    const bounds = await sphere.boundingBox();
    expect(bounds).not.toBeNull();
    await page.mouse.move(bounds!.x + bounds!.width * x, bounds!.y + bounds!.height * y);
  };
  const readPointerPosition = (axis: 'x' | 'y') =>
    sphere.evaluate(
      (element, name) =>
        Number.parseFloat(getComputedStyle(element).getPropertyValue(name)),
      `--sphere-pointer-${axis}`,
    );
  await moveOverSphere(0.7, 0.3);
  await expect(sphere).toHaveClass(/is-pointer-active/);
  await expect(pointerLight).toHaveCSS('opacity', '1');
  await expect.poll(() => readPointerPosition('x')).toBeGreaterThan(60);
  await expect.poll(() => readPointerPosition('x')).toBeLessThan(80);
  await expect.poll(() => readPointerPosition('y')).toBeGreaterThan(20);
  await expect.poll(() => readPointerPosition('y')).toBeLessThan(40);

  await moveOverSphere(0.28, 0.67);
  await expect.poll(() => readPointerPosition('x')).toBeLessThan(40);
  await expect.poll(() => readPointerPosition('y')).toBeGreaterThan(58);
  await expect.poll(() => surface.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return bounds.left - element.parentElement!.getBoundingClientRect().left;
  })).toBeLessThan(-15);

  await moveOverSphere(0.96, 0.5);
  await expect(sphere).toHaveClass(/is-pointer-active/);
  await expect.poll(() =>
    pointerLight.evaluate((element) => Number(getComputedStyle(element).opacity)),
  ).toBeLessThan(0.85);

  await page.mouse.move(8, 8);
  await expect(sphere).not.toHaveClass(/is-pointer-active/);
  await expect(pointerLight).toHaveCSS('opacity', '0');
  await expect.poll(() => readPointerPosition('x')).toBeCloseTo(50, 1);
  await expect.poll(() => readPointerPosition('y')).toBeCloseTo(50, 1);
});

test('a sphere wave travels away from the contact point after the cursor leaves', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('editorial-portfolio:preloader-seen', 'true');
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden();
  const sphere = page.locator('[data-sphere]');
  const waves = sphere.locator('canvas');
  const amplitude = (inner: number, outer: number) => waves.evaluate((element, [inner, outer]) => {
    const canvas = element as HTMLCanvasElement;
    const { width, height } = canvas;
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
    let peak = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const radius = Math.hypot(x / width - 0.5, y / height - 0.5);
        if (radius >= inner && radius < outer) peak = Math.max(peak, pixels[(y * width + x) * 4 + 3]);
      }
    }
    return peak;
  }, [inner, outer]);

  const bounds = (await sphere.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await expect.poll(() => amplitude(0, 0.14), { intervals: [16, 32] }).toBeGreaterThan(20);
  await page.mouse.move(4, 4);
  await expect.poll(() => amplitude(0.24, 0.36), { intervals: [40, 70] }).toBeGreaterThan(12);
  await expect.poll(() => amplitude(0, 0.5)).toBe(0);
});

test('cross grows in its own scroll scene after capabilities and clears before the footer', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('editorial-portfolio:preloader-seen', 'true');
  });
  await page.setViewportSize({ width: 1_440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({
    timeout: preloaderHardDeadlineWithSchedulerTolerance,
  });

  const track = page.locator('[data-cross-track]');
  const stage = track.locator('[data-cross-stage]');
  const mark = track.locator('[data-cross-mark]');
  const line = track.locator('[data-cross-line]');
  const readZoom = () =>
    mark.evaluate((element) => Number(getComputedStyle(element).getPropertyValue('--cross-zoom')));
  const scrollScene = (progress: number) =>
    track.evaluate((element, progress) => {
      const sceneTop = element.getBoundingClientRect().top + window.scrollY;
      const distance = element.clientHeight - window.innerHeight;
      window.scrollTo({ top: sceneTop + distance * progress, behavior: 'instant' });
    }, progress);

  await expect.poll(() => track.evaluate((element) => {
    const capabilities = document.getElementById('capabilities')!;
    return Math.abs(element.getBoundingClientRect().top - capabilities.getBoundingClientRect().bottom);
  })).toBeLessThanOrEqual(1);
  await scrollScene(-0.6);
  await expect.poll(readZoom).toBeCloseTo(0.16);
  await expect(line).toHaveCSS('opacity', '0');
  await expect.poll(async () => (await stage.boundingBox())!.y).toBeGreaterThan(900);

  await scrollScene(0.25);
  await expect.poll(readZoom).toBeGreaterThan(7);
  await expect(mark).toHaveCSS('clip-path', /^path\(/);
  await expect(line).toHaveText(/diseño y código con intención/i);
  await expect(line).toHaveCSS('opacity', '1');
  await expect.poll(async () => (await stage.boundingBox())!.y).toBeCloseTo(0);
  const lineStart = (await line.boundingBox())!.x;

  await scrollScene(0.9);
  await expect.poll(readZoom).toBeGreaterThan(20);
  await expect.poll(async () => (await line.boundingBox())!.x).toBeLessThan(lineStart);
  await expect.poll(async () => (await stage.boundingBox())!.y).toBeCloseTo(0);

  await page.locator('#contact').evaluate((element) => {
    element.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await expect.poll(async () => {
    const bounds = (await stage.boundingBox())!;
    return bounds.y + bounds.height;
  }).toBeLessThanOrEqual(1);

  await scrollScene(-0.6);
  await expect.poll(readZoom).toBeCloseTo(0.16);
  await expect(line).toHaveCSS('opacity', '0');

  const footer = page.locator('[data-site-footer]');
  await footer.scrollIntoViewIfNeeded();
  await expect(footer.getByRole('heading', { name: /construimos algo con intención/i })).toBeVisible();
  await expect(footer.getByRole('link', { name: /hablemos de tu proyecto/i })).toHaveAttribute(
    'href',
    'mailto:hello@alexrivera.dev',
  );
  await expect(
    footer.getByRole('navigation', { name: 'Navegación del pie' }).getByRole('link'),
  ).toHaveCount(3);
  await expect(footer.locator('.site-footer__wordmark')).toHaveCount(0);
  await expect(footer.locator('.site-footer__meta')).toContainText('ALEX RIVERA.');
});

for (const viewport of [
  { name: 'desktop', width: 1_440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const) {
  test(`home has no horizontal overflow at the ${viewport.name} audit viewport`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('[data-preloader]')).toBeHidden({
      timeout: preloaderHardDeadlineWithSchedulerTolerance,
    });
    await ensureClassicScrollbarContentViewport(page, viewport);

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.clientWidth).toBeLessThanOrEqual(
      viewport.width - classicScrollbarWidth,
    );
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });
}

for (const width of [320, 360, 390] as const) {
  test(`every mobile hero line stays inside the ${width}px content viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.locator('[data-preloader]')).toBeHidden({
      timeout: preloaderHardDeadlineWithSchedulerTolerance,
    });
    await ensureClassicScrollbarContentViewport(page, { width, height: 844 });

    const layout = await page.evaluate(() => {
      const clientWidth = document.documentElement.clientWidth;
      const hero = document.querySelector<HTMLElement>('.hero-section');
      const orbStage = document.querySelector<HTMLElement>('.home-orb-stage');
      const lines = [...document.querySelectorAll<HTMLElement>('[data-hero-line]')].map(
        (line) => {
          const bounds = line.getBoundingClientRect();
          return {
            text: line.textContent?.trim() ?? '',
            left: bounds.left,
            right: bounds.right,
          };
        },
      );

      return {
        clientWidth,
        heroOverflow: hero ? getComputedStyle(hero).overflow : null,
        orbStageOverflow: orbStage ? getComputedStyle(orbStage).overflow : null,
        orbStagePosition: orbStage ? getComputedStyle(orbStage).position : null,
        lines,
      };
    });

    expect(layout.heroOverflow).toBe('visible');
    expect(layout.orbStageOverflow).toBe('clip');
    expect(layout.orbStagePosition).toBe('absolute');
    expect(layout.clientWidth).toBeLessThanOrEqual(width - classicScrollbarWidth);
    expect(layout.lines).toHaveLength(3);
    expect(layout.lines.map(({ text }) => text.toLocaleUpperCase('es'))).toEqual([
      'DISEÑO',
      'Y CÓDIGO',
      'CON INTENCIÓN.',
    ]);
    for (const line of layout.lines) {
      expect(line.left, `${width}px: ${line.text} left edge`).toBeGreaterThanOrEqual(0);
      expect(line.right, `${width}px: ${line.text} right edge`).toBeLessThanOrEqual(
        layout.clientWidth,
      );
    }
  });
}

test('project covers preserve their complete natural artwork at desktop and mobile widths', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1_440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('[data-preloader]')).toBeHidden({
      timeout: preloaderHardDeadlineWithSchedulerTolerance,
    });

    const homeCovers = page.locator('[data-project-card] .project-card__media img');
    await expect(homeCovers).toHaveCount(3);
    for (const cover of await homeCovers.all()) {
      await cover.scrollIntoViewIfNeeded();
      await expect(cover).toBeVisible();
      await expect
        .poll(() =>
          cover.evaluate(
            (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
          ),
        )
        .toBe(true);
      const rendering = await cover.evaluate((image: HTMLImageElement) => {
        const imageBounds = image.getBoundingClientRect();
        const frameBounds = image
          .closest<HTMLElement>('.project-card__media')
          ?.getBoundingClientRect();
        const styles = getComputedStyle(image);
        const naturalRatio = image.naturalWidth / image.naturalHeight;
        const boxRatio = imageBounds.width / imageBounds.height;
        const contentWidth = boxRatio > naturalRatio
          ? imageBounds.height * naturalRatio
          : imageBounds.width;
        const contentHeight = boxRatio > naturalRatio
          ? imageBounds.height
          : imageBounds.width / naturalRatio;
        return {
          naturalRatio,
          imageBounds: {
            left: imageBounds.left,
            right: imageBounds.right,
            top: imageBounds.top,
            bottom: imageBounds.bottom,
          },
          frameBounds: frameBounds
            ? {
                left: frameBounds.left,
                right: frameBounds.right,
                top: frameBounds.top,
                bottom: frameBounds.bottom,
              }
            : null,
          contentBounds: {
            left: imageBounds.left + (imageBounds.width - contentWidth) / 2,
            right: imageBounds.right - (imageBounds.width - contentWidth) / 2,
            top: imageBounds.top + (imageBounds.height - contentHeight) / 2,
            bottom: imageBounds.bottom - (imageBounds.height - contentHeight) / 2,
          },
          objectFit: styles.objectFit,
          transform: styles.transform,
        };
      });
      expect(rendering.naturalRatio).toBeGreaterThan(0);
      expect(rendering.objectFit).toBe('contain');
      expect(rendering.transform).toBe('none');
      expect(rendering.frameBounds).not.toBeNull();
      expect(rendering.imageBounds.left).toBeGreaterThanOrEqual(rendering.frameBounds!.left);
      expect(rendering.imageBounds.right).toBeLessThanOrEqual(rendering.frameBounds!.right);
      expect(rendering.imageBounds.top).toBeGreaterThanOrEqual(rendering.frameBounds!.top);
      expect(rendering.imageBounds.bottom).toBeLessThanOrEqual(rendering.frameBounds!.bottom);
      expect(rendering.contentBounds.left).toBeGreaterThanOrEqual(rendering.frameBounds!.left);
      expect(rendering.contentBounds.right).toBeLessThanOrEqual(rendering.frameBounds!.right);
      expect(rendering.contentBounds.top).toBeGreaterThanOrEqual(rendering.frameBounds!.top);
      expect(rendering.contentBounds.bottom).toBeLessThanOrEqual(rendering.frameBounds!.bottom);
    }

    await page.goto('/projects/atlas-commerce/');
    const detailCover = page.locator('.project-hero__cover img');
    await expect(detailCover).toBeVisible();
    const detailRendering = await detailCover.evaluate((image: HTMLImageElement) => {
      const frame = image.closest<HTMLElement>('.project-hero__cover');
      const imageBounds = image.getBoundingClientRect();
      const frameBounds = frame?.getBoundingClientRect();
      const naturalRatio = image.naturalWidth / image.naturalHeight;
      const boxRatio = imageBounds.width / imageBounds.height;
      const contentWidth = boxRatio > naturalRatio
        ? imageBounds.height * naturalRatio
        : imageBounds.width;
      const contentHeight = boxRatio > naturalRatio
        ? imageBounds.height
        : imageBounds.width / naturalRatio;
      return {
        naturalRatio,
        objectFit: getComputedStyle(image).objectFit,
        imageBounds: [imageBounds.left, imageBounds.top, imageBounds.right, imageBounds.bottom],
        contentBounds: [
          imageBounds.left + (imageBounds.width - contentWidth) / 2,
          imageBounds.top + (imageBounds.height - contentHeight) / 2,
          imageBounds.right - (imageBounds.width - contentWidth) / 2,
          imageBounds.bottom - (imageBounds.height - contentHeight) / 2,
        ],
        frameBounds: frameBounds
          ? [frameBounds.left, frameBounds.top, frameBounds.right, frameBounds.bottom]
          : null,
      };
    });
    expect(detailRendering.naturalRatio).toBeGreaterThan(0);
    expect(detailRendering.objectFit).toBe('contain');
    expect(detailRendering.imageBounds).toEqual(detailRendering.frameBounds);
    expect(detailRendering.contentBounds[0]).toBeGreaterThanOrEqual(
      detailRendering.frameBounds![0],
    );
    expect(detailRendering.contentBounds[1]).toBeGreaterThanOrEqual(
      detailRendering.frameBounds![1],
    );
    expect(detailRendering.contentBounds[2]).toBeLessThanOrEqual(
      detailRendering.frameBounds![2],
    );
    expect(detailRendering.contentBounds[3]).toBeLessThanOrEqual(
      detailRendering.frameBounds![3],
    );

    const relatedCovers = page.locator('.related-project__media img');
    await expect(relatedCovers).toHaveCount(2);
    for (const cover of await relatedCovers.all()) {
      await cover.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          cover.evaluate(
            (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
          ),
        )
        .toBe(true);
      const rendering = await cover.evaluate((image: HTMLImageElement) => {
        const imageBounds = image.getBoundingClientRect();
        const frameBounds = image
          .closest<HTMLElement>('.related-project__media')
          ?.getBoundingClientRect();
        return {
          naturalRatio: image.naturalWidth / image.naturalHeight,
          objectFit: getComputedStyle(image).objectFit,
          imageBounds: [imageBounds.left, imageBounds.top, imageBounds.right, imageBounds.bottom],
          frameBounds: frameBounds
            ? [frameBounds.left, frameBounds.top, frameBounds.right, frameBounds.bottom]
            : null,
        };
      });
      expect(rendering.naturalRatio).toBeGreaterThan(0);
      expect(rendering.objectFit).toBe('contain');
      expect(rendering.imageBounds).toEqual(rendering.frameBounds);
    }
  }
});

test('desktop keyboard order reaches the skip link and first navigation items', async ({ page }) => {
  await page.setViewportSize({ width: 1_440, height: 900 });
  await page.goto('/');
  await expect
    .poll(() => page.locator('[data-preloader]').isHidden(), {
      timeout: preloaderHardDeadlineWithSchedulerTolerance,
      intervals: [50],
    })
    .toBe(true);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-site-header] > div > a').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.locator('[data-site-header] nav[aria-label="Navegación principal"] a').first(),
  ).toBeFocused();
});

test('contact email remains a native mail link', async ({ page }) => {
  await page.goto('/');
  const email = page.locator('#contact a[href^="mailto:"]');

  await expect(email).toHaveCount(1);
  await expect(email).toHaveAttribute('href', 'mailto:hello@alexrivera.dev');
});

test('every project gallery image has useful text and positive rendered dimensions', async ({
  page,
}) => {
  for (const slug of ['atlas-commerce', 'mono-culture', 'nexo-finance']) {
    await page.goto(`/projects/${slug}/`);
    const images = page.locator('[data-gallery-item] img');
    await expect(images).toHaveCount(3);

    for (const image of await images.all()) {
      const rendered = await image.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return {
          alt: element.getAttribute('alt')?.trim() ?? '',
          width: bounds.width,
          height: bounds.height,
        };
      });
      expect(rendered.alt, `${slug} gallery image alt`).not.toBe('');
      expect(rendered.width, `${slug} gallery image width`).toBeGreaterThan(0);
      expect(rendered.height, `${slug} gallery image height`).toBeGreaterThan(0);
    }
  }
});

test('one failed enhancement does not prevent mobile menu setup', async ({ page }) => {
  await page.addInitScript(() => {
    window.matchMedia = () => {
      throw new Error('Motion preference unavailable');
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 1_000 });
  await expect(page.locator('[data-preloader-status]')).toHaveText('Contenido listo');
  const trigger = page.locator('[data-menu-toggle]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});

test('late motion setup failure rolls back Lenis, listeners, and enhancement state', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const activeWheelListeners = new Set<EventListenerOrEventListenerObject>();
    const nativeAddEventListener = EventTarget.prototype.addEventListener;
    const nativeRemoveEventListener = EventTarget.prototype.removeEventListener;
    const nativeMatchMedia = window.matchMedia.bind(window);
    const testWindow = window as typeof window & { __activeLenisWheelListeners: number };
    testWindow.__activeLenisWheelListeners = 0;

    EventTarget.prototype.addEventListener = function (
      type,
      listener,
      options,
    ) {
      nativeAddEventListener.call(this, type, listener, options);
      if (this === window && type === 'wheel' && listener) {
        activeWheelListeners.add(listener);
        testWindow.__activeLenisWheelListeners = activeWheelListeners.size;
      }
    };
    EventTarget.prototype.removeEventListener = function (
      type,
      listener,
      options,
    ) {
      nativeRemoveEventListener.call(this, type, listener, options);
      if (this === window && type === 'wheel' && listener) {
        activeWheelListeners.delete(listener);
        testWindow.__activeLenisWheelListeners = activeWheelListeners.size;
      }
    };
    window.matchMedia = (query) => {
      if (query === '(pointer: fine)') throw new Error('Pointer capability unavailable');
      return nativeMatchMedia(query);
    };
  });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });

  const listenerBaseline = await page.evaluate(
    () =>
      (window as typeof window & { __activeLenisWheelListeners: number })
        .__activeLenisWheelListeners,
  );

  await page.evaluate(() => {
    document.dispatchEvent(new Event('astro:page-load'));
    document.dispatchEvent(new Event('astro:page-load'));
  });

  await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
  await expect(page.locator('html')).not.toHaveClass(/is-motion-ready|is-preloading/);
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await expect(page.locator('[data-hero-line]').first()).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as typeof window & { __activeLenisWheelListeners: number })
            .__activeLenisWheelListeners,
      ),
    )
    .toBe(listenerBaseline);

  const initialScroll = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(initialScroll);
});

test('one throwing cleanup cannot block remaining lifecycle teardown', async ({ page }) => {
  await page.addInitScript(() => {
    const activeMenuClickListeners = new Set<EventListenerOrEventListenerObject>();
    const nativeAddEventListener = EventTarget.prototype.addEventListener;
    const nativeRemoveEventListener = EventTarget.prototype.removeEventListener;
    const nativeSetTimeout = window.setTimeout.bind(window);
    const nativeClearTimeout = window.clearTimeout.bind(window);
    const testWindow = window as typeof window & {
      __armPreloaderCleanupFailure: () => void;
      __activeMenuClickListeners: number;
    };
    let cleanupFailureArmed = false;
    let preloaderTimer: number | undefined;
    testWindow.__activeMenuClickListeners = 0;
    testWindow.__armPreloaderCleanupFailure = () => {
      cleanupFailureArmed = true;
    };

    window.setTimeout = ((handler: TimerHandler, timeout = 0, ...args: unknown[]) => {
      const timer = nativeSetTimeout(handler, timeout, ...args);
      if (timeout === 2_500) preloaderTimer = timer;
      return timer;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((timer) => {
      if (cleanupFailureArmed && timer === preloaderTimer) {
        cleanupFailureArmed = false;
        throw new Error('Injected preloader cleanup failure');
      }
      nativeClearTimeout(timer);
    }) as typeof window.clearTimeout;

    EventTarget.prototype.addEventListener = function (
      type,
      listener,
      options,
    ) {
      nativeAddEventListener.call(this, type, listener, options);
      if (
        this instanceof Element &&
        this.matches('[data-menu-toggle]') &&
        type === 'click' &&
        listener
      ) {
        activeMenuClickListeners.add(listener);
        testWindow.__activeMenuClickListeners = activeMenuClickListeners.size;
      }
    };
    EventTarget.prototype.removeEventListener = function (
      type,
      listener,
      options,
    ) {
      nativeRemoveEventListener.call(this, type, listener, options);
      if (
        this instanceof Element &&
        this.matches('[data-menu-toggle]') &&
        type === 'click' &&
        listener
      ) {
        activeMenuClickListeners.delete(listener);
        testWindow.__activeMenuClickListeners = activeMenuClickListeners.size;
      }
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });

  const trigger = page.locator('[data-menu-toggle]');
  await trigger.click();
  await expect(page.locator('main')).toHaveAttribute('inert', '');

  await page.evaluate(() => {
    (
      window as typeof window & {
        __armPreloaderCleanupFailure: () => void;
      }
    ).__armPreloaderCleanupFailure();
    document.dispatchEvent(new Event('astro:before-swap'));
  });

  await expect(page.locator('html')).not.toHaveClass(/\blenis\b|is-motion-ready/);
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await page.evaluate(() => {
    document.dispatchEvent(new Event('astro:page-load'));
    document.dispatchEvent(new Event('astro:page-load'));
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as typeof window & { __activeMenuClickListeners: number })
            .__activeMenuClickListeners,
      ),
    )
    .toBe(1);
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});

test('standard motion enhances scrolling with one Lenis instance', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });

  await expect(page.locator('html')).toHaveClass(/\blenis\b/);
});

test('hero opening keeps shell and scroll cue gated with the main composition', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document.fonts, 'ready', {
      configurable: true,
      get() {
        return new Promise(() => {});
      },
    });
  });
  await page.goto('/');
  const opening = page.locator('[data-hero-opening]');
  await expect(opening).toHaveCount(5);
  await expect(page.locator('[data-preloader]')).toBeVisible();
  for (const element of await opening.all()) {
    await expect
      .poll(() =>
        element.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)),
      )
      .toBeLessThan(0.1);
  }

  await expect
    .poll(() => page.locator('[data-preloader]').isHidden(), {
      timeout: preloaderHardDeadlineWithSchedulerTolerance,
      intervals: [50],
    })
    .toBe(true);
  for (const element of await opening.all()) {
    await expect
      .poll(() =>
        element.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)),
      )
      .toBeGreaterThan(0.9);
  }
});

test('below-fold editorial reveals become visible on scroll', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });

  const heading = page
    .locator('[data-reveal]')
    .filter({ hasText: 'Proyectos seleccionados' })
    .first();
  await expect
    .poll(() => heading.evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity)))
    .toBeLessThan(0.1);

  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeInViewport();
  await expect
    .poll(() => heading.evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity)))
    .toBeGreaterThan(0.9);
});

test('project media receives restrained parallax translation', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });

  const media = page.locator('[data-parallax]').first();
  await media.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 240);

  await expect
    .poll(() =>
      media.evaluate((element) => {
        const transform = getComputedStyle(element).transform;
        return transform === 'none' ? 0 : Math.abs(new DOMMatrixReadOnly(transform).m42);
      }),
    )
    .toBeGreaterThan(1);
});

test('magnetic links respond modestly and return to rest', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });
  test.skip(
    !(await page.evaluate(() => window.matchMedia('(pointer: fine)').matches)),
    'Magnetic response requires a fine pointer.',
  );

  const link = page.locator('[data-magnetic]').first();
  await link.scrollIntoViewIfNeeded();
  const bounds = await link.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.move(bounds!.x + bounds!.width * 0.8, bounds!.y + bounds!.height * 0.2, {
    steps: 4,
  });

  const distanceFromRest = () =>
    link.evaluate((element) => {
      const transform = getComputedStyle(element).transform;
      if (transform === 'none') return 0;
      const matrix = new DOMMatrixReadOnly(transform);
      return Math.hypot(matrix.m41, matrix.m42);
    });

  await expect.poll(distanceFromRest).toBeGreaterThan(0.5);
  await page.mouse.move(0, 0);
  await expect.poll(distanceFromRest).toBeLessThan(0.5);
});

test('page lifecycle cleanup is idempotent and reinitializes once', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 2_500 });
  await expect(page.locator('html')).toHaveClass(/\blenis\b/);

  await page.evaluate(() => {
    document.dispatchEvent(new Event('astro:before-swap'));
    document.dispatchEvent(new Event('astro:before-swap'));
  });
  await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');

  await page.evaluate(() => {
    document.dispatchEvent(new Event('astro:page-load'));
    document.dispatchEvent(new Event('astro:page-load'));
  });
  await expect(page.locator('html')).toHaveClass(/\blenis\b/);

  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.locator('[data-menu-toggle]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('main')).toHaveAttribute('inert', '');

  await page.evaluate(() => {
    document.dispatchEvent(new Event('astro:before-swap'));
    document.dispatchEvent(new Event('astro:before-swap'));
  });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
});

test('desktop navigation reaches a project and returns without duplicate shell', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 3_000 });

  const projectCard = page.locator('[data-project-card]').first();
  await projectCard.scrollIntoViewIfNeeded();
  await expect(projectCard).toBeVisible();
  await projectCard.getByRole('link').click();

  await expect(page.locator('[data-project-hero]')).toBeVisible();
  await expect(page.locator('[data-page-transition-cover]')).toHaveCount(1);
  await expect(page.locator('html')).not.toHaveClass(/is-transitioning/);
  await expect(page.locator('[data-site-header]')).toHaveCount(1);
  await expect(page.locator('[data-site-footer]')).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.getAnimations().every(({ playState }) => playState === 'finished'),
      ),
    )
    .toBe(true);

  await page.locator('[data-site-header]').getByRole('link', { name: /inicio/i }).click();
  await expect(page.locator('[data-project-card]')).toHaveCount(3);
  await expect(page.locator('[data-site-header]')).toHaveCount(1);
  await expect(page.locator('[data-site-footer]')).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.getAnimations().every(({ playState }) => playState === 'finished'),
      ),
    )
    .toBe(true);
});

test('reduced motion keeps native scrolling and visible content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await expect(page.locator('[data-hero-line]').first()).toBeVisible();
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 1_000 });
});

test('mobile menu traps focus, marks content inert, and restores focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 3_000 });

  const trigger = page.locator('[data-menu-toggle]');
  const panel = page.locator('[data-menu-panel]');
  const links = panel.getByRole('link');
  await trigger.click();

  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  for (const background of await page.locator('[data-menu-background]').all()) {
    await expect(background).toHaveAttribute('inert', '');
  }
  await expect(links.first()).toBeFocused();

  const close = panel.getByRole('button', { name: 'Cerrar menú' });
  await close.focus();
  await page.keyboard.press('Tab');
  await expect(links.first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  for (const background of await page.locator('[data-menu-background]').all()) {
    await expect(background).not.toHaveAttribute('inert', '');
  }
});

test('mobile menu has a pointer-operable close control with correct state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 3_000 });

  const trigger = page.locator('[data-menu-toggle]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-label', 'Menú abierto');
  const close = page.locator('[data-menu-close]');
  await expect(close).toBeVisible();
  await close.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toHaveAttribute('aria-label', 'Abrir menú');
  await expect(page.locator('[data-menu-panel]')).toBeHidden();
});

test('mobile menu locks background scroll and closes when switching to desktop', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 3_000 });
  const trigger = page.locator('[data-menu-toggle]');
  await trigger.click();
  const scrollPosition = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 700);
  await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollPosition);

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('[data-menu-panel]')).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await expect(page.locator('html')).not.toHaveClass(/is-menu-open/);
  await page.mouse.wheel(0, 700);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollPosition);
});

test('shared edges, project alignment and contact text stay intact across screen sizes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/projects/atlas-commerce/']) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const edge = (selector: string) => {
          const box = document.querySelector(selector)!.getBoundingClientRect();
          return { left: box.left, right: box.right };
        };
        const textFits = [...document.querySelectorAll('.contact-section__line-mask')].every((mask) => {
          const range = document.createRange();
          range.selectNodeContents(mask.firstElementChild!);
          const text = range.getBoundingClientRect();
          const frame = mask.getBoundingClientRect();
          return text.left >= frame.left - 1 && text.right <= frame.right + 1 &&
            text.top >= frame.top - 1 && text.bottom <= frame.bottom + 1;
        });
        return {
          header: edge('.site-header__inner'),
          footer: edge('.site-footer__inner'),
          contact: edge('.contact-section h2'),
          cards: [...document.querySelectorAll('.project-card')].map((card) => {
            const box = card.getBoundingClientRect();
            return { left: box.left, right: box.right };
          }),
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          textFits,
        };
      });
      expect(layout.overflow, `${route} at ${width}px`).toBe(false);
      expect(layout.textFits, `${route} contact text at ${width}px`).toBe(true);
      for (const box of [layout.footer, layout.contact, ...layout.cards]) {
        expect(box.left).toBeCloseTo(layout.header.left, 0);
        expect(box.right).toBeCloseTo(layout.header.right, 0);
      }
    }
  }
});

test('mobile menu navigation cleans state and remains usable across repeated swaps', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects/atlas-commerce/');
  await expect(page.locator('[data-preloader]')).toBeHidden({ timeout: 3_000 });

  const navigateThroughMenu = async (name: 'Proyectos' | 'Perfil') => {
    const trigger = page.locator('[data-menu-toggle]');
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('main')).toHaveAttribute('inert', '');
    await page.locator('[data-menu-panel]').getByRole('link', { name, exact: true }).click();

    await expect(page.locator('[data-project-card]')).toHaveCount(3);
    await expect(page.locator('[data-site-header]')).toHaveCount(1);
    await expect(page.locator('[data-site-footer]')).toHaveCount(1);
    const currentTrigger = page.locator('[data-menu-toggle]');
    await expect(currentTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('[data-menu-panel]')).toBeHidden();
    await expect(page.locator('main')).not.toHaveAttribute('inert', '');
    await currentTrigger.focus();
    await expect(currentTrigger).toBeFocused();
  };

  await navigateThroughMenu('Proyectos');

  const projectCard = page.locator('[data-project-card]').first();
  await projectCard.scrollIntoViewIfNeeded();
  await expect(projectCard).toBeVisible();
  await projectCard.getByRole('link').click();
  await expect(page.locator('[data-project-hero]')).toBeVisible();

  await navigateThroughMenu('Perfil');
  await expect(page).toHaveURL(/\/#about$/);
  await expect(page.locator('[data-site-header]')).toHaveCount(1);
  await expect(page.locator('[data-site-footer]')).toHaveCount(1);
});
