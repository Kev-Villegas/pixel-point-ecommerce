"use client";

import BannerCarousel from "./BannerCarousel";

export default function BannerWrapper() {
  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 pt-3 md:px-10 md:pt-4">
      <BannerCarousel />
    </div>
  );
}
