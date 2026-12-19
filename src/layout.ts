import { type Page, canvas } from "./doc";
export const sizes: Record<string, number[]> = {
  A4: [210, 297],
  A3: [297, 420],
  A5: [148, 210],
  Letter: [216, 279],
  "Конверт DL": [110, 220],
};
export const defaults = {
  copies: 1,
  collate: true,
  range: "Все страницы",
  custom: "",
  paper: "A4",
  width: 210,
  height: 297,
  orientation: "Книжная",
  color: "Цветная",
  sides: "Односторонняя",
  quality: "Обычное",
  mode: "Обычный",
  up: 1,
  order: "По строкам",
  frame: false,
  tile: 2,
  scale: "Вписать",
  percent: 100,
  margin: "Без полей",
  type: "Обычная",
  tray: "Автоматически",
  light: 100,
  contrast: 100,
  sat: 100,
  r: 100,
  g: 100,
  b: 100,
};
export type Settings = typeof defaults;
export function selected(s: Settings, count: number) {
  let a = Array.from({ length: count }, (_, i) => i);
  if (s.range === "Чётные") return a.filter((i) => i % 2);
  if (s.range === "Нечётные") return a.filter((i) => !(i % 2));
  if (s.range === "Все страницы") return a;
  let out: number[] = [];
  for (let t of s.custom.split(",")) {
    let m = t.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!m) return [];
    let a = +m[1],
      b = +(m[2] || m[1]);
    if (
      a < 1 ||
      b < 1 ||
      a > count ||
      b > count ||
      out.length + Math.abs(b - a) > 4999
    )
      return [];
    for (let n = a; ; n += a < b ? 1 : -1) {
      out.push(n - 1);
      if (n === b) break;
    }
  }
  return out;
}
export function layout(s: Settings, pages: Page[]) {
  let a = selected(s, pages.length),
    [w, h] = sizes[s.paper] || [s.width, s.height],
    book = s.mode === "Буклет",
    tile = s.mode === "Постер" ? s.tile : 1,
    up = book ? 2 : tile > 1 ? 1 : s.up;
  if (book || s.orientation === "Альбомная") [w, h] = [h, w];
  let cols = Math.ceil(Math.sqrt(up)),
    rows = up / cols;
  if (h > w && cols > rows) [cols, rows] = [rows, cols];
  let sheets: {
    ids: number[];
    part: number;
    area?: [number, number, number, number];
  }[] = [];
  if (book) {
    while (a.length % 4) a.push(-1);
    let n = a.length;
    for (let i = 0; i < n / 2; i += 2)
      sheets.push(
        { ids: [a[n - i - 1], a[i]], part: 0 },
        { ids: [a[i + 1], a[n - i - 2]], part: 0 },
      );
  } else if (
    up === 1 &&
    tile === 1 &&
    (s.scale === "Все столбцы" || s.scale === "Все строки")
  ) {
    const margin = s.margin === "Обычные" ? 24 : s.margin === "Узкие" ? 10 : 0;
    for (const id of a) {
      const p = pages[id];
      if (!p.table || p.rot % 180) {
        sheets.push({ ids: [id], part: 0 });
        continue;
      }
      const width = p.img.width,
        height = p.img.height,
        aspect = (w - margin) / (h - margin);
      const vertical = s.scale === "Все столбцы";
      const step = vertical
        ? Math.max(1, Math.floor(width / aspect / 52)) * 52
        : Math.max(1, Math.floor((height * aspect) / 225)) * 225;
      const end = vertical ? height : width;
      for (let start = 0; start < end; start += step) {
        const length = Math.min(step, end - start);
        sheets.push({
          ids: [id],
          part: 0,
          area: vertical
            ? [0, start, width, length]
            : [start, 0, length, height],
        });
      }
    }
  } else
    for (let i = 0; i < a.length; i += up)
      for (let part = 0; part < tile * tile; part++)
        sheets.push({ ids: a.slice(i, i + up), part });
  return { sheets, w, h, cols, rows, tile };
}
export function render(pages: Page[], s: Settings, index: number, px = 1450) {
  const { sheets, w, h, cols, rows, tile } = layout(s, pages),
    sheet = sheets[index],
    f = px / Math.max(w, h),
    ctx = canvas(Math.round(w * f), Math.round(h * f));
  let crop = false;
  if (!sheet) return { img: ctx.canvas, crop };
  let m = s.margin === "Обычные" ? 12 : s.margin === "Узкие" ? 5 : 0,
    cw = (w - 2 * m) / cols,
    ch = (h - 2 * m) / rows;
  ctx.scale(f, f);
  sheet.ids.forEach((id, k) => {
    const p = pages[id];
    if (!p) return;
    let col = k % cols,
      row = Math.floor(k / cols);
    if (s.mode !== "Буклет") {
      if (s.order === "По столбцам") {
        col = Math.floor(k / rows);
        row = k % rows;
      }
      if (s.order === "Справа налево") col = cols - 1 - col;
    }
    ctx.save();
    ctx.translate(m + col * cw, m + row * ch);
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.clip();
    ctx.save();
    ctx.translate(
      cw * (tile / 2 - (sheet.part % tile)),
      ch * (tile / 2 - Math.floor(sheet.part / tile)),
    );
    const [sx, sy, sw, sh] = sheet.area || [0, 0, p.img.width, p.img.height];
    const a = (p.mm * sw) / p.img.width,
      b = (p.mm * sh) / p.img.width;
    let x = a,
      y = b;
    if (p.rot % 180) [x, y] = [y, x];
    let fitX = cw / x,
      fitY = ch / y,
      r =
        s.scale === "100%"
          ? 1
          : s.scale === "Свой масштаб"
            ? s.percent / 100
            : s.scale === "Все столбцы"
              ? fitX
              : s.scale === "Все строки"
                ? fitY
                : Math.min(fitX, fitY);
    if (r > Math.min(fitX, fitY) * 1.002) crop = true;
    ctx.scale(tile * r, tile * r);
    ctx.rotate((p.rot * Math.PI) / 180);
    ctx.filter = `brightness(${s.light}%) contrast(${s.contrast}%) saturate(${s.sat}%)`;
    ctx.drawImage(p.img, sx, sy, sw, sh, -a / 2, -b / 2, a, b);
    ctx.restore();
    if (s.frame) {
      ctx.lineWidth = 0.45;
      ctx.strokeRect(0, 0, cw, ch);
    }
    ctx.restore();
  });
  if (s.color !== "Цветная" || s.r !== 100 || s.g !== 100 || s.b !== 100) {
    let d = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height),
      v = d.data;
    for (let i = 0; i < v.length; i += 4) {
      v[i] *= s.r / 100;
      v[i + 1] *= s.g / 100;
      v[i + 2] *= s.b / 100;
      if (s.color !== "Цветная") {
        let y = 0.299 * v[i] + 0.587 * v[i + 1] + 0.114 * v[i + 2];
        v[i] =
          v[i + 1] =
          v[i + 2] =
            s.color === "Монохромная" ? (y > 127 ? 255 : 0) : y;
      }
    }
    ctx.putImageData(d, 0, 0);
  }
  return { img: ctx.canvas, crop };
}
