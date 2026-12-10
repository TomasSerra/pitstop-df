import { existsSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAR_MODELS } from "@/components/car3d/car-models";
import { rigCar } from "@/components/car3d/rig-car";
import { getZone, poseFor } from "@/components/car3d/zones";
import { CAR_BODY_TYPES, getCarBodyType } from "./car-body-types";

const publicFile = (url: string) => path.join(__dirname, "..", "public", url);

describe("car body types", () => {
  it("defaults to the first model for missing or unknown values", () => {
    expect(getCarBodyType(undefined).id).toBe(CAR_BODY_TYPES[0].id);
    expect(getCarBodyType("tesla").id).toBe(CAR_BODY_TYPES[0].id);
    expect(getCarBodyType("porsche_911").id).toBe("porsche_911");
  });

  it.each(CAR_BODY_TYPES.map((t) => t.id))("%s has a model, a thumbnail and a credit", (id) => {
    expect(existsSync(publicFile(CAR_MODELS[id].url))).toBe(true);
    expect(existsSync(publicFile(`/models/thumbs/${id}.webp`))).toBe(true);
    expect(getCarBodyType(id).credit.url).toMatch(/^https:\/\/sketchfab\.com\//);
  });

  it("applies per-model zone overrides and keeps the base pose", () => {
    expect(getZone("motor", "porsche_911").camera[2]).toBeLessThan(0); // rear engine
    expect(getZone("motor", "audi_a4").camera[2]).toBeGreaterThan(0);
    expect(poseFor("carroceria", "audi_a4")).toMatchObject({ doors: 1, boot: 1 });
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
});
