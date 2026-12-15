import { describe, expect, it, vi } from "vitest";
import { getCameraFailureKind, getRoomNavigationSteps, requestEnvironmentCamera } from "@/lib/bookings/room-navigation";
import type { RoomWayfindingDemo } from "@/lib/bookings/room-guide-demo-data";
import { getExpandedSheetStateFromDrag, getRouteInstructionCardCopy } from "@/lib/bookings/route-sheet";

const wayfinding: RoomWayfindingDemo = {
  directions: [
    { title: "На лифте", description: "Лифт справа." },
    { title: "По коридору", description: "Идите до конца." },
  ],
  floorTitle: "На третьем этаже",
  floorDescription: "Найдите дверь с номером 305.",
  photo: "/demo.png",
};

describe("room AR navigation helpers", () => {
  it("uses the existing hotel directions and finishes with its room guidance", () => {
    expect(getRoomNavigationSteps(wayfinding)).toEqual([
      { title: "На лифте", description: "Лифт справа." },
      { title: "По коридору", description: "Идите до конца." },
      { title: "На третьем этаже", description: "Найдите дверь с номером 305." },
    ]);
  });

  it.each([
    ["NotAllowedError", "permission-denied"],
    ["PermissionDeniedError", "permission-denied"],
    ["NotFoundError", "camera-missing"],
    ["NotSupportedError", "unsupported"],
    ["NotReadableError", "unavailable"],
    [undefined, "unavailable"],
  ] as const)("classifies camera error %s", (name, expected) => {
    expect(getCameraFailureKind(name)).toBe(expected);
  });

  it("requests the rear-facing camera first", async () => {
    const stream = {} as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    await expect(requestEnvironmentCamera({ getUserMedia } as unknown as MediaDevices)).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(getUserMedia.mock.calls[0][0].video).toMatchObject({ facingMode: { exact: "environment" } });
  });

  it("falls back to the preferred environment camera when exact mode is unavailable", async () => {
    const stream = {} as MediaStream;
    const fallbackError = new Error("unsupported constraint");
    fallbackError.name = "OverconstrainedError";
    const getUserMedia = vi.fn().mockRejectedValueOnce(fallbackError).mockResolvedValueOnce(stream);
    await expect(requestEnvironmentCamera({ getUserMedia } as unknown as MediaDevices)).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia.mock.calls[1][0].video).toMatchObject({ facingMode: { ideal: "environment" } });
  });

  it("does not retry a denied camera permission as a different camera request", async () => {
    const denied = new DOMException("Camera access denied", "NotAllowedError");
    const getUserMedia = vi.fn().mockRejectedValue(denied);
    await expect(requestEnvironmentCamera({ getUserMedia } as unknown as MediaDevices)).rejects.toBe(denied);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });
});

describe("route instruction sheet drag", () => {
  it("expands for upward swipes and collapses for downward swipes", () => {
    expect(getExpandedSheetStateFromDrag(-40, false)).toBe(true);
    expect(getExpandedSheetStateFromDrag(40, true)).toBe(false);
  });

  it("does not change state for short pointer movements", () => {
    expect(getExpandedSheetStateFromDrag(-12, false)).toBe(false);
    expect(getExpandedSheetStateFromDrag(12, true)).toBe(true);
  });
});

describe("outdoor route instruction card copy", () => {
  it("separates the action from a long street name without losing text", () => {
    expect(getRouteInstructionCardCopy("Поверните направо · Проспект Генерала Алексеева, длинный городской участок"))
      .toEqual({ title: "Поверните направо", description: "Проспект Генерала Алексеева, длинный городской участок" });
  });

  it("keeps destination instructions readable when the route has no street name", () => {
    expect(getRouteInstructionCardCopy("Прибудьте к пункту назначения"))
      .toEqual({ title: "Прибытие", description: "Прибудьте к пункту назначения" });
  });
});
