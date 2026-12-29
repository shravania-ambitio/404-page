"use client";
// For the main Next.js site: replaces app/not-found.js. HANDOFF.md says where the other files go.
import { useEffect, useRef } from "react";
import { mountLighthouse } from "@/components/lost-page/lighthouse";
import "@/components/lost-page/lost-page.css";

export default function NotFound() {
  const root = useRef(null);
  useEffect(() => mountLighthouse(root.current), []);

  return (
    <main className="lost" ref={root}>
      <canvas className="lost__scene" aria-hidden="true" />
      <a className="lost__logo" href="/">
        <img src="/lost-page/ambitio-logo.svg" alt="Ambitio home" width="172" height="36" />
      </a>
      <div className="lost__copy" data-lost-copy>
        <h1 className="lost__title">
          This link is broken.{" "}
          <em>
            <img src="/lost-page/get-you-home.svg" alt="Let’s get you home." />
          </em>
        </h1>
        <p className="lost__text">The page may have moved. Start again from home, or tell us what you need.</p>
        <div className="lost__ways">
          <a className="lost__button lost__button--dark" href="/">Go to the home page</a>
          <a className="lost__button lost__button--white" href="/contact-us/">Talk to us</a>
        </div>
      </div>
    </main>
  );
}
