const roadTypes = new Set([
  "улица", "ул", "улице", "улицы", "улицу", "улц",
  "проспект", "просп", "пр", "проспекте", "проспекта", "проспекту",
  "переулок", "пер", "переулке", "переулка", "проезд", "проезде",
  "шоссе", "набережная", "наб", "набережной", "площадь", "пл",
  "бульвар", "б-р", "аллея", "аллее", "тупик",
]);

function words(value: string) {
  return value
    .toLocaleLowerCase("ru-RU")
    .replaceAll("ё", "е")
    .match(/[а-яa-z0-9]+/g) ?? [];
}

function roadNameWords(value: string) {
  return words(value).filter((word) => !roadTypes.has(word));
}

function inflectionKey(word: string) {
  if (word.length < 5) return word;
  return word.replace(/(?:иями|ями|ами|ого|ему|ому|ыми|ими|ая|яя|ую|юю|ое|ее|ой|ей|ый|ий|ом|ем|ам|ям|ах|ях|ов|ев|а|я|ы|и|е|у|ю)$/u, "");
}

export function formatRouteInstruction(instruction: string, street: string) {
  const action = instruction.trim();
  const name = street.trim();
  if (!name) return action;
  if (!action) return name;

  const nameWords = roadNameWords(name).map(inflectionKey).filter(Boolean);
  const actionWords = roadNameWords(action).map(inflectionKey);
  const alreadyNamed = nameWords.length > 0 && actionWords.some((_, start) =>
    nameWords.every((word, offset) => actionWords[start + offset] === word),
  );
  return alreadyNamed ? action : `${action} · ${name}`;
}

export function formatRouteDuration(seconds: number) {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return [days > 0 ? `${days} д` : "", hours > 0 ? `${hours} ч` : "", minutes > 0 ? `${minutes} мин` : ""]
      .filter(Boolean)
      .join(" ");
  }
  if (hours === 0) return `${minutes} мин`;
  return minutes ? `${hours} ч ${minutes} мин` : `${hours} ч`;
}
