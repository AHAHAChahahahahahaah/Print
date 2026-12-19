import * as pdf from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import mammoth from "mammoth/mammoth.browser";
pdf.GlobalWorkerOptions.workerSrc = URL.createObjectURL(
  new Blob([worker], { type: "text/javascript" }),
);
export type Page = {
  img: HTMLCanvasElement | HTMLImageElement;
  mm: number;
  rot: number;
  table?: boolean;
};
export function canvas(w = 1240, h = 1754) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "white";
  g.fillRect(0, 0, w, h);
  return g;
}
export const page = (img: Page["img"] = canvas().canvas, mm = 210): Page => ({
  img,
  mm,
  rot: 0,
});
async function image(url: string) {
  let i = new Image();
  i.src = url;
  await i.decode();
  return i;
}
function cover(g: CanvasRenderingContext2D, i: HTMLImageElement, h: number) {
  let s = Math.max(1240 / i.width, h / i.height);
  g.drawImage(
    i,
    (1240 - i.width * s) / 2,
    (h - i.height * s) / 2,
    i.width * s,
    i.height * s,
  );
}
export async function example() {
  const i = await image("./iceland.jpg"),
    g = canvas();
  cover(g, i, 1754);
  let grad = g.createLinearGradient(0, 0, 0, 1754);
  grad.addColorStop(0, "#06182770");
  grad.addColorStop(0.56, "#04192305");
  grad.addColorStop(1, "#00131c99");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1240, 1754);
  g.fillStyle = "white";
  g.textAlign = "center";
  g.strokeStyle = "white";
  g.lineWidth = 5;
  g.stroke(
    new Path2D(
      "M548 197L598 134L618 160L648 114L703 197Z M590 197L618 160 M632 139L647 151L661 134",
    ),
  );
  g.font = "700 152px Arial";
  g.letterSpacing = "10px";
  g.fillText("ИСЛАНДИЯ", 625, 410, 1110);
  g.font = "500 35px Arial";
  g.letterSpacing = "12px";
  g.fillText("ПУТЕВОДИТЕЛЬ", 626, 506);
  g.font = "400 32px Arial";
  g.letterSpacing = "7px";
  g.fillText("2025", 623, 1627);
  g.fillRect(430, 1613, 85, 2);
  g.fillRect(725, 1613, 85, 2);
  const titles = [
    "Южное побережье",
    "Водопад Скоугафосс",
    "Чёрные пляжи",
    "Ледники",
    "Горные маршруты",
    "Северное сияние",
    "Памятка путешественника",
  ];
  const texts = [
    "Начните маршрут в Рейкьявике. Дорога на восток проходит вдоль океана, мимо лавовых полей и зелёных холмов.",
    "Водопад высотой около 60 метров образует облако брызг. В солнечную погоду здесь можно увидеть двойную радугу.",
    "На пляже Рейнисфьяра поднимаются базальтовые колонны. Держитесь подальше от воды: волны здесь непредсказуемы.",
    "На юго-востоке острова расположен Ватнайёкюдль. Выходить на лёд следует только с гидом.",
    "Для прогулок выбирайте размеченные тропы. Перед выходом проверьте прогноз погоды и состояние дорог.",
    "С сентября по апрель в ясную ночь можно увидеть полярное сияние. Выберите место вдали от городских огней.",
    "Возьмите непромокаемую куртку, треккинговые ботинки и термос. Скачайте карты для работы без интернета.",
  ];
  return [
    page(g.canvas),
    ...titles.map((t, n) => {
      let c = canvas();
      cover(c, i, 860);
      c.fillStyle = "#184350";
      c.font = "bold 28px Arial";
      c.fillText(`ИСЛАНДИЯ    /    0${n + 2}`, 90, 980);
      c.font = "bold 62px Arial";
      c.fillText(t, 90, 1110, 1060);
      c.font = "38px Arial";
      wrap(c, texts[n], 1040).forEach((l, k) =>
        c.fillText(l, 90, 1240 + k * 60),
      );
      return page(c.canvas);
    }),
  ];
}
function wrap(c: CanvasRenderingContext2D, text: string, width: number) {
  let out: string[] = [];
  for (let p of text.split("\n")) {
    let line = "";
    for (const word of p.split(" ")) {
      if (c.measureText(line + word).width > width) {
        out.push(line);
        line = "";
      }
      line += word + " ";
      while (line.length > 1 && c.measureText(line).width > width) {
        let n = Math.max(
          1,
          Math.floor((line.length * width) / c.measureText(line).width),
        );
        out.push(line.slice(0, n));
        line = line.slice(n);
      }
    }
    out.push(line);
  }
  return out;
}
function textPages(text: string) {
  let c = canvas();
  c.font = "30px Arial";
  let lines = wrap(c, text, 1070),
    out: Page[] = [];
  while (lines.length) {
    c = canvas();
    c.fillStyle = "#111";
    c.font = "30px Arial";
    lines.splice(0, 36).forEach((l, j) => c.fillText(l, 80, 110 + 43 * j));
    out.push(page(c.canvas));
  }
  return out;
}
export async function load(f: File): Promise<Page[]> {
  let ext = f.name.split(".").pop()!.toLowerCase(),
    result: Page[] = [];
  if (f.type.startsWith("image/")) {
    let url = URL.createObjectURL(f);
    try {
      let i = await image(url);
      return [page(i, (i.naturalWidth * 25.4) / 96)];
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  let data = await f.arrayBuffer();
  if (ext === "pdf") {
    const doc = await pdf.getDocument({ data }).promise;
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        let p = await doc.getPage(n),
          v = p.getViewport({ scale: 1 }),
          view = p.getViewport({
            scale: Math.min(3, 1800 / Math.max(v.width, v.height)),
          }),
          ctx = canvas(view.width, view.height);
        await p.render({ canvasContext: ctx, viewport: view }).promise;
        result.push(page(ctx.canvas, (v.width * 25.4) / 72));
        p.cleanup();
      }
    } finally {
      await doc.destroy();
    }
  } else if (["xlsx", "xls", "csv", "ods"].includes(ext)) {
    let book = XLSX.read(data, { codepage: 65001 });
    for (let name of book.SheetNames) {
      let rows = XLSX.utils.sheet_to_json<any[]>(book.Sheets[name], {
        header: 1,
        raw: false,
      });
      if (!rows.length) continue;
      let w = Math.max(1, ...rows.map((r) => r.length)) * 225,
        h = rows.length * 52;
      if (w * h > 32000000) throw Error("Слишком большая таблица");
      let c = canvas(w, h);
      c.font = "24px Arial";
      rows.forEach((row, j) => {
        row.forEach((value, k) => {
          c.strokeStyle = "#abbaca";
          c.strokeRect(k * 225, j * 52, 225, 52);
          c.fillStyle = "#111";
          c.fillText(String(value), k * 225 + 6, j * 52 + 35, 212);
        });
      });
      result.push({ ...page(c.canvas, w * 0.16), table: true });
    }
  } else if (ext === "docx")
    result = textPages(
      (await mammoth.extractRawText({ arrayBuffer: data })).value,
    );
  else if (ext === "pptx") {
    let zip = await JSZip.loadAsync(data);
    for (let s of zip
      .file(/^ppt\/slides\/slide\d+.xml$/)
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      )) {
      let xml = new DOMParser().parseFromString(
        await s.async("string"),
        "text/xml",
      );
      let t = Array.from(xml.getElementsByTagNameNS("*", "t"))
        .map((x) => x.textContent)
        .join("\n");
      let c = canvas(1600, 900);
      c.fillStyle = "#152538";
      c.font = "40px Arial";
      let lines = wrap(c, t, 1450);
      c.scale(1, Math.min(1, 800 / (lines.length * 55)));
      lines.forEach((l, j) => c.fillText(l, 60, 80 + 55 * j));
      result.push(page(c.canvas, 338));
    }
  } else if (
    f.type.startsWith("text/") ||
    ["txt", "log", "md", "json"].includes(ext)
  )
    result = textPages(await f.text());
  if (!result.length) throw Error("Формат не поддерживается или файл пуст");
  return result;
}
