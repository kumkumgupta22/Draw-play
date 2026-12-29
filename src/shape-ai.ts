import model from './shape-model.json';
import { shapeFeatures } from './shape-features.mjs';

type Shape = 'circle' | 'rectangle' | 'triangle' | 'flag';
export function predictShape(points: ArrayLike<number>, count: number, stride: number, x1: number, y1: number, x2: number, y2: number): { shape: Shape; confidence: number } {
  const x = shapeFeatures(points, stride, x1, y1, x2, y2, count);
  const hidden = model.w1.map((row, i) => Math.tanh(row.reduce((sum, w, j) => sum+w*x[j], model.b1[i])));
  const logits = model.w2.map((row, i) => row.reduce((sum, w, j) => sum+w*hidden[j], model.b2[i]));
  const max = Math.max(...logits), exp = logits.map(v => Math.exp(v-max)), sum = exp.reduce((a,b) => a+b, 0);
  const index = exp.indexOf(Math.max(...exp));
  return { shape: model.labels[index] as Shape, confidence: exp[index]/sum };
}
