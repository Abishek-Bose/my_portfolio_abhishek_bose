import { ImageResponse } from "next/og";

// twitter-image.js reuses this image but declares its own copy of these
// exports; keep the two files in sync.
export const alt = "Abishek Bose - Senior Full Stack Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 80px",
          background: "#060609",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "#8a8a93", letterSpacing: 4 }}>
          [PORTFOLIO]
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 24,
            // Name renders at most ~7.3x font-size wide (measured with the longer
            // spelling, so it is a safe bound); 128px keeps it on one line
            // inside the 1040px content box.
            fontSize: 128,
            whiteSpace: "nowrap",
            letterSpacing: -5,
            lineHeight: 1,
            // Solid fill: gradient text via background-clip is unreliable in satori.
            color: "#57c122",
            // The bundled font is regular-only (fontWeight is ignored), so a
            // same-colour stroke fakes the bold weight without loading a font.
            WebkitTextStroke: "3px #57c122",
          }}
        >
          ABISHEK BOSE
        </div>
        <div style={{ display: "flex", marginTop: 32, fontSize: 56, color: "#e7e9ec" }}>
          Senior Full Stack Developer
        </div>
      </div>
    ),
    { ...size },
  );
}
