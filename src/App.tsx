import {
  useState,
  useEffect,
  useMemo,
  useRef,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  Printer,
  FolderOpen,
  EllipsisVertical,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Copy,
  Files,
  RectangleVertical,
  Scan,
  SlidersHorizontal,
  RotateCw,
  Maximize,
  Minimize,
  LayoutGrid,
  X,
  Check,
  Wifi,
  Trash2,
  FileDown,
  ArrowLeft,
  ArrowRight,
  FilePlus2,
  RefreshCw,
  History,
  Info,
  Layers,
  type LucideIcon,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { example, load, page, type Page } from "./doc";
import { defaults, layout, render, sizes, type Settings } from "./layout";

const native = window.Android,
  demo = "HP LaserJet Pro M404dn",
  pdf = "Сохранить как PDF",
  key = "printer-v1";
const saved = () =>
  JSON.parse(localStorage.getItem(key) || "{}") as Record<string, string>;
const options = {
  range: ["Все страницы", "Чётные", "Нечётные", "Свой диапазон"],
  orientation: ["Книжная", "Альбомная"],
  paper: [...Object.keys(sizes), "Свой размер"],
  color: ["Цветная", "Оттенки серого", "Монохромная"],
  sides: ["Односторонняя", "По длинному краю", "По короткому краю"],
  quality: ["Черновик", "Обычное", "Высокое"],
  mode: ["Обычный", "Буклет", "Постер"],
  order: ["По строкам", "По столбцам", "Справа налево"],
  scale: ["Вписать", "100%", "Все столбцы", "Все строки", "Свой масштаб"],
  margin: ["Без полей", "Узкие", "Обычные"],
  tray: ["Автоматически", "Основной лоток", "Ручная подача"],
  type: ["Обычная", "Фотобумага", "Глянцевая", "Матовая", "Картон", "Конверт"],
  up: [1, 2, 4, 6, 9, 16],
  tile: [2, 3, 4],
};
const titles: Record<string, string> = {
  range: "Страницы",
  orientation: "Ориентация",
  paper: "Размер бумаги",
  color: "Цвет",
  sides: "Двусторонняя печать",
  printer: "Выбор принтера",
  more: "Другие настройки",
  grid: "Управление страницами",
  menu: "Меню",
  info: "О приложении",
  job: "Печать",
  history: "История печати",
  go: "Перейти к странице",
  quality: "Качество печати",
  mode: "Макет",
  order: "Порядок",
  scale: "Масштаб",
  margin: "Поля",
  tray: "Подача",
  type: "Тип бумаги",
  up: "Страниц на листе",
  tile: "Разбиение",
  copies: "Копии",
};
const initial = { name: "Исландия.pdf", size: "4,2 МБ" };

function PaletteIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        transform="translate(2 2)"
        d="M10,20 C4.49,20 0,15.51 0,10 C0,4.49 4.49,0 10,0 C15.51,0 20,4.04 20,9 C20,12.31 17.31,15 14,15 L12.23,15 C11.95,15 11.73,15.22 11.73,15.5 C11.73,15.62 11.78,15.73 11.86,15.83 C12.27,16.3 12.5,16.89 12.5,17.5 C12.5,18.88 11.38,20 10,20 Z M10,2 C5.59,2 2,5.59 2,10 C2,14.41 5.59,18 10,18 C10.28,18 10.5,17.78 10.5,17.5 C10.5,17.34 10.42,17.22 10.36,17.15 C9.95,16.69 9.73,16.1 9.73,15.5 C9.73,14.12 10.85,13 12.23,13 L14,13 C16.21,13 18,11.21 18,9 C18,5.14 14.41,2 10,2 Z M4.5,11 C5.32842712,11 6,10.3284271 6,9.5 C6,8.67157288 5.32842712,8 4.5,8 C3.67157288,8 3,8.67157288 3,9.5 C3,10.3284271 3.67157288,11 4.5,11 Z M7.5,7 C8.32842712,7 9,6.32842712 9,5.5 C9,4.67157288 8.32842712,4 7.5,4 C6.67157288,4 6,4.67157288 6,5.5 C6,6.32842712 6.67157288,7 7.5,7 Z M12.5,7 C13.3284271,7 14,6.32842712 14,5.5 C14,4.67157288 13.3284271,4 12.5,4 C11.6715729,4 11,4.67157288 11,5.5 C11,6.32842712 11.6715729,7 12.5,7 Z M15.5,11 C16.3284271,11 17,10.3284271 17,9.5 C17,8.67157288 16.3284271,8 15.5,8 C14.6715729,8 14,8.67157288 14,9.5 C14,10.3284271 14.6715729,11 15.5,11 Z"
      />
    </svg>
  );
}

function IconBtn({
  icon: Icon,
  label,
  action,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="icon"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={action}
    >
      <Icon />
    </button>
  );
}
function Thumbnail({ p }: { p: Page }) {
  let ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let c = ref.current!;
    c.width = 160;
    c.height = Math.min(300, (160 * p.img.height) / p.img.width);
    c.getContext("2d")!.drawImage(p.img, 0, 0, c.width, c.height);
  }, [p]);
  return <canvas style={{ transform: `rotate(${p.rot}deg)` }} ref={ref} />;
}
function App() {
  const [s, set] = useState<Settings>(defaults),
    [pages, update] = useState<Page[]>([]),
    [file, setFile] = useState(initial),
    [modal, open] = useState(""),
    [subModal, openSub] = useState(""),
    [index, jump] = useState(0),
    [zoom, Z] = useState(100),
    [full, F] = useState(false),
    [pick, P] = useState(0),
    [notice, N] = useState(""),
    [busy, B] = useState(true),
    [target, T] = useState(
      localStorage.getItem("target") || (native ? pdf : demo),
    ),
    [printers, D] = useState(saved),
    [search, S] = useState(""),
    [job, J] = useState(""),
    [running, R] = useState(false),
    [history, H] = useState<string[]>(() =>
      JSON.parse(localStorage.getItem("printlog") || "[]"),
    ),
    [go, G] = useState("1");
  const input = useRef<HTMLInputElement>(null),
    surface = useRef<HTMLDivElement>(null),
    stop = useRef(false),
    touch = useRef(0),
    upload = useRef(false);
  const { sheets, w, h } = layout(s, pages),
    total = sheets.length,
    pos = Math.max(0, Math.min(index, total - 1)),
    current = sheets[pos]?.ids.find((id) => id >= 0) ?? 0,
    physical =
      target === pdf || s.sides === "Односторонняя"
        ? total
        : Math.ceil(total / 2),
    count = physical * s.copies;
  const preview = useMemo(
    () => render(pages, s, pos, zoom > 150 ? 2300 : 1450),
    [pages, s, pos, zoom > 150],
  );
  useEffect(() => {
    surface.current?.replaceChildren(preview.img);
  }, [preview, total, busy]);
  useEffect(() => {
    let ok = true;
    example()
      .then((p) => {
        if (ok) {
          update(p);
          B(false);
        }
      })
      .catch(() => {
        B(false);
        N("Не удалось открыть пример");
      });
    return () => {
      ok = false;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    let timer = setTimeout(() => N(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    window.onPrinter = (name, url) => {
      D((old) => ({ ...old, [name]: url }));
      S("Выберите найденный принтер");
    };
    window.onJob = (msg, end) => {
      J(msg);
      if (end) {
        R(false);
        upload.current = false;
        if (msg.includes("завершена")) log();
      }
    };
  });
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (subModal) {
          if (!running) openSub("");
        } else if (modal) {
          if (!running) open("");
        } else {
          F(false);
        }
      }
      if (modal || subModal || e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") jump(Math.min(total - 1, pos + 1));
      if (e.key === "ArrowLeft") jump(Math.max(0, pos - 1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [total, pos, modal, subModal, running]);
  function patch(v: Partial<Settings>) {
    set((old) => ({ ...old, ...v }));
    if ("range" in v || "custom" in v || "up" in v || "mode" in v) jump(0);
  }
  function closeAll() {
    openSub("");
    open("");
  }
  function log() {
    const a = [
      `${file.name} · ${target} · ${new Date().toLocaleString("ru")}`,
      ...history,
    ].slice(0, 25);
    H(a);
    localStorage.setItem("printlog", JSON.stringify(a));
  }
  function select(name: string) {
    T(name);
    localStorage.setItem("target", name);
    if (printers[name])
      localStorage.setItem(
        key,
        JSON.stringify({ ...saved(), [name]: printers[name] }),
      );
    closeAll();
  }
  async function read(f?: File) {
    if (!f || busy || running) return;
    B(true);
    closeAll();
    try {
      let p = await load(f);
      update(p);
      setFile({
        name: f.name,
        size:
          f.size > 1048576
            ? (f.size / 1048576).toFixed(1).replace(".", ",") + " МБ"
            : Math.ceil(f.size / 1024) + " КБ",
      });
      jump(0);
      Z(100);
      patch({ range: defaults.range, custom: "" });
      if (/\.(docx|pptx|xlsx?|ods)$/i.test(f.name))
        N("Упрощённый макет Office. Проверьте содержимое перед печатью.");
    } catch {
      N(
        "Не удалось прочитать файл. Проверьте формат или сохраните документ в PDF.",
      );
    } finally {
      B(false);
    }
  }
  function edit(action: string, id = pick) {
    let a = pages.slice(),
      to = id;
    if (!a[id]) return;
    if (action === "rotate") a[id] = { ...a[id], rot: (a[id].rot + 90) % 360 };
    else {
      if (action === "delete") a.splice(id, 1);
      if (action === "add") {
        to++;
        a.splice(to, 0, page());
      }
      if (action === "left" || action === "right") {
        to += action === "left" ? -1 : 1;
        [a[id], a[to]] = [a[to], a[id]];
      }
      patch({ range: defaults.range });
      to = Math.min(to, a.length - 1);
      P(to);
      jump(
        Math.max(
          0,
          layout({ ...s, range: defaults.range }, a).sheets.findIndex((q) =>
            q.ids.includes(to),
          ),
        ),
      );
    }
    update(a);
  }
  async function print() {
    if (!total || busy) return;
    openSub("");
    open("job");
    stop.current = false;
    R(true);
    upload.current = false;
    J("Подготовка документа…");
    try {
      if (target === demo) {
        for (let i = 0; i < 10; i++) {
          await new Promise((r) => setTimeout(r, 250));
          if (stop.current) return;
          J(`Демонстрация печати · ${(i + 1) * 10}%`);
        }
        J("Демонстрация завершена. Документ не отправлялся на принтер.");
        R(false);
        log();
        return;
      }
      const orientation = w > h ? "landscape" : "portrait",
        out = new jsPDF({ unit: "mm", orientation, format: [w, h] });
      let prev = -1,
        img = "";
      let both = target !== pdf && s.sides !== "Односторонняя",
        length = both ? physical * 2 : total;
      for (let n = 0; n < length * s.copies; n++) {
        let i = s.collate
          ? n % length
          : both
            ? Math.floor(n / (s.copies * 2)) * 2 + (n % 2)
            : Math.floor(n / s.copies);
        if (i >= total && n === length * s.copies - 1) break;
        J(`Подготовка · ${n + 1} / ${length * s.copies}`);
        await new Promise((r) => setTimeout(r, 5));
        if (stop.current) return;
        if (n) out.addPage([w, h], orientation);
        if (i >= total) continue;
        if (prev !== i) {
          img = render(
            pages,
            s,
            i,
            s.quality === "Черновик"
              ? 1050
              : s.quality === "Обычное"
                ? 1900
                : 3508,
          ).img.toDataURL("image/jpeg", 0.94);
          prev = i;
        }
        out.addImage(img, "JPEG", 0, 0, w, h, "p" + i);
      }
      let name = file.name.replace(/\.[^.]+$/, "") + " — печать.pdf";
      if (native) {
        upload.current = true;
        native.send(
          JSON.stringify({
            ...s,
            w,
            h,
            name,
            url: target === pdf ? "" : printers[target],
          }),
          out.output("datauristring").split(",")[1],
        );
      } else {
        out.save(name);
        J("PDF подготовлен для скачивания");
        log();
        R(false);
      }
    } catch {
      J("Не удалось подготовить документ");
      R(false);
    }
  }
  function cancel() {
    stop.current = true;
    if (upload.current && native) {
      J("Запрос отмены…");
      native.stop();
    } else {
      J("Остановлено");
      R(false);
    }
  }
  const btn = (
    icon: LucideIcon,
    label: string,
    action: () => void,
    disabled = false,
  ) => <IconBtn {...{ icon, label, action, disabled }} />;
  function row(
    k: keyof Settings,
    Icon: ComponentType<{ className?: string }>,
    tone: string,
    label?: string,
  ) {
    return (
      <button className="row" onClick={() => open(k)}>
        <span className="ric" style={{ color: tone }}>
          <Icon />
        </span>
        <span>{label || titles[k]}</span>
        <small>
          {k === "sides"
            ? s.sides === "Односторонняя"
              ? "Выкл."
              : s.sides === "По длинному краю"
                ? "Длинный край"
                : "Короткий край"
            : k === "range" && s.range === "Свой диапазон"
              ? s.custom || "Указать"
              : String(s[k])}
        </small>
        <ChevronRight className="chev" />
      </button>
    );
  }
  const stepper = (
    <div className="stepper">
      {btn(
        Minus,
        "Меньше копий",
        () => patch({ copies: s.copies - 1 }),
        s.copies === 1,
      )}
      <button onClick={() => open("copies")}>{s.copies}</button>
      {btn(
        Plus,
        "Больше копий",
        () => patch({ copies: s.copies + 1 }),
        s.copies >= 99,
      )}
    </div>
  );
  const number = (
    k: "copies" | "width" | "height" | "percent",
    label: string,
    max = 1000,
    min = 1,
  ) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        defaultValue={s[k]}
        onChange={(e) =>
          patch({
            [k]: Math.min(max, Math.max(min, Math.round(+e.target.value))),
          })
        }
        onBlur={(e) => (e.target.value = String(s[k]))}
      />
    </label>
  );
  const check = (k: "frame" | "collate", title: string) => (
    <label>
      {title}
      <input
        type="checkbox"
        checked={s[k]}
        onChange={() => patch({ [k]: !s[k] })}
      />
    </label>
  );
  const dropdown = (k: keyof typeof options) => (
    <button type="button" className="row" onClick={() => openSub(k)}>
      <span>{titles[k]}</span>
      <small>{k === "tile" ? `${s[k]} × ${s[k]}` : String(s[k])}</small>
      <ChevronRight className="chev" />
    </button>
  );
  const item = (
    icon: LucideIcon,
    label: string,
    action: () => void,
    active = false,
  ) => {
    const I = icon;
    return (
      <button className="item" onClick={action}>
        <I />
        {label}
        {active && <Check />}
      </button>
    );
  };
  function content(): ReactNode {
    switch (modal) {
      case "menu":
        return (
          <>
            {item(History, "История печати", () => open("history"))}
            {item(RefreshCw, "Сбросить настройки", () => {
              set(defaults);
              jump(0);
              Z(100);
              closeAll();
            })}
            {!native &&
              item(FileDown, "Скачать APK для Android", () => {
                const link = document.createElement("a");
                link.href = "./Print.apk";
                link.download = "Print.apk";
                link.click();
                closeAll();
              })}
            {item(Info, "О приложении", () => open("info"))}
          </>
        );
      case "history":
        return (
          <>
            {history.length ? (
              history.map((t, i) => <p key={i}>{t}</p>)
            ) : (
              <p>История пуста</p>
            )}
            {!!history.length &&
              item(Trash2, "Очистить историю", () => {
                H([]);
                localStorage.removeItem("printlog");
              })}
          </>
        );
      case "info":
        return (
          <p>
            Открывайте изображения, PDF, текст, DOCX, XLS, XLSX, CSV, ODS и
            PPTX. В документах и презентациях Office извлекается текст, таблицы
            отображаются упрощённо. В браузере доступны экспорт PDF и
            демонстрация печати. На Android для отправки по Wi-Fi нужен принтер
            IPP с поддержкой PDF.
          </p>
        );
      case "printer":
        return (
          <>
            {!native &&
              item(
                Printer,
                demo + " · Демо",
                () => select(demo),
                target === demo,
              )}
            {item(FileDown, pdf, () => select(pdf), target === pdf)}
            {Object.keys(printers).map((n) => (
              <div key={n}>
                {item(Printer, n, () => select(n), target === n)}
              </div>
            ))}
            {item(Wifi, "Поиск по Wi-Fi", () => {
              if (native) {
                S("Поиск принтеров IPP…");
                native.search();
                setTimeout(
                  () =>
                    S(
                      "Поиск завершён. Принтер должен быть в той же сети Wi-Fi.",
                    ),
                  10000,
                );
              } else
                S(
                  "Поиск по Wi-Fi доступен в Android-приложении. В браузере можно сохранить PDF.",
                );
            })}
            <p>{search}</p>
          </>
        );
      case "job":
        return (
          <>
            <p>{job}</p>
            {running && (
              <>
                <progress />
                <button className="danger" onClick={cancel}>
                  Остановить
                </button>
              </>
            )}
          </>
        );
      case "copies":
        return (
          <>
            {number("copies", "Копии", 99)}
            {check("collate", "Разобрать по копиям")}
          </>
        );
      case "go":
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (+go > 0 && +go <= total) {
                jump(+go - 1);
                closeAll();
              }
            }}
          >
            <label>
              Номер из {total}
              <input
                type="number"
                autoFocus
                min={1}
                max={total}
                required
                value={go}
                onChange={(e) => G(e.target.value)}
              />
            </label>
            <button className="apply">Перейти</button>
          </form>
        );
      case "grid":
        return (
          <>
            <div className="thumbs">
              {pages.map((p, i) => (
                <button
                  key={i}
                  className={pick === i ? "chosen" : ""}
                  onClick={() => {
                    P(i);
                    let n = sheets.findIndex((q) => q.ids.includes(i));
                    if (n !== -1) jump(n);
                  }}
                >
                  <span>
                    <Thumbnail p={p} />
                  </span>
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="tools">
              {btn(ArrowLeft, "Влево", () => edit("left"), !pick)}
              {btn(
                ArrowRight,
                "Вправо",
                () => edit("right"),
                pick === pages.length - 1,
              )}
              {btn(RotateCw, "Повернуть", () => edit("rotate"))}
              {btn(FilePlus2, "Добавить пустую страницу", () => edit("add"))}
              {btn(
                Trash2,
                "Удалить страницу",
                () => edit("delete"),
                pages.length === 1,
              )}
            </div>
          </>
        );
      case "more":
        return (
          <>
            {check("collate", "Разобрать по копиям")}
            <h3>Компоновка</h3>
            {dropdown("mode")}
            {s.mode === "Постер" ? (
              dropdown("tile")
            ) : s.mode === "Обычный" ? (
              <>
                {dropdown("up")}
                {s.up > 1 && dropdown("order")}
              </>
            ) : (
              <p>
                Альбомные листы, сгиб посередине. Используйте печать по
                короткому краю.
              </p>
            )}
            {check("frame", "Рамка страницы")}
            {dropdown("scale")}
            {s.scale === "Свой масштаб" && number("percent", "Процент", 500)}
            {dropdown("margin")}
            <h3>Бумага и качество</h3>
            {dropdown("tray")}
            {dropdown("type")}
            {dropdown("quality")}
            <h3>Цветокоррекция</h3>
            {(["light", "contrast", "sat", "r", "g", "b"] as const).map(
              (k, i) => (
                <label key={k}>
                  {
                    [
                      "Яркость",
                      "Контраст",
                      "Насыщенность",
                      "Красный",
                      "Зелёный",
                      "Синий",
                    ][i]
                  }
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={s[k]}
                    onChange={(e) => patch({ [k]: +e.target.value })}
                  />
                  {s[k]}%
                </label>
              ),
            )}
          </>
        );
      default:
        return (
          <>
            {options[modal as keyof typeof options]?.map((v) => (
              <button
                className={
                  "item " + (s[modal as keyof Settings] === v ? "active" : "")
                }
                key={v}
                onClick={() => {
                  patch({ [modal]: v });
                  if (v !== "Свой диапазон" && v !== "Свой размер") closeAll();
                }}
              >
                {v}
                {s[modal as keyof Settings] === v && <Check />}
              </button>
            ))}
            {modal === "range" && s.range === "Свой диапазон" && (
              <>
                <input
                  autoFocus
                  value={s.custom}
                  onChange={(e) => patch({ custom: e.target.value })}
                  placeholder="1-5, 8, 3"
                />
                <p>
                  {total
                    ? "Порядок ввода сохраняется."
                    : `Введите номера от 1 до ${pages.length} через запятую или диапазон.`}
                </p>
              </>
            )}
            {modal === "paper" && s.paper === "Свой размер" && (
              <>
                {number("width", "Ширина, мм", 1000, 30)}
                {number("height", "Высота, мм", 1000, 30)}
              </>
            )}
          </>
        );
    }
  }
  const sheetsWord =
    count % 100 >= 11 && count % 100 <= 14
      ? "листов"
      : count % 10 === 1
        ? "лист"
        : count % 10 >= 2 && count % 10 <= 4
          ? "листа"
          : "листов";
  return (
    <main
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        read(e.dataTransfer.files[0]);
      }}
    >
      <header>
        <div className="logo">
          <Printer />
        </div>
        <h1>Печать</h1>
        <input
          type="file"
          hidden
          ref={input}
          onChange={(e) => {
            read(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          className="filebtn"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <FolderOpen />
          Выбрать файл
        </button>
        {btn(EllipsisVertical, "Меню", () => open("menu"))}
      </header>
      <div className="workspace">
        <section className={"preview card " + (full ? "full" : "")}>
          <div className="filebar">
            <div className="pdf">
              {file.name.split(".").pop()?.slice(0, 4).toUpperCase()}
            </div>
            <div className="filename">
              <strong>{file.name}</strong>
              <small>
                {pages.length} стр. <b>•</b> {file.size}
              </small>
            </div>
            {btn(
              LayoutGrid,
              "Управление страницами",
              () => {
                P(current);
                open("grid");
              },
              !pages.length,
            )}
            {btn(
              full ? Minimize : Maximize,
              full ? "Свернуть" : "На весь экран",
              () => F(!full),
            )}
          </div>
          <div
            className="stage"
            onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              let d = touch.current - e.changedTouches[0].clientX;
              if (zoom === 100 && Math.abs(d) > 55)
                jump(Math.max(0, Math.min(total - 1, pos + Math.sign(d))));
            }}
          >
            {busy ? (
              "Открываем документ…"
            ) : total ? (
              <div
                className="sheet"
                ref={surface}
                style={{ width: `min(${zoom}cqw, ${(zoom * w) / h}cqh)` }}
              />
            ) : (
              "Проверьте диапазон страниц"
            )}
          </div>
          {preview.crop && (
            <div className="warning">Часть страницы выходит за поля</div>
          )}
          <footer>
            <div className="zoom">
              {btn(Minus, "Уменьшить", () => Z(zoom - 25), zoom <= 25)}
              <button onClick={() => Z(100)}>{zoom}%</button>
              {btn(Plus, "Увеличить", () => Z(zoom + 25), zoom >= 400)}
            </div>
            <div className="pager">
              {btn(ChevronLeft, "Предыдущая", () => jump(pos - 1), !pos)}
              <button
                onClick={() => {
                  G(String(pos + 1));
                  open("go");
                }}
              >
                {total ? pos + 1 : 0} <em>/</em> {total}
              </button>
              {btn(
                ChevronRight,
                "Следующая",
                () => jump(pos + 1),
                pos >= total - 1,
              )}
            </div>
            <div>
              {btn(
                RotateCw,
                "Повернуть страницу",
                () => edit("rotate", current),
                !total,
              )}
              {btn(
                Trash2,
                "Удалить страницу",
                () => edit("delete", current),
                pages.length <= 1 || !total,
              )}
            </div>
          </footer>
        </section>
        <aside>
          <button className="printer card" onClick={() => open("printer")}>
            {target === pdf ? <FileDown /> : <img src="./printer.svg" alt="" />}
            <div>
              <strong>{target}</strong>
              <small>
                {target === pdf ? (
                  "На устройство"
                ) : (
                  <>
                    <Wifi />
                    Wi-Fi {target === demo && <span>• Демо</span>}
                  </>
                )}
              </small>
            </div>
            <ChevronDown />
          </button>
          <div className="options card">
            <div className="row">
              <span className="ric" style={{ color: "#fafaff" }}>
                <Copy />
              </span>
              <button onClick={() => open("copies")}>Копии</button>
              {stepper}
            </div>
            {row("range", Files, "#fafaff")}
            {row("paper", Scan, "#fafaff")}
            {row("orientation", RectangleVertical, "#fafaff")}
            {row("color", PaletteIcon, "#fafaff", "Цветовой режим")}
            {row("sides", Layers, "#fafaff")}
            <button className="row extra" onClick={() => open("more")}>
              <span className="ric">
                <SlidersHorizontal />
              </span>
              Другие настройки
              <ChevronRight className="chev" />
            </button>
          </div>
          <button
            className="print"
            disabled={!total || busy || running}
            onClick={print}
          >
            {target === pdf ? <FileDown /> : <Printer />}
            {target === pdf ? pdf : "Печать"}
            <b>•</b>
            {count} {sheetsWord}
          </button>
        </aside>
      </div>
      {modal && (
        <div
          className="shade"
          onClick={() => {
            if (!running) closeAll();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className={"dialog " + modal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="heading">
              <h2>{titles[modal]}</h2>
              {!running && btn(X, "Закрыть", closeAll)}
            </div>
            <div className="body">{content()}</div>
            {!running &&
              !["menu", "go", "printer", "history"].includes(modal) && (
                <button
                  disabled={modal === "range" && !total}
                  className="apply"
                  onClick={closeAll}
                >
                  Готово
                </button>
              )}
          </section>
        </div>
      )}
      {subModal && (
        <div
          className="shade"
          style={{ zIndex: 15 }}
          onClick={() => {
            if (!running) openSub("");
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className={"dialog " + subModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="heading">
              <h2>{titles[subModal]}</h2>
              {!running && btn(X, "Закрыть", () => openSub(""))}
            </div>
            <div className="body">
              {options[subModal as keyof typeof options]?.map((v) => (
                <button
                  key={v}
                  className={
                    "item " +
                    (s[subModal as keyof Settings] === v ? "active" : "")
                  }
                  onClick={() => {
                    patch({
                      [subModal]: v,
                      ...(subModal === "mode" && v === "Буклет"
                        ? { sides: "По короткому краю", orientation: "Альбомная" }
                        : {}),
                    });
                    if (v !== "Свой диапазон" && v !== "Свой размер") openSub("");
                  }}
                >
                  {v}
                  {s[subModal as keyof Settings] === v && <Check />}
                </button>
              ))}
              {subModal === "range" && s.range === "Свой диапазон" && (
                <>
                  <input
                    autoFocus
                    value={s.custom}
                    onChange={(e) => patch({ custom: e.target.value })}
                    placeholder="1-5, 8, 3"
                  />
                  <p>
                    {total
                      ? "Порядок ввода сохраняется."
                      : `Введите номера от 1 до ${pages.length} через запятую или диапазон.`}
                  </p>
                </>
              )}
              {subModal === "paper" && s.paper === "Свой размер" && (
                <>
                  {number("width", "Ширина, мм", 1000, 30)}
                  {number("height", "Высота, мм", 1000, 30)}
                </>
              )}
            </div>
            {!running && (
              <button className="apply" onClick={() => openSub("")}>
                Готово
              </button>
            )}
          </section>
        </div>
      )}
      {notice && <div className="notice">{notice}</div>}
    </main>
  );
}
export default App;
