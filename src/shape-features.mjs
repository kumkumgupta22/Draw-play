export function shapeFeatures(points, stride, x1, y1, x2, y2, count = points.length) {
  const w = x2-x1+1, h = y2-y1+1;
  const rows = new Array(6).fill(0), cols = new Array(6).fill(0);
  const rowSizes = new Array(6).fill(0), colSizes = new Array(6).fill(0);
  for (let y=0; y<h; y++) rowSizes[Math.min(5, Math.floor(y*6/h))]++;
  for (let x=0; x<w; x++) colSizes[Math.min(5, Math.floor(x*6/w))]++;
  for (let n=0; n<count; n++) {
    const p=points[n], x=p%stride-x1, y=Math.floor(p/stride)-y1;
    rows[Math.min(5,Math.floor(y*6/h))]++;
    cols[Math.min(5,Math.floor(x*6/w))]++;
  }
  return [Math.max(-3,Math.min(3,Math.log(w/h)))/3, count/(w*h),
    ...rows.map((v,i) => v/Math.max(1,rowSizes[i]*w)),
    ...cols.map((v,i) => v/Math.max(1,colSizes[i]*h))];
}
