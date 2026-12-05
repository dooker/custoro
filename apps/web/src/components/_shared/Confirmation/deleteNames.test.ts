import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RESOURCE } from '../../../variables';

// The delete question ends with the thing's name, `${resource}.singular` (Confirmation.tsx): every
// resource a delete is asked for needs it in every language, or the question shows the key itself
// ("this worksheets-per-customer.singular?", issue 56)
const deleted = [
    RESOURCE.CUSTOMERS,
    RESOURCE.PRODUCTS,
    RESOURCE.USERS,
    RESOURCE.USER_AVATAR,
    RESOURCE.WORKSHEETS_PER_CUSTOMER,
    RESOURCE.INVOICE,
];

const texts = (language: string) =>
    JSON.parse(
        readFileSync(resolve(__dirname, `../../../../public/locales/${language}.json`), 'utf8')
    ) as Record<string, unknown>;

const lookUp = (tree: Record<string, unknown>, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree);

describe('the delete question names what is deleted', () => {
    it.each(['en', 'et', 'fun'])('in %s', (language) => {
        const tree = texts(language);

        for (const resource of deleted) {
            expect(lookUp(tree, `${resource}.singular`), `${language}: ${resource}`).toEqual(
                expect.any(String)
            );
        }
    });
});
