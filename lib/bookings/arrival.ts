export const HOTEL_ARRIVAL_RADIUS_METERS = 25;
export const MAX_ARRIVAL_ACCURACY_METERS = 25;

export type LatitudeLongitude = readonly [latitude: number, longitude: number];

function distanceMeters(first: LatitudeLongitude, second: LatitudeLongitude) {
  const radians = Math.PI / 180;
  const latitudeDelta = (second[0] - first[0]) * radians;
  const longitudeDelta = (second[1] - first[1]) * radians;
  const firstLatitude = first[0] * radians;
  const secondLatitude = second[0] * radians;
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function isValidPoint(point: LatitudeLongitude) {
  return Number.isFinite(point[0]) && Math.abs(point[0]) <= 90
    && Number.isFinite(point[1]) && Math.abs(point[1]) <= 180;
}

export function confirmsHotelArrival(
  currentPosition: LatitudeLongitude,
  accuracyMeters: number,
  destination: LatitudeLongitude,
  testMode = false,
) {
  if (testMode || !isValidPoint(currentPosition) || !isValidPoint(destination)) return false;
  if (!Number.isFinite(accuracyMeters) || accuracyMeters < 0 || accuracyMeters > MAX_ARRIVAL_ACCURACY_METERS) return false;
  return distanceMeters(currentPosition, destination) <= HOTEL_ARRIVAL_RADIUS_METERS;
}
