import type { Ink } from '@glidr/data';
import { photoLifetime } from './photoUrls';

export type Cutout = { uri: string; ink: Ink; full: boolean };

const MODEL_SIZE = 320;
const MAX_PHOTO = 2000;
const HEIGHT = 800;
const MARGIN = 2;
const SOLID = 0.5;
const EDGE_REACH = 3;
const MEAN = [0.485, 0.456, 0.406];
const DEVIATION = [0.229, 0.224, 0.225];

interface Runtime {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create: (url: string) => Promise<Session> };
}
interface Session {
  inputNames: string[];
  outputNames: string[];
  run: (input: Record<string, unknown>) => Promise<Record<string, { data: Float32Array }>>;
}
interface Outline { angle: number; x: number; y: number; bottom: number; top: number; left: number; right: number; score: number; touchesEdge: boolean }

let starting: Promise<{ ort: Runtime; session: Session }> | undefined;

async function start() {
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/cutout/ort.wasm.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  const { ort } = globalThis as unknown as { ort: Runtime };
  ort.env.wasm.wasmPaths = '/cutout/';
  ort.env.wasm.numThreads = 1;
  return { ort, session: await ort.InferenceSession.create('/cutout/u2netp.onnx') };
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  return { element, context };
}

async function findSubject(photo: HTMLImageElement): Promise<Float32Array> {
  starting ??= start().catch((error) => { starting = undefined; throw error; });
  const { ort, session } = await starting;
  const { context } = canvas(MODEL_SIZE, MODEL_SIZE);
  context.drawImage(photo, 0, 0, MODEL_SIZE, MODEL_SIZE);
  const { data } = context.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE);
  const count = MODEL_SIZE * MODEL_SIZE;
  const brightest = data.reduce((most, value, index) => (index % 4 === 3 ? most : Math.max(most, value)), 1);
  const input = new Float32Array(3 * count);
  for (let pixel = 0; pixel < count; pixel++) {
    for (let channel = 0; channel < 3; channel++) {
      input[channel * count + pixel] = (data[pixel * 4 + channel] / brightest - MEAN[channel]) / DEVIATION[channel];
    }
  }
  const output = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, MODEL_SIZE, MODEL_SIZE]) });
  const mask = output[session.outputNames[0]].data;
  let low = 1, high = 0;
  for (const value of mask) { low = Math.min(low, value); high = Math.max(high, value); }
  if (high === low) return mask.fill(0);
  return mask.map((value) => (value - low) / (high - low));
}

function shapesIn(mask: Float32Array): number[][] {
  const seen = new Uint8Array(mask.length);
  const shapes: number[][] = [];
  for (let start = 0; start < mask.length; start++) {
    if (seen[start] || mask[start] <= SOLID) continue;
    const shape = [start];
    seen[start] = 1;
    for (const pixel of shape) {
      const column = pixel % MODEL_SIZE;
      const neighbours = [pixel - MODEL_SIZE, pixel + MODEL_SIZE, column > 0 ? pixel - 1 : -1, column < MODEL_SIZE - 1 ? pixel + 1 : -1];
      for (const next of neighbours) {
        if (next < 0 || next >= mask.length || seen[next] || mask[next] <= SOLID) continue;
        seen[next] = 1;
        shape.push(next);
      }
    }
    if (shape.length > mask.length * 0.01) shapes.push(shape);
  }
  return shapes;
}

function measure(shape: number[], scaleX: number, scaleY: number): Outline {
  const inShape = new Set(shape);
  const points = shape.map((pixel) => [(pixel % MODEL_SIZE) * scaleX, Math.floor(pixel / MODEL_SIZE) * scaleY]);
  const x = points.reduce((sum, point) => sum + point[0], 0) / points.length;
  const y = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  let [xx, yy, xy] = [0, 0, 0];
  for (const [px, py] of points) { xx += (px - x) ** 2; yy += (py - y) ** 2; xy += (px - x) * (py - y); }
  let angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  if (Math.sin(angle) > 0) angle += Math.PI;

  const [alongX, alongY] = [Math.cos(angle), Math.sin(angle)];
  let [bottom, top, left, right, mirrored, edge] = [Infinity, -Infinity, Infinity, -Infinity, 0, 0];
  for (const [px, py] of points) {
    const along = (px - x) * alongX + (py - y) * alongY;
    const across = (py - y) * alongX - (px - x) * alongY;
    bottom = Math.min(bottom, along); top = Math.max(top, along);
    left = Math.min(left, across); right = Math.max(right, across);
    const mirrorX = Math.round((x + along * alongX + across * alongY) / scaleX);
    const mirrorY = Math.round((y + along * alongY - across * alongX) / scaleY);
    if (mirrorX >= 0 && mirrorX < MODEL_SIZE && inShape.has(mirrorY * MODEL_SIZE + mirrorX)) mirrored++;
    const [column, row] = [px / scaleX, py / scaleY];
    if (column < 1 || row < 1 || column > MODEL_SIZE - 2 || row > MODEL_SIZE - 2) edge++;
  }
  const ratio = (top - bottom) / (right - left);
  const fill = (points.length * scaleX * scaleY) / ((top - bottom) * (right - left));
  const symmetry = mirrored / points.length;
  const isBoardShaped = ratio >= 1.8 && ratio <= 6.5 && fill >= 0.55 && fill <= 0.95 && symmetry >= 0.85;
  return { angle, x, y, bottom, top, left, right, score: isBoardShaped ? points.length * symmetry : 0, touchesEdge: edge * scaleX > 0.3 * (right - left) };
}

function maskOf(shape: number[], mask: Float32Array): HTMLCanvasElement {
  let reach = new Set(shape);
  for (let step = 0; step < EDGE_REACH; step++) {
    reach = new Set([...reach].flatMap((pixel) => [pixel, pixel - 1, pixel + 1, pixel - MODEL_SIZE, pixel + MODEL_SIZE]));
  }
  const { element, context } = canvas(MODEL_SIZE, MODEL_SIZE);
  const image = context.createImageData(MODEL_SIZE, MODEL_SIZE);
  for (const pixel of reach) {
    if (pixel >= 0 && pixel < mask.length) image.data[pixel * 4 + 3] = 255 * Math.min(1, Math.max(0, (mask[pixel] - 0.35) / 0.4));
  }
  context.putImageData(image, 0, 0);
  return element;
}

function contrastingInk(context: CanvasRenderingContext2D, width: number, height: number): Ink {
  const { data } = context.getImageData(0, 0, width, height);
  let [warmth, count] = [0, 0];
  for (let index = 0; index < data.length; index += 64) {
    if (data[index + 3] > 200) { warmth += data[index] - data[index + 2]; count++; }
  }
  return warmth > count * 60 ? 'blue' : warmth < count * -40 ? 'yellow' : 'red';
}

export async function cutOut(uri: string): Promise<Cutout> {
  const keep = photoLifetime();
  const original = new Image();
  original.src = uri;
  await original.decode();

  async function encode(context: CanvasRenderingContext2D, full: boolean): Promise<Cutout> {
    const element = context.canvas;
    const file = await new Promise<Blob | null>((resolve) => element.toBlob(resolve, 'image/webp', 0.85));
    if (!file) throw new Error('Could not encode the board photo');
    return { full, uri: keep(URL.createObjectURL(file)), ink: contrastingInk(context, element.width, element.height) };
  }

  const fit = Math.min(1, MAX_PHOTO / Math.max(original.naturalWidth, original.naturalHeight));
  const [photoWidth, photoHeight] = [original.naturalWidth * fit, original.naturalHeight * fit];
  const [scaleX, scaleY] = [photoWidth / MODEL_SIZE, photoHeight / MODEL_SIZE];
  const mask = await findSubject(original).catch(() => null);
  let best: { shape: number[]; outline: Outline } | undefined;
  if (mask) {
    for (const shape of shapesIn(mask)) {
      const outline = measure(shape, scaleX, scaleY);
      if (!outline.touchesEdge && outline.score > (best?.outline.score ?? 0)) best = { shape, outline };
    }
  }
  if (!best || !mask) {
    const size = Math.min(1, HEIGHT / Math.max(photoWidth, photoHeight));
    const full = canvas(Math.max(1, Math.round(photoWidth * size)), Math.max(1, Math.round(photoHeight * size)));
    full.context.drawImage(original, 0, 0, full.element.width, full.element.height);
    return encode(full.context, true);
  }
  const { shape, outline } = best;

  const scale = HEIGHT / (outline.top - outline.bottom);
  const width = Math.ceil((outline.right - outline.left) * scale + 2 * MARGIN);
  const { context } = canvas(width, HEIGHT + 2 * MARGIN);
  context.translate(MARGIN - outline.left * scale, MARGIN + outline.top * scale);
  context.scale(scale, scale);
  context.rotate(-Math.PI / 2 - outline.angle);
  context.translate(-outline.x, -outline.y);
  context.drawImage(original, 0, 0, photoWidth, photoHeight);
  context.globalCompositeOperation = 'destination-in';
  context.drawImage(maskOf(shape, mask), 0, 0, photoWidth, photoHeight);

  return encode(context, false);
}
