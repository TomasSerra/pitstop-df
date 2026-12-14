import { useLoader } from "@react-three/fiber";
import { LoaderUtils } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { readGLB } from "@/lib/read-glb";
import { reportVehicleLoadProgress } from "./vehicle-load-progress";

class VehicleGLTFLoader extends GLTFLoader {
  constructor() {
    super();
    this.setMeshoptDecoder(MeshoptDecoder);
  }

  override load(url: string, onLoad: (gltf: GLTF) => void, _onProgress?: (event: ProgressEvent) => void, onError?: (error: unknown) => void) {
    void fetch(url)
      .then((response) => readGLB(response, (percent) => reportVehicleLoadProgress(url, percent)))
      .then((buffer) => this.parseAsync(buffer, LoaderUtils.extractUrlBase(url)))
      .then(onLoad, onError);
  }
}

export function preloadVehicleGLTF(url: string) {
  useLoader.preload(VehicleGLTFLoader, url);
}

export function useVehicleGLTF(url: string) {
  return useLoader(VehicleGLTFLoader, url);
}
