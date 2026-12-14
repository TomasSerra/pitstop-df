const GLB_HEADER_SIZE = 12;
const GLB_MAGIC = 0x46546c67;

export async function readGLB(response: Response, onProgress: (percent: number) => void) {
  if (!response.ok) throw new Error(`No se pudo descargar el modelo 3D (HTTP ${response.status})`);

  const header = new Uint8Array(GLB_HEADER_SIZE);
  let loaded = 0;
  let total = 0;
  const stream = response.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      if (loaded < header.length) {
        header.set(chunk.subarray(0, header.length - loaded), loaded);
        if (loaded + chunk.length >= header.length) {
          // The GLB header stores the byte length of the decoded file.
          const view = new DataView(header.buffer);
          if (view.getUint32(0, true) === GLB_MAGIC) total = view.getUint32(8, true);
        }
      }

      loaded += chunk.length;
      if (total > 0) onProgress(Math.min(99, Math.floor((loaded / total) * 100)));
      controller.enqueue(chunk);
    },
  }));

  const buffer = await (stream ? new Response(stream) : response).arrayBuffer();
  onProgress(100);
  return buffer;
}
