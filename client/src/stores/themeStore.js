import { create } from 'zustand';

function applyThemeToDom(theme) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

const initialTheme =
  typeof window !== 'undefined'
    ? localStorage.getItem('skyguard_theme') || 'light'
    : 'light';

if (typeof document !== 'undefined') {
  applyThemeToDom(initialTheme);
}

export const useThemeStore = create((set, get) => ({
  theme: initialTheme, // 'light' (earthy green) | 'dark' (deep forest night)
  setTheme: (theme) => {
    localStorage.setItem('skyguard_theme', theme);
    applyThemeToDom(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    get().setTheme(next);
  }
}));
