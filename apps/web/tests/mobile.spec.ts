import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers/login';

// The layout is mobile first: on a phone the page is one column and never scrolls sideways, and
// the menu opens over the whole screen from the toggle in the header; from 900 px it is the
// sidebar. Reads the demo data only (CI starts with it), changes nothing.
const phone = { width: 375, height: 812 };
const desktop = { width: 1280, height: 835 };

const toggle = (page: Page) => page.getByTestId('menu-toggle');
const menu = (page: Page) => page.locator('#main-menu');

// The page open now is no wider than the window: it does not scroll sideways (a table may scroll
// in its own box instead)
const expectFits = async (page: Page) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // The lists ask for their rows once they know their size; wait for them
    await page.waitForLoadState('networkidle');

    const { width, window } = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        window: window.innerWidth,
    }));
    const path = new URL(page.url()).pathname;

    expect(width, `${path} is ${width} px wide in a ${window} px window`).toBeLessThanOrEqual(
        window
    );
};

// The first row of a list opened: a record of its kind
const openFirstRecord = async (page: Page, list: string) => {
    await page.goto(list);
    await page.locator('tbody tr').first().getByRole('link').first().click();
    await expect(page).not.toHaveURL(list);
};

test.describe('on a phone', () => {
    test.use({ viewport: phone, hasTouch: true });

    test('every main page fits the screen', async ({ page, request }) => {
        await login({ page, request });

        for (const path of [
            '/home/',
            '/customers/1/',
            '/products/1/',
            '/worksheets/1/',
            '/invoices/1/',
            '/users/1/',
            '/settings/',
            '/profile/',
            '/changelog/',
        ]) {
            await page.goto(path);
            await expectFits(page);
        }

        // A record of each kind: the first row of its list
        for (const list of ['/customers/1/', '/products/1/', '/invoices/1/']) {
            await openFirstRecord(page, list);
            await expectFits(page);
        }
    });

    test('the login screen fits, its button the whole width with the link under it', async ({
        page,
    }) => {
        await page.goto('/login/');

        const box = await page.locator('.modal-content').boundingBox();
        const button = await page.getByTestId('login-submit-button').boundingBox();
        const link = await page.getByRole('link', { name: 'Forgot password?' }).boundingBox();

        // Inside the screen, centred: it was pushed past the right edge
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(phone.width);
        expect(Math.abs(box!.x - (phone.width - box!.x - box!.width))).toBeLessThanOrEqual(1);
        // The button spans the box but its gutters; the link no longer lies over it
        expect(button!.width).toBeGreaterThan(box!.width - 30);
        expect(link!.y).toBeGreaterThanOrEqual(button!.y + button!.height);
        // The faint name stays in the top band on a phone
        expect(
            await page.evaluate(
                () => getComputedStyle(document.getElementById('root')!, '::after').display
            )
        ).not.toBe('none');
    });

    // Issue 52: on a phone the header's buttons are icons on the title's row, not full-width rows
    test('the header’s buttons are icons on the title’s row', async ({ page, request }) => {
        await login({ page, request });
        await openFirstRecord(page, '/customers/1/');

        const header = page.locator('header').first();

        // Named by their text, which a screen reader still gets (aria-label)
        await expect(header.getByRole('button', { name: 'Delete' })).toBeVisible();
        await expect(header.getByRole('button', { name: 'Go Back' })).toBeVisible();

        // Measured once the record is there: its name is in the title
        const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;

        // Save is the first, but it stays at the bottom of the screen (its own test below)
        const buttons = await header.getByRole('button').evaluateAll((all) =>
            all
                .filter((button) => button.getAttribute('aria-label') !== 'Save')
                .filter((button) => button.textContent?.trim() !== 'Save')
                .map((button) => button.getBoundingClientRect().toJSON())
        );

        expect(buttons.length).toBeGreaterThan(1);

        for (const button of buttons) {
            // 44 px squares, a thumb's size, beside the title on its row, inside the screen
            expect(button.width).toBe(44);
            expect(button.height).toBe(44);
            expect(button.left).toBeGreaterThan(title.x + title.width - 1);
            expect(Math.abs(button.top + 22 - (title.y + title.height / 2))).toBeLessThan(2);
            expect(button.right).toBeLessThanOrEqual(phone.width);
        }
    });

    // Copilot review of PR 50 asked for the dropdown's button to be as the others are: an icon now,
    // its choices under it inside the screen
    test('Add to invoice, a button with choices under it, opens them inside the screen', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        // The demo's first customer has worksheets not on an invoice yet
        await page.goto('/worksheets/1/1/1/');
        await page.locator('tbody').getByRole('checkbox').first().check();

        const button = page
            .locator('header')
            .first()
            .getByRole('button', { name: 'Add to invoice' });
        const box = (await button.boundingBox())!;
        const choices = (await page.locator('header').first().locator('ul').boundingBox())!;

        expect(box.width).toBe(44);
        expect(choices.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
        expect(choices.x).toBeGreaterThanOrEqual(0);
        expect(choices.x + choices.width).toBeLessThanOrEqual(phone.width);
        expect(choices.width).toBeGreaterThan(200);
    });

    test('Home’s small lists are as high as their rows, not the screen', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await page.goto('/home/');
        await expect(page.locator('section.component.customers tbody tr').first()).toBeVisible();

        const heights = await page
            .locator('section.component')
            .evaluateAll((all) => all.map((section) => section.getBoundingClientRect().height));

        expect(heights).toHaveLength(4);

        for (const height of heights) {
            // Five rows and their heading: about 300 px; each was a whole screen high
            expect(height).toBeLessThan(phone.height / 2);
        }

        // Its title where a list's is, above its buttons (it sat 3.5 px lower alone in the band)
        const titleTop = async () =>
            (await page.getByRole('heading', { level: 1 }).boundingBox())!.y;
        const home = await titleTop();

        await page.goto('/products/1/');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Products');
        expect(await titleTop()).toBe(home);
    });

    test('Home’s small lists show their icon and their title opens the list', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await page.goto('/home/');

        const title = page.getByRole('link', { name: 'Latest Products' });

        await expect(title.locator('svg')).toBeVisible();
        await title.click();
        await expect(page).toHaveURL(/\/products\/1\/$/);
    });

    test('the search field opens as its own row, as high as on a desktop', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await page.goto('/customers/1/');
        await page.getByTestId('search-button').click();

        const button = (await page.getByTestId('search-button').boundingBox())!;
        const field = (await page.getByTestId('search-input').boundingBox())!;

        // The button an icon on the title's row (issue 52); the field under that row, the screen's
        // width less the header's margins, 50 px high
        expect(button.width).toBe(44);
        expect(field.y).toBeGreaterThanOrEqual(button.y + button.height);
        expect(field.width).toBe(phone.width - 24);
        expect(field.height).toBe(50);
        await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();

        // One X to clear it, the app's own: the field hides the one Chrome and Safari draw (issue
        // 64). The pseudo-element's computed style cannot be read, so its rule is looked up
        await page.getByTestId('search-input').fill('Orbit');
        expect(
            await page
                .getByTestId('search-input')
                .evaluate((input) =>
                    [...document.styleSheets]
                        .flatMap((sheet) => [...sheet.cssRules])
                        .some(
                            (rule) =>
                                rule instanceof CSSStyleRule &&
                                rule.selectorText.endsWith('::-webkit-search-cancel-button') &&
                                input.matches(rule.selectorText.split('::')[0]) &&
                                rule.style.display === 'none'
                        )
                )
        ).toBe(true);
    });

    test('Settings: the sections open as a menu over the form, fields one per row', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await page.goto('/settings/');

        const sections = page.getByTestId('settings-sections');
        const firstField = page.locator('.general-form .field').first();
        const fieldTop = (await firstField.boundingBox())!.y;

        await expect(sections).toHaveText('General settings');
        await sections.click();
        await expect(page.locator('#settings-sections button')).toHaveCount(6);
        // Over the form: nothing under it moved
        expect((await firstField.boundingBox())!.y).toBe(fieldTop);

        await page.getByRole('button', { name: 'Pdf settings' }).click();
        await expect(page).toHaveURL(/\/settings\/pdf\/$/);
        await expect(page.locator('#settings-sections')).toHaveCount(0);
        await expect(sections).toHaveText('Pdf settings');

        // Logo and Disclaimer one under the other
        const lefts = await page
            .locator('.general-form .field')
            .evaluateAll((all) => all.map((field) => field.getBoundingClientRect().left));

        expect(new Set(lefts).size).toBe(1);
    });

    test('the invoice’s product picker takes the visible width, its list over Add', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await page.goto('/invoices/1/');
        await expect(page.locator('tbody tr').first()).toBeVisible();

        // An invoice that is not paid (a paid one has a lock and no Add)
        const href = await page.locator('tbody tr').evaluateAll(
            (rows) =>
                rows
                    .find((row) => !row.querySelector('svg'))
                    ?.querySelector('a')
                    ?.getAttribute('href') ?? null
        );

        expect(href).not.toBeNull();
        await page.goto(href!);

        const add = page.locator('table').getByRole('button', { name: 'Add' });

        await add.click();

        const picker = page.getByTestId('new-item-picker');
        const box = (await page.locator('table').locator('xpath=..').boundingBox())!;
        const pickerBox = (await picker.boundingBox())!;

        // The width of the box the lines scroll in, but its gutters (it was the name column's)
        expect(pickerBox.width).toBe(box.width - 24);

        await picker.locator('#product-select').fill('P');
        await expect(picker.locator('.select__option').first()).toBeVisible();

        const addBox = (await add.boundingBox())!;
        const onTop = await page.evaluate(
            ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.select__option'),
            { x: addBox.x + addBox.width / 2, y: addBox.y + addBox.height / 2 }
        );

        expect(onTop, 'the list is drawn over the Add button').toBe(true);
        await page.keyboard.press('Escape');
    });

    test('a form’s Save stays at the bottom of the screen while it scrolls', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await openFirstRecord(page, '/customers/1/');

        const save = page.locator('header').first().getByRole('button', { name: 'Save' });
        const bottomGap = async () => {
            const box = (await save.boundingBox())!;

            return phone.height - (box.y + box.height);
        };

        expect(await bottomGap()).toBe(12);
        await page.mouse.wheel(0, 2000);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        expect(await bottomGap()).toBe(12);
    });

    test('the menu opens over the whole screen and closes again', async ({ page, request }) => {
        await login({ page, request });
        await page.goto('/customers/1/');

        await expect(toggle(page)).toHaveAccessibleName('Open the menu');
        await expect(menu(page)).toBeHidden();

        await toggle(page).click();

        await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
        await expect(toggle(page)).toHaveAccessibleName('Close the menu');
        await expect(menu(page)).toBeVisible();
        // Once it has slid in (0.2 s)
        await expect.poll(() => menu(page).boundingBox()).toMatchObject({ x: 0, y: 0, ...phone });

        // The toggle stays on top: the same button closes it
        await toggle(page).click();
        await expect(menu(page)).toBeHidden();

        // A page opened from the menu closes it
        await toggle(page).click();
        await page.getByTestId('main-link-products').click();
        await expect(page).toHaveURL(/\/products\/1\/$/);
        await expect(menu(page)).toBeHidden();
        await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');

        // Open, Tab stays in the menu: the page under it is out of reach (Copilot, PR 50). Its
        // header, not the first element after the menu (the background logo)
        await toggle(page).click();
        await expect(menu(page)).toBeVisible();
        await expect(page.locator('#root > header')).toHaveAttribute('inert', '');

        for (let tab = 0; tab < 25; tab++) {
            await page.keyboard.press('Tab');
            expect(
                await page.evaluate(
                    () =>
                        !!document.activeElement?.closest('nav') ||
                        document.activeElement === document.body
                ),
                'Tab never reaches the page under the open menu'
            ).toBe(true);
        }

        // So does Escape, and the focus goes back to the toggle
        await page.keyboard.press('Escape');
        await expect(menu(page)).toBeHidden();
        await expect(toggle(page)).toBeFocused();
        await expect(page.locator('#root > [inert]:not(nav)')).toHaveCount(0);

        // Back with the menu open closes it, and the page is reachable again (review of PR 50)
        await toggle(page).click();
        await expect(menu(page)).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(/\/customers\/1\/$/);
        await expect(menu(page)).toBeHidden();
        await expect(page.locator('#root > [inert]:not(nav)')).toHaveCount(0);
    });
});

test.describe('on a wide screen', () => {
    test.use({ viewport: desktop });

    test('the menu is the sidebar, without the toggle', async ({ page, request }) => {
        await login({ page, request });
        await page.goto('/customers/1/');

        await expect(menu(page)).toBeVisible();
        await expect(toggle(page)).toBeHidden();
        expect((await menu(page).boundingBox())?.width).toBe(200);
    });

    // A window resized (a tablet turned) past 900 px with the focus in the menu or on the settings'
    // sections: the focused element went with its layout, the focus was nowhere
    test('a resize past the breakpoint keeps the focus in the menu and the sections', async ({
        page,
        request,
    }) => {
        await login({ page, request });
        await page.goto('/customers/1/');

        await page.getByTestId('main-link-products').focus();
        await page.setViewportSize(phone);
        await expect(toggle(page)).toBeFocused();

        await page.setViewportSize(desktop);
        // The toggle is hidden there: the sidebar's link to the page open
        await expect(page.getByTestId('main-link-customers')).toBeFocused();

        // A link of the open phone menu is still there as the sidebar's: the focus stays on it
        // (Copilot review of PR 73)
        await page.setViewportSize(phone);
        await toggle(page).click();
        await page.getByTestId('main-link-products').focus();
        await page.setViewportSize(desktop);
        await expect(page.getByTestId('main-link-products')).toBeFocused();

        await page.goto('/settings/pdf/');
        await page.getByRole('button', { name: 'Pdf settings' }).focus();
        await page.setViewportSize(phone);
        await expect(page.getByTestId('settings-sections')).toBeFocused();

        await page.setViewportSize(desktop);
        await expect(page.getByRole('button', { name: 'Pdf settings' })).toBeFocused();
    });
});

// Issues 69, 62, 65 and 66, and the profile's password eye
test.describe('the background logo, avatars, the profile and the tab title', () => {
    test.describe('on a phone', () => {
        test.use({ viewport: phone, hasTouch: true });

        test('the background logo takes about half the screen’s width, not most of it', async ({
            page,
        }) => {
            await page.goto('/login/');

            const logo = await page.locator('#root > svg').boundingBox();

            expect(logo!.width).toBeLessThanOrEqual(phone.width * 0.55 + 1);
            expect(logo!.x + logo!.width).toBeLessThanOrEqual(phone.width);
        });

        test('the profile: one field per row, each password’s eye inside its box', async ({
            page,
            request,
        }) => {
            await login({ page, request });
            await page.goto('/profile/');

            const fields = page.locator('.general-form .field');
            const name = await fields.nth(0).boundingBox();
            const email = await fields.nth(1).boundingBox();

            expect(email!.y).toBeGreaterThanOrEqual(name!.y + name!.height);

            // The current password's label takes two lines here: its eye sat above the box
            for (const field of await page.locator('.password-field').all()) {
                const box = await field.locator('input').boundingBox();
                const eye = await field.locator('svg').first().boundingBox();

                expect(eye!.y).toBeGreaterThanOrEqual(box!.y);
                expect(eye!.y + eye!.height).toBeLessThanOrEqual(box!.y + box!.height);
                expect(eye!.x + eye!.width).toBeLessThanOrEqual(box!.x + box!.width);
            }
        });
    });

    test.describe('on a wide screen', () => {
        test.use({ viewport: desktop });

        test('the avatars are circles: in the menu and in the users list', async ({
            page,
            request,
        }) => {
            await login({ page, request });
            await page.goto('/users/1/');
            await expect(page.locator('tbody tr').first()).toBeVisible();

            for (const avatar of [
                page.locator('#main-menu [class*="avatar"] img'),
                page.locator('tbody tr').first().locator('[class*="avatar"] img'),
            ]) {
                const box = await avatar.boundingBox();

                expect(box!.width).toBeGreaterThan(0);
                expect(box!.width).toBe(box!.height);
                expect(await avatar.evaluate((img) => getComputedStyle(img).borderRadius)).toBe(
                    '50%'
                );
                expect(await avatar.evaluate((img) => getComputedStyle(img).objectFit)).toBe(
                    'cover'
                );
            }
        });

        test('the profile: name and email side by side, the passwords under them', async ({
            page,
            request,
        }) => {
            await login({ page, request });
            await page.goto('/profile/');

            const fields = page.locator('.general-form .field');
            const [name, email, password, current] = await Promise.all(
                [0, 1, 2, 3].map((index) => fields.nth(index).boundingBox())
            );

            expect(email!.y).toBe(name!.y);
            expect(email!.x).toBeGreaterThan(name!.x + name!.width);
            expect(current!.y).toBe(password!.y);
            expect(password!.y).toBeGreaterThan(name!.y);
        });

        test('the tab names the page, the company and Custoro', async ({ page, request }) => {
            await login({ page, request });
            await page.goto('/customers/1/');

            // The signed-in company, as the menu shows it (both come from the same login)
            const company = (await page.getByTestId('company-name').textContent())?.trim();

            expect(company).toBeTruthy();
            await expect(page).toHaveTitle(`Customers · ${company} · Custoro`);

            await page.goto('/profile/');
            await expect(page).toHaveTitle(`Profile · ${company} · Custoro`);
        });
    });
});
