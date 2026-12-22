"use client";

import { useEffect, useRef, useState } from "react";
import "./home-landing.css";

const SLIDE_MS = 6000;

const slides = [
  {
    image: "/home/slide-1.webp",
    alt: "A joyful South Indian wedding family group in a church hall with garlands and brass lamps",
    tag: "India's First Psychology-Based Life Partner Platform",
    title: (
      <>
        Find Your <em>Person</em>,
        <br />
        Not Just a Profile
      </>
    ),
    copy: "Soul Connect matches you through personality, values, and emotional intelligence — not just age and salary. Because real compatibility goes deeper.",
    primary: { href: "#register", label: "Start Your Journey ✦" },
    secondary: { href: "#how", label: "See how it works" },
    heading: "h1" as const,
  },
  {
    image: "/home/slide-2.webp",
    alt: "A smiling couple toasting at sunset on a flower-strewn deck at a seaside honeymoon villa",
    tag: "Vibe Match System",
    title: (
      <>
        Compatibility <em>Beyond</em> the Obvious
      </>
    ),
    copy: "Forget filtering by height and community. Soul Connect measures what actually predicts a happy relationship — across 20+ compatibility dimensions.",
    primary: { href: "#register", label: "Explore Vibe Match" },
    heading: "h2" as const,
  },
  {
    image: "/home/slide-3.webp",
    alt: "A bride and groom exchanging vows in a church ceremony with guests looking on",
    tag: "Video Profiles",
    title: (
      <>
        See the <em>Real Person</em>, Not a Photo
      </>
    ),
    copy: "30-second intro videos and voice notes let you connect with someone's energy before a single message is sent.",
    primary: { href: "#register", label: "Create Your Profile" },
    heading: "h2" as const,
  },
  {
    image: "/home/slide-4.webp",
    alt: "A couple exchanging rice offerings at a traditional Hindu wedding ceremony beside the sacred fire",
    tag: "AI Match Coach",
    title: (
      <>
        Your Personal <em>Relationship</em> Guide
      </>
    ),
    copy: "Get real-time insight into your compatibility, improve your profile, and learn how to start conversations that actually go somewhere.",
    primary: { href: "#register", label: "Meet your coach ✨" },
    heading: "h2" as const,
  },
];

export default function HomeLanding() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

  const go = (next: number) => {
    setIndex((next + slides.length) % slides.length);
  };

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => go(index + 1), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [index, paused]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") go(index - 1);
      if (event.key === "ArrowRight") go(index + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index]);

  return (
    <div className="sc-home" id="top">
      <section
        className={`sc-slider${paused ? " paused" : ""}`}
        aria-roledescription="carousel"
        aria-label="Soul Connect highlights"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(event) => {
          touchX.current = event.touches[0].clientX;
        }}
        onTouchEnd={(event) => {
          if (touchX.current === null) return;
          const delta = event.changedTouches[0].clientX - touchX.current;
          if (Math.abs(delta) > 50) go(index + (delta < 0 ? 1 : -1));
          touchX.current = null;
        }}
      >
        {slides.map((slide, slideIndex) => {
          const Heading = slide.heading;
          return (
            <div
              key={slide.image}
              className={`sc-slide${slideIndex === index ? " on" : ""}`}
            >
              <img
                className="sc-scene"
                src={slide.image}
                alt={slide.alt}
                width={1024}
                height={558}
              />
              <div className="sc-in">
                <div className="sc-txt">
                  <div className="sc-tag">
                    <i />
                    {slide.tag}
                  </div>
                  <Heading>{slide.title}</Heading>
                  <p>{slide.copy}</p>
                  <div className="sc-btns">
                    <a href={slide.primary.href} className="sc-btn p">
                      {slide.primary.label}
                    </a>
                    {slide.secondary ? (
                      <a href={slide.secondary.href} className="sc-btn g">
                        {slide.secondary.label}
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          className="sc-arrow sc-prev"
          aria-label="Previous slide"
          onClick={() => go(index - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="sc-arrow sc-next"
          aria-label="Next slide"
          onClick={() => go(index + 1)}
        >
          ›
        </button>
        <div className="sc-dots">
          {slides.map((slide, slideIndex) => (
            <button
              key={slide.image}
              type="button"
              className={`sc-dot${slideIndex === index ? " on" : ""}${
                slideIndex < index ? " done" : ""
              }`}
              aria-label={`Go to slide ${slideIndex + 1}`}
              style={{ ["--d" as string]: `${SLIDE_MS}ms` }}
              onClick={() => go(slideIndex)}
            >
              <i />
            </button>
          ))}
        </div>
      </section>

      <div className="sc-wrap">
        <div className="sc-stats">
          <div className="sc-stat">
            <b>2.4L+</b>
            <span>Gen Z members</span>
          </div>
          <div className="sc-stat">
            <b>91%</b>
            <span>Avg. Vibe Match</span>
          </div>
          <div className="sc-stat">
            <b>12K+</b>
            <span>Meaningful connections</span>
          </div>
        </div>
      </div>
    </div>
  );
}
