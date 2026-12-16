import type { RoomWayfindingDemo } from "@/lib/bookings/room-guide-demo-data";

export type RoomNavigationStep = {
  title: string;
  description: string;
};

export type CameraFailureKind = "permission-denied" | "camera-missing" | "unsupported" | "unavailable";

export async function requestEnvironmentCamera(mediaDevices: Pick<MediaDevices, "getUserMedia">): Promise<MediaStream> {
  const resolution = { width: { ideal: 1280 }, height: { ideal: 720 } };
  try {
    return await mediaDevices.getUserMedia({
      audio: false,
      video: { ...resolution, facingMode: { exact: "environment" } },
    });
  } catch (error) {
    const name = error instanceof DOMException || error instanceof Error ? error.name : null;
    if (getCameraFailureKind(name) === "permission-denied") throw error;
    return mediaDevices.getUserMedia({
      audio: false,
      video: { ...resolution, facingMode: { ideal: "environment" } },
    });
  }
}

export function getRoomNavigationSteps(wayfinding: RoomWayfindingDemo): RoomNavigationStep[] {
  return [
    ...wayfinding.directions.map(({ title, description }) => ({ title, description })),
    { title: wayfinding.floorTitle, description: wayfinding.floorDescription },
  ];
}

export function getCameraFailureKind(errorName: string | null | undefined): CameraFailureKind {
  if (errorName === "NotAllowedError" || errorName === "PermissionDeniedError" || errorName === "SecurityError") {
    return "permission-denied";
  }
  if (errorName === "NotFoundError" || errorName === "DevicesNotFoundError") {
    return "camera-missing";
  }
  if (errorName === "NotSupportedError") return "unsupported";
  return "unavailable";
}
