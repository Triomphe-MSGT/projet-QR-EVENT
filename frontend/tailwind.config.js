import animate from "tailwindcss-animate";

/**
 * Système de design QR-Event : orange de la marque et dégradé « coucher de soleil »
 * (orange → corail → framboise), gris neutres, grands arrondis,
 * titres en Bricolage Grotesque et texte en Inter.
 */
export default {
  darkMode: "class",
  // Survol : seulement quand l'appareil sait survoler (souris). Sur iPhone, un toucher ne laisse plus l'effet « collé ».
  future: { hoverOnlyWhenSupported: true },
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // Écran entier : « 100vh » compte la barre d'adresse de Safari (page trop haute) ; « dvh » suit la partie visible
      minHeight: { screen: ["100vh", "100dvh"] },
      colors: {
        // Jetons shadcn/ui (variables CSS définies dans src/index.css)
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        coral: "#FF4D3D",
        berry: "#E6246E",
        // Gris de l'interface : variables CSS, inversées en thème sombre (voir src/index.css)
        ink: {
          50: "rgb(var(--ink-50) / <alpha-value>)",
          100: "rgb(var(--ink-100) / <alpha-value>)",
          200: "rgb(var(--ink-200) / <alpha-value>)",
          300: "rgb(var(--ink-300) / <alpha-value>)",
          400: "rgb(var(--ink-400) / <alpha-value>)",
          500: "rgb(var(--ink-500) / <alpha-value>)",
          600: "rgb(var(--ink-600) / <alpha-value>)",
          700: "rgb(var(--ink-700) / <alpha-value>)",
          800: "rgb(var(--ink-800) / <alpha-value>)",
          900: "rgb(var(--ink-900) / <alpha-value>)",
          950: "rgb(var(--ink-950) / <alpha-value>)",
        },
        // Fond des cartes, barres et feuilles (blanc en clair, gris très foncé en sombre)
        surface: "rgb(var(--surface) / <alpha-value>)",
        // Fond de page
        page: "rgb(var(--page) / <alpha-value>)",
        // Élément à fort contraste (puce active, bouton sombre) et son texte
        inverse: { DEFAULT: "rgb(var(--inverse) / <alpha-value>)", foreground: "rgb(var(--on-inverse) / <alpha-value>)" },
        // Noir fixe, quel que soit le thème (voiles sur photos, écran de scan)
        night: "#0B0F1A",
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Bricolage Grotesque Variable", "Inter Variable", "system-ui", "sans-serif"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
        xl: "0.875rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.06)",
        lift: "0 8px 24px -8px rgba(15, 23, 42, 0.18)",
        bar: "0 -1px 0 rgba(15, 23, 42, 0.06), 0 -8px 24px -12px rgba(15, 23, 42, 0.12)",
        float: "0 12px 40px -12px rgba(11, 15, 26, 0.35)",
        glow: "0 10px 30px -10px rgba(255, 77, 61, 0.65)",
      },
      keyframes: {
        "scan-laser": {
          "0%": { top: "0" },
          "100%": { top: "calc(100% - 4px)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "sheet-up": {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
        "splash-bar": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(300%)" },
        },
      },
      backgroundImage: {
        sunset: "linear-gradient(135deg, #FF8A1F 0%, #FF4D3D 55%, #E6246E 100%)",
        "fade-b": "linear-gradient(180deg, rgba(11,15,26,0) 35%, rgba(11,15,26,.55) 70%, rgba(11,15,26,.9) 100%)",
      },
      animation: {
        "scan-laser": "scan-laser 2.5s linear infinite alternate",
        "fade-up": "fade-up .25s ease-out both",
        "sheet-up": "sheet-up .3s cubic-bezier(.2,.8,.2,1) both",
        "splash-bar": "splash-bar 1.1s ease-in-out infinite",
      },
    },
  },
  plugins: [animate],
};
