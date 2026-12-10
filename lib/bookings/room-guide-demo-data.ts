export type RoomWayfindingDemo = {
  directions: { title: string; description: string }[];
  floorTitle: string;
  floorDescription: string;
  photo: string;
};

// В макетах Figma есть инструкции и фото только для демонстрационного
// «Северного». Для других отелей этот источник не возвращает данные.
const roomWayfindingByHotel: Record<string, Omit<RoomWayfindingDemo, "floorTitle" | "floorDescription">> = {
  "hotel-severny-demo": {
    directions: [
      {
        title: "На лифте",
        description: "Лифт находится справа от главного входа. Поднимитесь на этаж.",
      },
      {
        title: "По лестнице",
        description: "Лестница находится слева от лифта. Поднимитесь на этаж.",
      },
    ],
    photo: "/assets/bookings/room/hallway-directions.png",
  },
};

export function getRoomWayfindingDemo(
  hotelSlug: string,
  floor: number | null,
  roomNumber: string | null,
): RoomWayfindingDemo | null {
  const demo = roomWayfindingByHotel[hotelSlug];
  if (!demo || floor === null || !roomNumber) return null;

  return {
    ...demo,
    directions: demo.directions.map((direction) => ({
      ...direction,
      description: direction.description.replace("на этаж", `на ${floor} этаж`),
    })),
    floorTitle: floor === 3 ? "На третьем этаже" : `На этаже ${floor}`,
    floorDescription: `Следуйте указателям к номерам. Найдите дверь с номером ${roomNumber}.`,
  };
}
