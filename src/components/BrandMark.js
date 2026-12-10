// The site's mark: a crowned A, the same shape as the favicon and the
// home-screen icon (src/app/favicon.ico, src/app/apple-icon.png), traced to a
// single path so it stays sharp at any size. It takes the text colour
// (currentColor), so it follows its link's hover. Decorative: put it inside a
// link or heading that already has a text name.
//
// The shape is 59 units wide by 100 tall: size it by height (h-*) and let the
// width follow with w-auto.
export default function BrandMark({ className = "" }) {
  return (
    <svg
      viewBox="-0.1 -0.1 59.1 100.2"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        fill="currentColor"
        d="M29.45 -0.07L20.74 8.20L20.83 8.33L21.81 8.44L23.06 8.89L23.89 9.39L24.44 9.86L25.17 10.70L25.58 11.39L25.87 12.08L26.15 13.33L26.16 14.45L26 15.28L25.72 16.11L25.19 17.08L24.62 17.78L23.61 18.62L22.78 19.08L21.95 19.36L20.42 19.51L19.17 19.33L17.64 18.66L16.53 17.73L15.81 16.81L15.24 15.56L15 14.03L15.09 12.92L15.26 12.22L15.14 12.13L3.06 7.75L2.78 7.76L12.36 27.18L12.64 27.31L46.67 27.19L56.46 7.50L56.43 7.36L44.58 11.63L44.41 11.81L44.62 12.50L44.74 13.47L44.59 15L44.07 16.39L43.20 17.62L41.95 18.67L40.42 19.33L39.03 19.51L37.50 19.35L36.67 19.05L35.70 18.52L34.94 17.92L34.11 16.95L33.58 15.97L33.27 15L33.16 14.45L33.13 13.33L33.26 12.36L33.58 11.39L34.12 10.42L34.56 9.86L35.14 9.29L36.11 8.61L37.08 8.17L38 7.92ZM12.64 33.43L12.48 33.61L12.41 47.78L12.14 57.78L11.96 60.28L11.59 62.92L11.02 65.42L10.31 67.64L9.19 70.28L8.11 72.36L6.72 74.72L4.48 78.06L2.52 80.70L0.14 83.61L-0.03 99.58L1.53 98.66L4.45 96.57L6.39 95.02L9.17 92.52L12.12 89.45L13.65 87.64L16.01 84.58L17.53 82.36L18.80 80.28L20.20 77.64L21.16 75.56L22.69 71.39L23.89 66.60L34.72 66.58L34.90 66.67L36.35 72.22L37.88 76.25L38.85 78.33L40.37 81.11L43.02 85.14L44.95 87.64L47.06 90.14L50.70 93.80L54.31 96.84L57.22 98.94L58.89 99.95L58.79 84.03L54.96 79.17L53.03 76.39L51.21 73.47L49.67 70.56L48.71 68.33L47.89 65.83L47.45 64.03L46.93 60.56L46.75 57.78L46.50 48.47L46.42 33.89L46.35 33.47Z"
      />
    </svg>
  );
}
