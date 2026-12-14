export const CHASSIS_COLORS = [
  { id: "red", label: "Rojo", hex: "#c40d1c" },
  { id: "blue", label: "Azul", hex: "#1558c0" },
  { id: "black", label: "Negro", hex: "#14151a" },
  { id: "white", label: "Blanco", hex: "#f4f4f4" },
  { id: "silver", label: "Plateado", hex: "#a9afb6" },
  { id: "gray", label: "Gris", hex: "#545960" },
  { id: "green", label: "Verde", hex: "#24543c" },
  { id: "beige", label: "Beige", hex: "#c6ad87" },
] as const;

export type ChassisColor = (typeof CHASSIS_COLORS)[number]["id"];

export function getChassisColor(id?: ChassisColor) {
  return CHASSIS_COLORS.find((color) => color.id === id) ?? CHASSIS_COLORS[0];
}
