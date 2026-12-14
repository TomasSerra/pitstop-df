import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { MeshoptDecoder } from "meshoptimizer";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { describe, expect, it, vi } from "vitest";
import { rigCar } from "@/components/car3d/rig-car";
import { rigMoto } from "@/components/car3d/rig-moto";
import { VEHICLE_MODELS } from "@/components/car3d/vehicle-models";
import { getZone, hasZone, poseFor } from "@/components/car3d/zones";
import { bodyTypesOf, bodyTypeHero, bodyTypeThumb, CAR_BODY_TYPES, getCarBodyType } from "./car-body-types";
import { CHASSIS_COLORS } from "./chassis-colors";
import { homeSectionIdsOf, VEHICLE_TYPE_IDS } from "./vehicle-types";

const publicFile = (url: string) => path.join(__dirname, "..", "public", url);

describe("car body types", () => {
  it("defaults to the first model of the type for missing, unknown or other-type values", () => {
    expect(getCarBodyType(undefined).id).toBe("audi_a4");
    expect(getCarBodyType("tesla").id).toBe("audi_a4");
    expect(getCarBodyType("porsche_911").id).toBe("porsche_911");
    expect(getCarBodyType(undefined, "motorcycle").id).toBe("honda_twister_300");
    expect(getCarBodyType("yamaha_r1", "motorcycle").id).toBe("yamaha_r1");
    // A car turned into a motorcycle never shows the car model.
    expect(getCarBodyType("porsche_911", "motorcycle").id).toBe("honda_twister_300");
    expect(getCarBodyType("yamaha_r1", "car").id).toBe("audi_a4");
  });

  it("resolves a saved Peugeot selection to the Polo hatchback", () => {
    expect(getCarBodyType("peugeot_208_2021").id).toBe("volkswagen_polo_170_tsi_2024");
    expect(getCarBodyType("peugeot_208_2021", "motorcycle").id).toBe("honda_twister_300");
    expect(bodyTypesOf("car").filter((model) => model.label === "Hatchback").map((model) => model.id))
      .toEqual(["volkswagen_polo_170_tsi_2024"]);
  });

  it.each(VEHICLE_TYPE_IDS)("%s has at least one model", (type) => {
    expect(bodyTypesOf(type).length).toBeGreaterThan(0);
  });

  it.each(CAR_BODY_TYPES.map((t) => t.id))("%s has a model, both renders per color and a credit", (id) => {
    const def = getCarBodyType(id, CAR_BODY_TYPES.find((t) => t.id === id)!.vehicleType);
    expect(VEHICLE_MODELS[id].vehicleType).toBe(def.vehicleType);
    expect(existsSync(publicFile(VEHICLE_MODELS[id].url))).toBe(true);
    for (const { id: color } of CHASSIS_COLORS) {
      for (const url of [bodyTypeThumb(id, color), bodyTypeHero(id, color)]) {
        expect(existsSync(publicFile(url)), url).toBe(true);
      }
    }
    expect(def.credit.url).toMatch(/^https:\/\/sketchfab\.com\//);
  });

  it.each(VEHICLE_TYPE_IDS)("every home section of %s has a zone", (type) => {
    for (const id of homeSectionIdsOf(type)) expect(hasZone(type, id), id).toBe(true);
  });

  it("applies per-model zone overrides and keeps the base pose", () => {
    expect(getZone("motor", "porsche_911").camera[2]).toBeLessThan(0); // rear engine
    expect(getZone("motor", "audi_a4").camera[2]).toBeGreaterThan(0);
    expect(poseFor("carroceria", "audi_a4")).toMatchObject({ doors: 1, boot: 1 });
    expect(poseFor("electrico", "yamaha_r1")).toMatchObject({ seat: 1, highlight: "battery", bonnet: 0 });
  });
});

describe("rigCar", () => {
  const box = (name: string, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2));
    mesh.name = name;
    mesh.position.set(x, y, z);
    return mesh;
  };

  it("puts parts on hinge pivots and wheels on their corners", () => {
    const scene = new THREE.Group();
    scene.add(
      box("hood_1", 0, 0.8, 1.5),
      box("front-door_L", 0.9, 0.6, 0.3),
      box("front-door_R", -0.9, 0.6, 0.3),
      box("tire_FL", 0.8, 0.3, 1.4),
      box("tire_FR", -0.8, 0.3, 1.4),
      box("tire_RL", 0.8, 0.3, -1.3),
      box("tire_RR", -0.8, 0.3, -1.3),
      box("brake_FL", 0.75, 0.3, 1.4),
    );
    const rig = rigCar(scene, {
      bonnet: { match: /^hood/, pivot: { y: "max", z: "min" } },
      doors: [
        { side: "L", match: /^front-door_L$/, pivot: { x: "max", z: "max" } },
        { side: "R", match: /^front-door_R$/, pivot: { x: "min", z: "max" } },
      ],
      wheelParts: /^tire_/,
      brakeParts: /^brake_/,
    });

    expect(rig.missing).toEqual([]);
    expect(rig.bonnet?.position.distanceTo(new THREE.Vector3(0, 0.9, 1.4))).toBeLessThan(1e-6);
    expect(rig.doors.map((d) => d.object.name)).toEqual(["door_L", "door_R"]);
    expect(rig.doors[0].object.position.x).toBeCloseTo(1.0);
    expect(rig.wheels.FL?.parent?.name).toBe("steer_FL");
    expect(rig.wheels.RR?.parent).toBe(scene);
    expect(scene.getObjectByName("caliper_FL")?.children).toHaveLength(1);
    // World transforms are kept when parts move into their pivots.
    const p = new THREE.Vector3();
    scene.getObjectByName("hood_1")!.getWorldPosition(p);
    expect(p.distanceTo(new THREE.Vector3(0, 0.8, 1.5))).toBeLessThan(1e-6);
    // Rigging is done once per (cached) scene.
    expect(rigCar(scene, { doors: [], wheelParts: /x/, brakeParts: /x/ })).toBe(rig);
  });

  it.each(["volkswagen_amarok_v6_2017", "volkswagen_polo_170_tsi_2024"] as const)(
    "%s maps the packaged meshes to every car animation",
    async (id) => {
      const config = VEHICLE_MODELS[id];
      if (config.vehicleType !== "car") throw new Error("Expected a car model");
      const encoded = Uint8Array.from(readFileSync(publicFile(config.url)));
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      // Model geometry and hierarchy are under test. Texture decoding needs browser APIs.
      vi.stubGlobal("self", globalThis);
      vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1 }));
      try {
        const { scene } = await loader.parseAsync(encoded.buffer, "");
        const rig = rigCar(scene, config.rig);
        expect(rig.missing).toEqual([]);
        expect(rig.bonnet).toBeTruthy();
        expect(rig.boot).toBeTruthy();
        expect(rig.doors).toHaveLength(4);
        const tires: THREE.Material[] = [];
        for (const corner of ["FL", "FR", "RL", "RR"] as const) {
          const wheel = rig.wheels[corner];
          const brakes = scene.getObjectByName(`caliper_${corner}`);
          expect(wheel).toBeTruthy();
          expect(brakes?.children.length).toBeGreaterThan(0);
          expect(brakes?.parent).toBe(wheel?.parent);
          wheel?.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            tires.push(...materials.filter((material) => material.name === "tyre"));
          });
        }
        expect(tires).toHaveLength(4);
        for (const material of tires) {
          expect(material).toMatchObject({ transparent: false, depthWrite: true });
        }
        if (id === "volkswagen_polo_170_tsi_2024") {
          const lamp = scene.getObjectByName("Ext_Taillight#Glow_Red_Glow_Red_0");
          expect(lamp).toBeTruthy();
          const lampPosition = lamp!.getWorldPosition(new THREE.Vector3());
          const lining = rig.bonnet!.children.find((child) =>
            child instanceof THREE.Mesh && child.material.name === "bonnet_lining",
          );
          expect(lining).toBeTruthy();
          for (const door of rig.doors) {
            const innerPanel = door.object.children.find((child) =>
              child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial
              && child.material.name === "Leather_R" && child.material.normalMap,
            );
            expect(innerPanel).toBeTruthy();
            door.object.rotation.y = door.side === "L" ? -1.05 : 1.05;
          }
          rig.boot!.rotation.x = 1;
          scene.updateMatrixWorld(true);
          expect(lamp!.getWorldPosition(new THREE.Vector3()).distanceTo(lampPosition)).toBe(0);
          for (const x of [1.03, -1.055]) {
            for (const z of [0.36, -0.8]) {
              const origin = new THREE.Vector3(x, 0.6, z);
              const direction = new THREE.Vector3(-Math.sign(x), 0, 0);
              const [hit] = new THREE.Raycaster(origin, direction).intersectObject(scene);
              expect(hit?.object.name).toMatch(/^Int_Seats#/);
            }
          }
        }
        expect(config.engineBay).toBeTruthy();
        expect(poseFor("carroceria", id)).toMatchObject({ boot: 1, doors: 1 });
        expect(poseFor("frenos", id)).toMatchObject({ popFront: 1, highlight: "brakes" });
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});

describe("rigMoto", () => {
  const box = (name: string, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2));
    mesh.name = name;
    mesh.position.set(x, y, z);
    return mesh;
  };

  it("builds the steering, wheel, seat and panel pivots", () => {
    const scene = new THREE.Group();
    scene.add(
      box("Tire_front", 0, 0.5, 1.2),
      box("Tire_rear", 0, 0.5, -1.2),
      box("Brake_disc_front", 0.1, 0.5, 1.2),
      box("Brake_disc_rear", -0.1, 0.5, -1.2),
      box("Fork", 0, 0.9, 1.0),
      box("Seat", 0, 1.1, -0.4),
      box("Fairing_left", 0.3, 0.9, 0.5),
      box("Fairing_right", -0.3, 0.9, 0.5),
      box("Chain", 0.15, 0.5, -0.6),
      box("Tank", 0, 1.2, 0.3),
    );
    const rig = rigMoto(scene, {
      brakeParts: /brake/i,
      wheelParts: /tire/i,
      seat: { match: /seat/i, pivot: { y: "max", z: "min" } },
      panels: /fairing/i,
      chain: /chain/i,
      steerParts: /fork/i,
    });

    expect(rig.missing).toEqual([]);
    expect(rig.steer?.name).toBe("steer");
    expect(rig.steer?.position.z).toBeCloseTo(1.2);
    expect(rig.wheels.F?.parent).toBe(rig.steer);
    expect(rig.wheels.R?.parent).toBe(scene);
    expect(scene.getObjectByName("Fork")?.parent).toBe(rig.steer);
    expect(scene.getObjectByName("caliper_F")?.parent).toBe(rig.steer);
    expect(scene.getObjectByName("caliper_R")?.children).toHaveLength(1);
    expect(rig.seat?.position.z).toBeCloseTo(-0.5);
    expect(rig.panels.map((p) => p.side)).toEqual(["L", "R"]);
    expect(scene.getObjectByName("Chain")?.parent?.name).toBe("chain");
    // Untouched parts stay where they were; moved parts keep their world transform.
    expect(scene.getObjectByName("Tank")?.parent).toBe(scene);
    const p = new THREE.Vector3();
    scene.getObjectByName("Fork")!.getWorldPosition(p);
    expect(p.distanceTo(new THREE.Vector3(0, 0.9, 1.0))).toBeLessThan(1e-6);
  });
});
