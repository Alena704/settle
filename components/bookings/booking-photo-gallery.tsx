"use client";

import Image from "next/image";
import { useState } from "react";
import type { BookingPhotoView } from "@/lib/bookings/data";
import styles from "@/app/bookings/details.module.css";

export default function BookingPhotoGallery({ photos, hotelName, fallbackPhoto }: { photos: BookingPhotoView[]; hotelName: string; fallbackPhoto: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const gallery = photos.length ? photos : [{ src: fallbackPhoto, alt: `Фотография отеля ${hotelName}` }];

  return (
    <div className={styles.gallery} aria-label={`Фотографии отеля ${hotelName}`}>
      <div
        className={styles.galleryTrack}
        onScroll={(event) => {
          const track = event.currentTarget;
          setActiveIndex(Math.min(gallery.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
        }}
      >
        {gallery.map((photo, index) => (
          <div className={styles.gallerySlide} key={`${photo.src}-${index}`}>
            <Image src={photo.src} alt={photo.alt || `Фотография отеля ${hotelName}`} fill sizes="(max-width: 390px) 82vw, 318px" unoptimized priority={index === 0} />
          </div>
        ))}
      </div>
      <div className={styles.galleryShade} aria-hidden="true" />
      <span className={styles.galleryCount} aria-live="polite">{activeIndex + 1}/{gallery.length}</span>
    </div>
  );
}
