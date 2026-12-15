export function getExpandedSheetStateFromDrag(deltaY: number, current: boolean, threshold = 28): boolean {
  if (deltaY <= -threshold) return true;
  if (deltaY >= threshold) return false;
  return current;
}

export function getRouteInstructionCardCopy(instruction: string): { title: string; description: string } {
  const separatorIndex = instruction.indexOf(" · ");
  if (separatorIndex > 0) {
    return {
      title: instruction.slice(0, separatorIndex).trim(),
      description: instruction.slice(separatorIndex + 3).trim(),
    };
  }

  if (/прибуд|пункт назначения/i.test(instruction)) {
    return { title: "Прибытие", description: instruction.trim() };
  }

  return { title: "До отеля", description: instruction.trim() };
}
