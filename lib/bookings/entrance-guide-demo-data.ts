export type EntranceGuideLandmark = {
  title: string;
  photo: string;
  imagePosition?: "center" | "bottom";
  imageCrop?: {
    width: number;
    height: number;
    x: number;
    y: number;
  };
};

export type EntranceGuideContent = {
  photo: string;
  instruction: string;
  landmarks: EntranceGuideLandmark[];
};

// Temporary presentation data keyed by hotels.slug. A future Supabase source can
// return this same shape without changing the screen component.
const localEntranceGuides: Record<string, EntranceGuideContent> = {
  "hotel-severny-demo": {
    photo: "/assets/bookings/entrance/northern/entrance.png",
    instruction: "Главный вход находится со стороны улицы. Ориентируйтесь на вывеску отеля и стеклянные двери у центрального входа.",
    landmarks: [
      {
        title: "Здание отеля с улицы",
        photo: "/assets/bookings/entrance/northern/building-from-street.png",
      },
      {
        title: "Вывеска над входом",
        photo: "/assets/bookings/entrance/northern/sign-above-entrance.png",
        imageCrop: {
          width: 0.6262259483337402,
          height: 0.5011594295501709,
          x: 0.19117066264152527,
          y: 0.15005725622177124,
        },
      },
      {
        title: "Стеклянные двери",
        photo: "/assets/bookings/entrance/northern/glass-doors.png",
        imagePosition: "bottom",
      },
    ],
  },
};

export function getEntranceGuideDemoData(hotelSlug: string): EntranceGuideContent | null {
  return localEntranceGuides[hotelSlug] ?? null;
}
