"use client";

import { useState } from "react";
import {
  Armchair,
  BatteryFull,
  Cable,
  Car,
  CircleDot,
  ClipboardCheck,
  Cog,
  CreditCard,
  Disc,
  Droplet,
  FileText,
  Files,
  Fan,
  Filter,
  FireExtinguisher,
  Flame,
  Fuel,
  Gauge,
  IdCard,
  KeyRound,
  Lightbulb,
  LifeBuoy,
  Megaphone,
  Orbit,
  RectangleHorizontal,
  ShieldCheck,
  Snowflake,
  Sparkles,
  SprayCan,
  Thermometer,
  Waves,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { catalogPartOf } from "@/lib/garage-parts";
import { normalizeText } from "@/lib/sections";
import { sectionConfig, type VehicleTypeId } from "@/lib/vehicle-types";
import type { CarComponent } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PartIconDef {
  label: string;
  lucide: LucideIcon;
  /**
   * Local 3D illustration. If it cannot load, render the Lucide icon.
   */
  src?: string;
}

const BASE_ICONS = {
  engine: { label: "Motor", lucide: Cog },
  suspension: { label: "Suspensión", lucide: Waves },
  axle: { label: "Eje", lucide: Orbit },
  brake: { label: "Frenos", lucide: Disc },
  tire: { label: "Neumático", lucide: LifeBuoy },
  battery: { label: "Batería", lucide: BatteryFull },
  body: { label: "Carrocería", lucide: Car },
  spark: { label: "Bujía", lucide: Zap },
  oil: { label: "Aceite", lucide: Droplet },
  filter: { label: "Filtro", lucide: Filter },
  air: { label: "Aire", lucide: Wind },
  coolant: { label: "Refrigerante", lucide: Thermometer },
  belt: { label: "Correa", lucide: Cable },
  fan: { label: "Ventilación", lucide: Fan },
  light: { label: "Luces", lucide: Lightbulb },
  ac: { label: "Aire acondicionado", lucide: Snowflake },
  wash: { label: "Limpieza", lucide: Sparkles },
  seat: { label: "Interior", lucide: Armchair },
  fuel: { label: "Combustible", lucide: Flame },
  wheel: { label: "Rueda", lucide: CircleDot },
  steering: { label: "Dirección", lucide: Orbit },
  handbrake: { label: "Freno de mano", lucide: Disc },
  gauge: { label: "Presión", lucide: Gauge },
  fuse: { label: "Fusibles", lucide: Zap },
  horn: { label: "Bocina", lucide: Megaphone },
  extinguisher: { label: "Matafuego", lucide: FireExtinguisher },
  paint: { label: "Pintura", lucide: SprayCan },
  keys: { label: "Cerraduras", lucide: KeyRound },
  generic: { label: "Componente", lucide: Wrench },
  // Documentación (section + document types)
  document: { label: "Documentación", lucide: Files },
  clipboard: { label: "VTV", lucide: ClipboardCheck },
  license: { label: "Registro de conducir", lucide: IdCard },
  insurance: { label: "Seguro", lucide: ShieldCheck },
  idcard: { label: "Cédula", lucide: CreditCard },
  plate: { label: "Patente", lucide: RectangleHorizontal },
  gas: { label: "GNC", lucide: Fuel },
  paper: { label: "Documento", lucide: FileText },
} satisfies Record<string, Omit<PartIconDef, "src">>;

const CUSTOM_ICON_FALLBACKS: Record<string, keyof typeof BASE_ICONS> = {
  tren_delantero: "suspension",
  tren_trasero: "axle",
  seccion_frenos: "brake",
  electrico: "battery",
  filtro_aire_motor: "air",
  filtro_habitaculo: "ac",
  filtro_combustible: "fuel",
  cables_bujia: "spark",
  bobinas: "spark",
  distribucion: "belt",
  correa_accesorios: "belt",
  refrigerante: "coolant",
  bomba_agua: "coolant",
  termostato: "coolant",
  radiador: "coolant",
  inyectores: "fuel",
  cuerpo_aceleracion: "engine",
  bomba_combustible: "fuel",
  sonda_lambda: "engine",
  junta_tapa: "engine",
  soportes_motor: "engine",
  embrague: "engine",
  aceite_caja: "oil",
  escape: "engine",
  amortiguadores: "suspension",
  cazoletas: "suspension",
  rotulas: "axle",
  extremos_direccion: "steering",
  axiales: "steering",
  bujes_parrilla: "axle",
  bieletas: "axle",
  homocineticas: "axle",
  fuelles: "axle",
  semiejes: "axle",
  rulemanes: "wheel",
  cremallera: "steering",
  liquido_direccion: "oil",
  bujes_tras: "axle",
  barra_tras: "axle",
  diferencial: "oil",
  pastillas: "brake",
  discos: "brake",
  cintas: "brake",
  liquido_frenos: "oil",
  calipers: "brake",
  flexibles: "brake",
  rotacion: "tire",
  alineacion: "wheel",
  balanceo: "wheel",
  auxilio: "tire",
  alternador: "battery",
  arranque: "battery",
  aire_acondicionado: "ac",
  compresor_ac: "ac",
  calefaccion: "fan",
  electroventilador: "fan",
  luces_del: "light",
  luces_tras: "light",
  fusibles: "fuse",
  bocina: "horn",
  levantavidrios: "battery",
  escobillas: "wash",
  liquido_limpia: "wash",
  encerado: "wash",
  tapizados: "seat",
  lubricacion_cerraduras: "keys",
  burletes: "body",
  pintura_automotriz: "paint",
  vtv_vehicular: "clipboard",
  seguro_auto: "insurance",
  cedula_vehicular: "idcard",
  patente_impuesto: "plate",
  oblea_gnc: "gas",
  // Motorcycles
  moto: "body",
  chasis_moto: "body",
  motor_moto: "engine",
  transmision: "belt",
  kit_arrastre: "belt",
  lubricacion_cadena: "oil",
  tension_cadena: "generic",
  horquilla: "suspension",
  regulacion_valvulas: "engine",
  carburacion: "fuel",
  aceite_horquilla: "oil",
  rodamientos_direccion: "steering",
  camaras: "tire",
  regulador: "battery",
  cables_moto: "belt",
  caballete: "generic",
  cubierta_moto: "tire",
  faro_moto: "light",
  tren_trasero_moto: "suspension",
  frenos_moto: "brake",
  embrague_moto: "engine",
  escape_moto: "engine",
  retenes_horquilla: "suspension",
  amortiguador_moto: "suspension",
  disco_moto: "brake",
  balanceo_moto: "wheel",
  llanta_moto: "wheel",
  luz_trasera_moto: "light",
  lavado_moto: "wash",
  carenado_moto: "paint",
  arranque_moto: "battery",
  zapatas_moto: "brake",
  vtv_moto: "clipboard",
  seguro_moto: "insurance",
  cedula_moto: "idcard",
  patente_moto: "plate",
};

export const PART_ICONS: Record<string, PartIconDef> = {
  ...Object.fromEntries(
    Object.entries(BASE_ICONS).map(([key, def]) => [key, { ...def, src: `/icons/parts/${key}.webp` }])
  ),
  ...Object.fromEntries(
    Object.entries(CUSTOM_ICON_FALLBACKS).map(([key, fallback]) => [
      key,
      { ...BASE_ICONS[fallback], src: `/icons/parts/custom/${key}.webp` },
    ])
  ),
};

const NAME_RULES: Array<[string, string]> = [
  ["cadena de distribucion", "belt"],
  ["tapa de valvulas", "engine"],
  ["freno de mano", "handbrake"],
  ["matafuego", "extinguisher"],
  ["extintor", "extinguisher"],
  ["vtv", "clipboard"],
  ["fusible", "fuse"],
  ["bocina", "horn"],
  ["presion", "gauge"],
  ["extremo", "steering"],
  ["axial", "steering"],
  ["cremallera", "steering"],
  ["pintura", "paint"],
  ["cerradura", "keys"],
  ["bisagra", "keys"],
  ["bujia", "spark"],
  ["filtro de aire", "air"],
  ["habitaculo", "ac"],
  ["aire acondicionado", "ac"],
  ["filtro", "filter"],
  ["aceite", "oil"],
  ["refrigerante", "coolant"],
  ["anticongelante", "coolant"],
  ["correa", "belt"],
  ["distribucion", "belt"],
  ["bateria", "battery"],
  ["alternador", "battery"],
  ["lampara", "light"],
  ["luz", "light"],
  ["luces", "light"],
  ["pastilla", "brake"],
  ["disco", "brake"],
  ["freno", "brake"],
  ["neumatico", "tire"],
  ["cubierta", "tire"],
  ["rotacion", "tire"],
  ["alineacion", "wheel"],
  ["balanceo", "wheel"],
  ["amortiguador", "suspension"],
  ["espiral", "suspension"],
  ["rotula", "axle"],
  ["bieleta", "axle"],
  ["buje", "axle"],
  ["lavado", "wash"],
  ["tapizado", "seat"],
  ["combustible", "fuel"],
  ["nafta", "fuel"],
];

const MOTORCYCLE_NAME_RULES: Array<[string, string]> = [
  ["cadena de distribucion", "belt"],
  ["tapa de valvulas", "engine"],
  ["lubricacion de cadena", "lubricacion_cadena"],
  ["tensado de cadena", "tension_cadena"],
  ["tension de cadena", "tension_cadena"],
  ["cadena", "kit_arrastre"],
  ["pinon", "kit_arrastre"],
  ["corona", "kit_arrastre"],
  ["aceite de horquilla", "aceite_horquilla"],
  ["reten de horquilla", "retenes_horquilla"],
  ["retenes de horquilla", "retenes_horquilla"],
  ["horquilla", "horquilla"],
  ["valvula", "regulacion_valvulas"],
  ["carburador", "carburacion"],
  ["camara", "camaras"],
  ["caballete", "caballete"],
  ["pata lateral", "caballete"],
  ["regulador", "regulador"],
  ["cubierta", "cubierta_moto"],
  ...NAME_RULES,
];

/** Icon key for a component: explicit icon, else guessed from its name, else its section's. */
export function iconKeyFor(
  name: string,
  explicit?: string | null,
  fallback = "generic",
  type?: VehicleTypeId
): string {
  if (explicit && PART_ICONS[explicit]) return explicit;
  const n = normalizeText(name);
  const rules = type === "motorcycle" ? MOTORCYCLE_NAME_RULES : NAME_RULES;
  for (const [keyword, key] of rules) if (n.includes(keyword)) return key;
  return fallback;
}

/** Catalog artwork (of the vehicle's type) takes precedence over icon keys saved on older components. */
export function iconKeyForComponent(
  component: CarComponent,
  type: VehicleTypeId,
  fallback = component.section ? sectionConfig(component.section, type).icon : "generic"
): string {
  return iconKeyFor(component.name, catalogPartOf(component, type)?.icon ?? component.icon, fallback, type);
}

const SIZES = {
  sm: { box: "size-10 rounded-[14px]", icon: "size-5", img: "size-10" },
  md: { box: "size-14 rounded-[18px]", icon: "size-7", img: "size-14" },
  lg: { box: "size-20 rounded-[24px]", icon: "size-10", img: "size-20" },
};

export function PartIcon({
  iconKey,
  size = "md",
  className,
}: {
  iconKey: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const def = PART_ICONS[iconKey] ?? PART_ICONS.generic;
  const s = SIZES[size];
  const [failedSrc, setFailedSrc] = useState<string>();
  const { src } = def;
  if (src && src !== failedSrc) {
    return (
      <span className={cn("part-icon-artwork relative isolate block shrink-0 overflow-visible", s.img, className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          data-slot="part-icon"
          src={src}
          alt=""
          aria-hidden
          draggable={false}
          decoding="async"
          width={320}
          height={320}
          onError={() => setFailedSrc(src)}
          className="size-full object-contain lg:drop-shadow-[0_8px_10px_rgba(190,20,40,0.25)]"
        />
      </span>
    );
  }
  const Icon = def.lucide;
  return (
    <span
      aria-hidden
      className={cn("badge-3d flex shrink-0 items-center justify-center text-white", s.box, className)}
    >
      <Icon className={cn(s.icon, "drop-shadow-[0_2px_2px_rgba(80,0,10,0.35)]")} strokeWidth={2.2} />
    </span>
  );
}
