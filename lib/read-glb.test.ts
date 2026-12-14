import { describe, expect, it, vi } from "vitest";
import { readGLB } from "./read-glb";

describe("readGLB", () => {
  it("reports bytes progressively without Content-Length, even with a split GLB header", async () => {
    const model = new Uint8Array(64);
    model.set(new TextEncoder().encode("glTF"));
    const header = new DataView(model.buffer);
    header.setUint32(4, 2, true);
    header.setUint32(8, model.length, true);

    const response = new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(model.subarray(0, 5));
        controller.enqueue(model.subarray(5, 16));
        controller.enqueue(model.subarray(16, 36));
        controller.enqueue(model.subarray(36));
        controller.close();
      },
    }));
    const progress: number[] = [];

    expect(new Uint8Array(await readGLB(response, (percent) => progress.push(percent)))).toEqual(model);
    expect(progress).toEqual([25, 56, 99, 100]);
  });

  it("rejects a failed download without reporting completion", async () => {
    const onProgress = vi.fn();

    await expect(readGLB(new Response(null, { status: 404 }), onProgress)).rejects.toThrow("HTTP 404");
    expect(onProgress).not.toHaveBeenCalled();
  });
});
