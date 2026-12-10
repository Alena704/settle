import Image from "next/image";

type CornerPosition = "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

type CornerMarksProps = {
  classNames: Record<CornerPosition, string>;
  color?: "black" | "white";
};

const positions: CornerPosition[] = ["topLeft", "topRight", "bottomLeft", "bottomRight"];

export function CornerMarks({ classNames, color = "black" }: CornerMarksProps) {
  const src = color === "white"
    ? "/assets/bookings/corner.svg"
    : "/assets/bookings/details/corner-bracket.svg";

  return (
    <>
      {positions.map((position) => (
        <Image key={position} className={classNames[position]} src={src} alt="" width={24} height={24} />
      ))}
    </>
  );
}
