export const colors = {
  light: {
    background: "#EAF4FC",
    surface: {
      card: "#FFFFFF",
      subtle: "#EAF4FC",
      emphasis: "#1E3A5F",
    },
    text: {
      primary: "#1E3A5F",
      secondary: "#64748B",
      inverse: "#FFFFFF",
      link: "#315E91",
      onAccent: "#101D30",
    },
    accent: {
      primary: "#5B9FE8",
      secondary: "#A9D5F5",
    },
    border: {
      subtle: "#DCE7F1",
    },
    status: {
      error: "#DC2626",
      amber: "#986000",
    },
  },

  dark: {
    background: "#101D30",
    surface: {
      card: "#1D3049",
      subtle: "#263B55",
      emphasis: "#1D3049",
    },
    text: {
      primary: "#F1F7FD",
      secondary: "#B6C7D9",
      inverse: "#F1F7FD",
      link: "#A9D5F5",
      onAccent: "#101D30",
    },
    accent: {
      primary: "#5B9FE8",
      secondary: "#A9D5F5",
    },
    border: {
      subtle: "#3D536D",
    },
    status: {
      error: "#FF9494",
      amber: "#F9C76B",
    },
  },

  // Used in the design but not defined as a color variable.
  additional: {
    errorBackground: "#FEF2F2",
  },
} as const;

export type ColorTheme = "light" | "dark";
export type ThemeColors = (typeof colors)[ColorTheme];
