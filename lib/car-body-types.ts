/**
 * 3D models the user can pick for their car (home "Mi auto"). The first one is the default.
 * Both are CC BY 4.0: keep the credits shown in Configuración → Créditos.
 */
export const CAR_BODY_TYPES = [
  {
    id: "audi_a4",
    label: "Sedán",
    description: "Clásico y cómodo",
    credit: {
      title: "Audi A4 (B5)",
      author: "Márcio Meireles",
      url: "https://sketchfab.com/3d-models/audi-a4-b5-b5861ddefcb8478b858b3150aa44cd7f",
    },
  },
  {
    id: "porsche_911",
    label: "Deportivo",
    description: "Moderno y bajo",
    credit: {
      title: "2015 - Porsche 911 Carrera S | Mid-Poly",
      author: "chiwei",
      url: "https://sketchfab.com/3d-models/2015-porsche-911-carrera-s-mid-poly-4cef7c1e22ab40fd937507eae9a62cd8",
    },
  },
] as const;

export type CarBodyType = (typeof CAR_BODY_TYPES)[number]["id"];

export function getCarBodyType(id?: string | null) {
  return CAR_BODY_TYPES.find((type) => type.id === id) ?? CAR_BODY_TYPES[0];
}
