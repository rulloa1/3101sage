// Light (the original bone-and-white look) is the default; staff can switch a
// device to the dark shell. The choice is per device. index.html applies it
// before the app loads so the page never flashes the wrong theme.
const KEY = 'roomsync_theme';

export function getTheme() {
    try {
        return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
    } catch (e) {
        return 'light';
    }
}

export function applyTheme(theme) {
    const root = document.documentElement;
    root.classList.toggle('theme-dark', theme === 'dark');
    root.classList.toggle('theme-light', theme !== 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#101417' : '#f7f5f1');
    try {
        localStorage.setItem(KEY, theme);
    } catch (e) {}
}
