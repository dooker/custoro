// The matchMedia of setup.ts answers from window.innerWidth; setup.ts puts the wide screen back
// after each test
export const wideWidth = 1024;
export const phoneWidth = 375;

/** A phone's screen (mobile first: the drawer menu, the settings' section picker) */
export const asPhone = () => {
    window.innerWidth = phoneWidth;
};
