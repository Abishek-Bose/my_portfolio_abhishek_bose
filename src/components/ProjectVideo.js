"use client";

import { useEffect, useRef } from "react";

// Whether this visitor should get the poster only (reduced motion or Data Saver).
function prefersStill() {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    navigator.connection?.saveData === true
  );
}

export default function ProjectVideo({ src, poster, title, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    // With preload="none", never calling play() means the file is never
    // fetched, so these visitors keep the poster.
    if (!video || prefersStill()) return;

    // preload="none" keeps the file off the network until the card is near.
    const observer = new IntersectionObserver(
      (entries) => {
        // A busy main thread can batch an enter and a leave into one call;
        // the last entry is the current state.
        const entry = entries[entries.length - 1];
        if (entry.isIntersecting) {
          video.play()?.catch(() => {});
        } else {
          video.pause();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(video);

    return () => {
      observer.disconnect();
      video.pause();
    };
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      poster={poster}
      preload="none"
      muted
      loop
      playsInline
      aria-label={`${title} website screen recording`}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}
