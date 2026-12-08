import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers/login';
import { apiUrl } from './helpers/api';

// The API's profile, not the page of the same path
const profileApi = (url: URL) => url.href.startsWith(apiUrl) && url.pathname === '/profile/';

// The profile as if it had no avatar yet, so the field offers an upload
const withoutAvatar = (page: Page) =>
    page.route(profileApi, async (route) => {
        if (route.request().method() !== 'GET') {
            return route.fallback();
        }

        const response = await route.fetch();
        const body = await response.json();

        await route.fulfill({
            response,
            json: { ...body, resource: { ...body.resource, avatar: null } },
        });
    });

// Issue 63: a picked avatar is placed in its circle first, and only the 256 px square cut out of it
// is uploaded. The profile's save is answered here, so the demo account keeps its avatar.
test('a picked avatar is placed in a circle and uploaded as a 256 px square', async ({
    page,
    request,
}) => {
    await login({ page, request });

    await withoutAvatar(page);

    let sent: { size: number; type: string; name: string } | null = null;

    await page.route(profileApi, async (route) => {
        if (route.request().method() !== 'PUT') {
            return route.fallback();
        }

        const body = route.request().postDataBuffer()!;
        const text = body.toString('latin1');
        const start = text.indexOf('\r\n\r\n', text.indexOf('name="avatar"')) + 4;
        const end = text.indexOf('\r\n--', start);

        sent = {
            size: end - start,
            type: /Content-Type: ([^\r]+)/.exec(text.slice(text.indexOf('name="avatar"')))![1],
            name: /filename="([^"]+)"/.exec(text)![1],
        };
        await route.fulfill({ json: { success: true, message: 'put.success' } });
    });

    await page.goto('/profile/');

    // A 1200 x 800 photo: red on the left, blue on the right
    const photo = await page.evaluate(() => {
        const canvas = document.createElement('canvas');

        canvas.width = 1200;
        canvas.height = 800;

        const context = canvas.getContext('2d')!;

        context.fillStyle = '#ff0000';
        context.fillRect(0, 0, 600, 800);
        context.fillStyle = '#0000ff';
        context.fillRect(600, 0, 600, 800);

        return canvas.toDataURL('image/png').split(',')[1];
    });

    await page.locator('input[type="file"]').setInputFiles({
        name: 'holiday.png',
        mimeType: 'image/png',
        buffer: Buffer.from(photo, 'base64'),
    });

    const frame = page.getByTestId('avatar-crop-frame');

    await expect(page.getByRole('dialog', { name: 'Position your photo' })).toBeVisible();
    await expect(frame.locator('img')).toBeVisible();

    // Zoomed in twice, then dragged right: the frame shows the red half only
    await page.getByTestId('avatar-crop-zoom').fill('2');

    const box = (await frame.boundingBox())!;

    await page.mouse.move(box.x + 100, box.y + 120);
    await page.mouse.down();
    await page.mouse.move(box.x + 300, box.y + 120, { steps: 5 });
    await page.mouse.up();
    // The arrow keys move it too; it stops at the photo's edge
    await frame.press('ArrowLeft');

    await page.getByTestId('avatar-crop-save').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // The preview is the cut-out square, red: the left of the photo
    const preview = page.locator('.image-container img');
    const pixel = await preview.evaluate(async (img: HTMLImageElement) => {
        await img.decode();

        const canvas = document.createElement('canvas');

        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext('2d')!.drawImage(img, 0, 0);

        return {
            width: img.naturalWidth,
            height: img.naturalHeight,
            rgb: [...canvas.getContext('2d')!.getImageData(128, 128, 1, 1).data.slice(0, 3)],
        };
    });

    expect(pixel.width).toBe(256);
    expect(pixel.height).toBe(256);
    expect(pixel.rgb[0]).toBeGreaterThan(200);
    expect(pixel.rgb[2]).toBeLessThan(60);

    await page.locator('header').first().getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => sent).not.toBeNull();
    expect(sent!.name).toBe('avatar.jpg');
    expect(sent!.type).toBe('image/jpeg');
    expect(sent!.size).toBeLessThan(30_000);
});

test('Cancel uploads nothing, and the same photo can be picked again', async ({
    page,
    request,
}) => {
    await login({ page, request });
    await withoutAvatar(page);
    await page.goto('/profile/');

    const file = {
        name: 'me.png',
        mimeType: 'image/png',
        // 1 x 1 white PNG
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC',
            'base64'
        ),
    };

    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // No preview of a picked photo: the field still shows its placeholder
    await expect(page.locator('.image-container img[src^="blob:"]')).toHaveCount(0);

    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page.getByRole('dialog')).toBeVisible();
});

test('a file that is no image says so and opens nothing', async ({ page, request }) => {
    await login({ page, request });
    await withoutAvatar(page);
    await page.goto('/profile/');
    await page.locator('input[type="file"]').setInputFiles({
        name: 'notes.png',
        mimeType: 'image/png',
        buffer: Buffer.from('not a picture'),
    });

    await expect(
        page.getByText('Only PNG, JPEG, GIF or WebP images can be uploaded')
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});
