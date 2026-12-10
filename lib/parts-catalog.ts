/**
 * Fixed catalog of the parts that usually need maintenance, per section.
 *
 * Every section shows all of its catalog parts, even the ones the user never
 * registered. A part becomes a Firestore component (id `cat_<partId>`) the
 * first time the user registers a change or edits it. Components created
 * before the catalog existed (e.g. by the migration) are matched to a part by
 * name through `aliases`.
 */
import { normalizeText, type SectionId } from "@/lib/sections";

export interface CatalogPart {
  id: string;
  section: SectionId;
  name: string;
  /** Key of an icon in lib/part-icons.tsx */
  icon: string;
  /** Suggested interval; the user can change it per car. */
  interval_km: number | null;
  interval_days: number | null;
  /** Lowercase, accent-free phrases used to match free-text names. */
  aliases: string[];
}

type PartDef = Omit<CatalogPart, "section" | "interval_km" | "interval_days" | "aliases"> & {
  km?: number;
  days?: number;
  aliases?: string[];
};

const DEFS: Record<SectionId, PartDef[]> = {
  motor: [
    { id: "aceite_motor", name: "Aceite de motor", icon: "oil", km: 10000, days: 365, aliases: ["aceite de motor", "aceite motor", "aceite", "lubricante", "lubricacion"] },
    { id: "filtro_aceite", name: "Filtro de aceite", icon: "filter", km: 10000, days: 365, aliases: ["filtro de aceite", "filtro aceite"] },
    { id: "filtro_aire", name: "Filtro de aire", icon: "filtro_aire_motor", km: 15000, days: 365, aliases: ["filtro de aire", "filtro aire"] },
    { id: "filtro_habitaculo", name: "Filtro de habitáculo", icon: "filtro_habitaculo", km: 15000, days: 365, aliases: ["filtro de habitaculo", "filtro de polen", "filtro de cabina", "filtro antipolen", "habitaculo", "polen"] },
    { id: "filtro_combustible", name: "Filtro de combustible", icon: "filtro_combustible", km: 30000, days: 730, aliases: ["filtro de combustible", "filtro de nafta", "filtro de gasoil", "filtro combustible"] },
    { id: "bujias", name: "Bujías", icon: "spark", km: 30000, days: 730, aliases: ["bujias", "bujia"] },
    { id: "cables_bujia", name: "Cables de bujía", icon: "cables_bujia", km: 60000, aliases: ["cables de bujia", "cable de bujia", "cables de bujias"] },
    { id: "bobinas", name: "Bobinas de encendido", icon: "bobinas", aliases: ["bobina", "bobinas"] },
    { id: "distribucion", name: "Kit de distribución", icon: "distribucion", km: 60000, days: 1825, aliases: ["kit de distribucion", "correa de distribucion", "distribucion", "cadena de distribucion"] },
    { id: "correa_accesorios", name: "Correa de accesorios", icon: "correa_accesorios", km: 60000, aliases: ["correa de accesorios", "correa poly v", "correa multicanal", "correa del alternador", "correa alternador", "correa"] },
    { id: "refrigerante", name: "Líquido refrigerante", icon: "refrigerante", km: 40000, days: 730, aliases: ["liquido refrigerante", "refrigerante", "anticongelante", "agua del radiador"] },
    { id: "bomba_agua", name: "Bomba de agua", icon: "bomba_agua", km: 60000, aliases: ["bomba de agua"] },
    { id: "termostato", name: "Termostato", icon: "termostato", aliases: ["termostato", "valvula termostatica"] },
    { id: "radiador", name: "Radiador y mangueras", icon: "radiador", aliases: ["radiador", "mangueras", "manguera"] },
    { id: "inyectores", name: "Limpieza de inyectores", icon: "inyectores", km: 40000, aliases: ["inyectores", "inyector", "inyeccion"] },
    { id: "cuerpo_aceleracion", name: "Cuerpo de aceleración", icon: "cuerpo_aceleracion", km: 40000, aliases: ["cuerpo de aceleracion", "cuerpo mariposa", "mariposa"] },
    { id: "bomba_combustible", name: "Bomba de combustible", icon: "bomba_combustible", aliases: ["bomba de combustible", "bomba de nafta", "bomba nafta"] },
    { id: "sonda_lambda", name: "Sonda lambda", icon: "sonda_lambda", aliases: ["sonda lambda", "sensor de oxigeno", "lambda"] },
    { id: "junta_tapa", name: "Junta de tapa de válvulas", icon: "junta_tapa", aliases: ["junta de tapa", "tapa de valvulas", "tapa de cilindros"] },
    { id: "soportes_motor", name: "Soportes de motor", icon: "soportes_motor", aliases: ["soportes de motor", "soporte de motor", "soporte motor"] },
    { id: "embrague", name: "Embrague", icon: "embrague", km: 100000, aliases: ["kit de embrague", "embrague", "disco de embrague", "placa de embrague", "crapodina"] },
    { id: "aceite_caja", name: "Aceite de caja", icon: "aceite_caja", km: 60000, aliases: ["aceite de caja", "aceite de transmision", "aceite caja", "caja de cambios", "atf", "caja", "transmision"] },
    { id: "escape", name: "Sistema de escape", icon: "escape", aliases: ["escape", "silenciador", "cano de escape", "catalizador"] },
  ],
  tren_delantero: [
    { id: "amortiguadores_del", name: "Amortiguadores delanteros", icon: "amortiguadores", km: 60000, aliases: ["amortiguadores delanteros", "amortiguador delantero", "amortiguadores", "amortiguador"] },
    { id: "espirales_del", name: "Espirales delanteros", icon: "suspension", aliases: ["espirales delanteros", "espiral delantero", "espirales", "espiral", "resortes"] },
    { id: "cazoletas", name: "Cazoletas", icon: "cazoletas", aliases: ["cazoletas", "cazoleta", "copelas", "copela"] },
    { id: "rotulas", name: "Rótulas", icon: "rotulas", aliases: ["rotulas", "rotula"] },
    { id: "extremos_direccion", name: "Extremos de dirección", icon: "extremos_direccion", aliases: ["extremos de direccion", "extremo de direccion", "extremos", "extremo"] },
    { id: "axiales", name: "Axiales de dirección", icon: "axiales", aliases: ["axiales", "axial"] },
    { id: "bujes_parrilla", name: "Bujes de parrilla", icon: "bujes_parrilla", aliases: ["bujes de parrilla", "buje de parrilla", "parrilla", "parrillas", "bujes", "buje"] },
    { id: "bieletas", name: "Bieletas", icon: "bieletas", aliases: ["bieletas", "bieleta", "barra estabilizadora delantera"] },
    { id: "homocineticas", name: "Homocinéticas", icon: "homocineticas", aliases: ["homocineticas", "homocinetica", "junta homocinetica"] },
    { id: "fuelles", name: "Fuelles de homocinética", icon: "fuelles", aliases: ["fuelles", "fuelle", "guardapolvo"] },
    { id: "semiejes", name: "Semiejes", icon: "semiejes", aliases: ["semiejes", "semieje"] },
    { id: "rulemanes_del", name: "Rulemanes delanteros", icon: "rulemanes", aliases: ["rulemanes delanteros", "ruleman delantero", "rulemanes", "ruleman", "rodamientos", "rodamiento", "maza"] },
    { id: "cremallera", name: "Cremallera de dirección", icon: "cremallera", aliases: ["cremallera", "caja de direccion"] },
    { id: "liquido_direccion", name: "Líquido de dirección hidráulica", icon: "liquido_direccion", km: 40000, days: 730, aliases: ["liquido de direccion", "direccion hidraulica", "aceite de direccion"] },
  ],
  tren_trasero: [
    { id: "amortiguadores_tras", name: "Amortiguadores traseros", icon: "amortiguadores", km: 60000, aliases: ["amortiguadores traseros", "amortiguador trasero", "amortiguadores", "amortiguador"] },
    { id: "espirales_tras", name: "Espirales traseros", icon: "suspension", aliases: ["espirales traseros", "espiral trasero", "espirales", "espiral", "elasticos", "resortes"] },
    { id: "bujes_tras", name: "Bujes del eje trasero", icon: "bujes_tras", aliases: ["bujes del eje trasero", "bujes traseros", "buje trasero", "bujes", "buje"] },
    { id: "rulemanes_tras", name: "Rulemanes traseros", icon: "rulemanes", aliases: ["rulemanes traseros", "ruleman trasero", "rulemanes", "ruleman", "rodamientos", "maza"] },
    { id: "barra_tras", name: "Barra estabilizadora trasera", icon: "barra_tras", aliases: ["barra estabilizadora", "bieletas traseras", "bieleta trasera"] },
    { id: "diferencial", name: "Aceite de diferencial", icon: "diferencial", km: 60000, aliases: ["aceite de diferencial", "diferencial"] },
  ],
  frenos: [
    { id: "pastillas_del", name: "Pastillas delanteras", icon: "pastillas", km: 30000, aliases: ["pastillas delanteras", "pastilla delantera", "pastillas de freno", "pastillas", "pastilla"] },
    { id: "discos_del", name: "Discos delanteros", icon: "discos", km: 60000, aliases: ["discos delanteros", "disco delantero", "discos de freno", "discos", "disco"] },
    { id: "pastillas_tras", name: "Pastillas traseras", icon: "pastillas", km: 40000, aliases: ["pastillas traseras", "pastilla trasera"] },
    { id: "discos_tras", name: "Discos traseros", icon: "discos", km: 80000, aliases: ["discos traseros", "disco trasero"] },
    { id: "cintas", name: "Cintas y campanas", icon: "cintas", km: 60000, aliases: ["cintas", "cinta", "campanas", "campana", "zapatas", "zapata"] },
    { id: "liquido_frenos", name: "Líquido de frenos", icon: "liquido_frenos", km: 40000, days: 730, aliases: ["liquido de frenos", "liquido de freno", "liquido frenos", "dot 4", "dot4"] },
    { id: "calipers", name: "Calipers", icon: "calipers", aliases: ["calipers", "caliper", "pinzas", "pinza", "mordaza"] },
    { id: "flexibles", name: "Flexibles de freno", icon: "flexibles", aliases: ["flexibles", "flexible"] },
    { id: "freno_mano", name: "Freno de mano", icon: "handbrake", aliases: ["freno de mano", "cable de freno de mano"] },
  ],
  neumaticos: [
    { id: "cubiertas_del", name: "Cubiertas delanteras", icon: "tire", km: 50000, days: 1825, aliases: ["cubiertas delanteras", "neumaticos delanteros", "cubiertas", "cubierta", "neumaticos", "neumatico", "gomas"] },
    { id: "cubiertas_tras", name: "Cubiertas traseras", icon: "tire", km: 50000, days: 1825, aliases: ["cubiertas traseras", "neumaticos traseros"] },
    { id: "rotacion", name: "Rotación", icon: "rotacion", km: 10000, aliases: ["rotacion"] },
    { id: "alineacion", name: "Alineación", icon: "alineacion", km: 10000, days: 365, aliases: ["alineacion", "tren delantero alineado"] },
    { id: "balanceo", name: "Balanceo", icon: "balanceo", km: 10000, days: 365, aliases: ["balanceo"] },
    { id: "presion", name: "Presión de neumáticos", icon: "gauge", days: 30, aliases: ["presion", "inflado", "calibracion"] },
    { id: "auxilio", name: "Rueda de auxilio", icon: "auxilio", days: 365, aliases: ["rueda de auxilio", "auxilio"] },
    { id: "llantas", name: "Llantas", icon: "wheel", aliases: ["llantas", "llanta"] },
  ],
  electrico: [
    { id: "bateria", name: "Batería", icon: "battery", days: 1460, aliases: ["bateria"] },
    { id: "alternador", name: "Alternador", icon: "alternador", aliases: ["alternador"] },
    { id: "arranque", name: "Motor de arranque", icon: "arranque", aliases: ["motor de arranque", "arranque", "burro"] },
    { id: "aire_acondicionado", name: "Aire acondicionado", icon: "aire_acondicionado", days: 730, aliases: ["aire acondicionado", "carga de gas", "gas del aire", "climatizador"] },
    { id: "compresor_ac", name: "Compresor de A/A", icon: "compresor_ac", aliases: ["compresor"] },
    { id: "calefaccion", name: "Calefacción", icon: "calefaccion", aliases: ["calefaccion", "calefactor", "radiador de calefaccion"] },
    { id: "electroventilador", name: "Electroventilador", icon: "electroventilador", aliases: ["electroventilador", "ventilador"] },
    { id: "luces_del", name: "Luces delanteras", icon: "luces_del", aliases: ["luces delanteras", "lamparas delanteras", "luz baja", "luz alta", "faros", "faro", "optica", "opticas", "lamparas", "lampara", "luces", "luz"] },
    { id: "luces_tras", name: "Luces traseras", icon: "luces_tras", aliases: ["luces traseras", "lamparas traseras", "luz de freno", "luz de giro", "giro"] },
    { id: "fusibles", name: "Fusibles y relés", icon: "fusibles", aliases: ["fusibles", "fusible", "reles", "rele"] },
    { id: "bocina", name: "Bocina", icon: "bocina", aliases: ["bocina"] },
    { id: "levantavidrios", name: "Levantavidrios", icon: "levantavidrios", aliases: ["levantavidrios", "levanta vidrios", "alzacristales"] },
  ],
  carroceria: [
    { id: "escobillas", name: "Escobillas limpiaparabrisas", icon: "escobillas", days: 365, aliases: ["escobillas", "escobilla", "limpiaparabrisas", "plumas"] },
    { id: "liquido_limpia", name: "Líquido limpiaparabrisas", icon: "liquido_limpia", days: 90, aliases: ["liquido limpiaparabrisas", "agua del sapito", "sapito"] },
    { id: "lavado", name: "Lavado", icon: "wash", days: 30, aliases: ["lavado", "lavadero"] },
    { id: "encerado", name: "Encerado y pulido", icon: "encerado", days: 180, aliases: ["encerado", "pulido", "cera", "tratamiento ceramico"] },
    { id: "tapizados", name: "Limpieza de tapizados", icon: "tapizados", days: 365, aliases: ["tapizados", "tapizado", "interior", "alfombras"] },
    { id: "lubricacion_cerraduras", name: "Bisagras y cerraduras", icon: "lubricacion_cerraduras", days: 365, aliases: ["bisagras", "bisagra", "cerraduras", "cerradura"] },
    { id: "burletes", name: "Burletes", icon: "burletes", aliases: ["burletes", "burlete"] },
    { id: "pintura", name: "Chapa y pintura", icon: "pintura_automotriz", aliases: ["chapa y pintura", "pintura", "chapa", "retoque"] },
    { id: "matafuego", name: "Matafuego", icon: "extinguisher", days: 365, aliases: ["matafuego", "matafuegos", "extintor"] },
  ],
};

export const PARTS_CATALOG: CatalogPart[] = (Object.entries(DEFS) as Array<[SectionId, PartDef[]]>).flatMap(
  ([section, defs]) =>
    defs.map(({ km, days, aliases, ...def }) => ({
      ...def,
      section,
      interval_km: km ?? null,
      interval_days: days ?? null,
      aliases: aliases ?? [normalizeText(def.name)],
    }))
);

export const CATALOG_BY_ID: Record<string, CatalogPart> = Object.fromEntries(
  PARTS_CATALOG.map((p) => [p.id, p])
);

export function partsOfSection(section: SectionId): CatalogPart[] {
  return PARTS_CATALOG.filter((p) => p.section === section);
}

/** Firestore id of the component created for a catalog part. */
export const catalogComponentId = (partId: string) => `cat_${partId}`;

const ACTION_PREFIX =
  /^(cambio|cambios|reemplazo|recambio|service|servicio|revision|control|chequeo|mantenimiento|limpieza|carga|reparacion)( de| del| a| al)? /;

function cleanName(name: string): string {
  return normalizeText(name)
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(ACTION_PREFIX, "")
    .replace(/^(el|la|los|las) /, "");
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Catalog part a free-text name refers to, within a section. The longest
 * matching alias wins, so "filtro de aceite" beats "aceite".
 */
export function matchCatalogPart(name: string, section: SectionId): CatalogPart | null {
  const n = cleanName(name);
  if (!n) return null;
  let best: { part: CatalogPart; len: number } | null = null;
  for (const part of partsOfSection(section)) {
    for (const alias of [normalizeText(part.name), ...part.aliases]) {
      if (best && alias.length <= best.len) continue;
      if (new RegExp(`(^| )${escapeRe(alias)}( |$)`).test(n)) best = { part, len: alias.length };
    }
  }
  return best?.part ?? null;
}
