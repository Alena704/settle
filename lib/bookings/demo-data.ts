export type BookingStatus = "current" | "upcoming" | "completed";

export type BookingCardData = {
  id: string;
  hotelName: string;
  city: string;
  checkIn: string;
  checkOut: string;
  photo: string;
  status: BookingStatus;
  paymentStatus?: "unpaid" | "partially_paid" | "paid";
  totalAmount?: number;
  paidAmount?: number;
};

function dateOffset(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), `${date.getMonth() + 1}`.padStart(2, "0"), `${date.getDate()}`.padStart(2, "0")].join("-");
}

export const demoBookings: BookingCardData[] = [
  {
    id: "SETTLE-DEMO-CURRENT",
    hotelName: "Отель «Северный»",
    city: "Калининград",
    checkIn: dateOffset(0),
    checkOut: dateOffset(3),
    photo: "/assets/bookings/severny-original.png",
    status: "current",
    paymentStatus: "unpaid",
    totalAmount: 18000,
    paidAmount: 0,
  },
  {
    id: "SETTLE-DEMO-PARTIAL",
    hotelName: "Апарт-отель River",
    city: "Казань",
    checkIn: dateOffset(15),
    checkOut: dateOffset(18),
    photo: "/assets/bookings/river-original.png",
    status: "upcoming",
    paymentStatus: "partially_paid",
    totalAmount: 12000,
    paidAmount: 8000,
  },
  {
    id: "SETTLE-DEMO-PAID",
    hotelName: "Blue Ocean Hotel",
    city: "Сочи",
    checkIn: dateOffset(15),
    checkOut: dateOffset(18),
    photo: "/assets/bookings/blue-ocean-original.png",
    status: "upcoming",
    paymentStatus: "paid",
    totalAmount: 12000,
    paidAmount: 12000,
  },
  {
    id: "SETTLE-DEMO-COMPLETED",
    hotelName: "City Hotel",
    city: "Казань",
    checkIn: dateOffset(-113),
    checkOut: dateOffset(-110),
    photo: "/assets/bookings/city-hotel-original.png",
    status: "completed",
    paymentStatus: "paid",
    totalAmount: 9000,
    paidAmount: 9000,
  },
];

const monthFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric" });

export function formatDateRange(start: string, end: string): string {
  const from = new Date(`${start}T12:00:00`);
  const to = new Date(`${end}T12:00:00`);
  const year = to.getFullYear();
  const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  const toMonth = monthFormat.formatToParts(to).find((part) => part.type === "month")?.value;
  if (sameMonth) return `${dateFormat.format(from)}–${dateFormat.format(to)} ${toMonth} ${year}`;

  const fromMonth = monthFormat.formatToParts(from).find((part) => part.type === "month")?.value;
  const firstDate = `${dateFormat.format(from)} ${fromMonth}`;
  const lastDate = `${dateFormat.format(to)} ${toMonth}`;
  return `${firstDate}–${lastDate} ${year}`;
}
