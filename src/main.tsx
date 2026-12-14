import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
import {
  Play,
  Pause,
  Settings2,
  Maximize,
  Minimize,
  SkipForward,
  SkipBack,
  RotateCcw,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Music2,
  ChevronRight,
  ChevronLeft,
  X,
  Orbit,
  Home,
  ArrowUpRight,
  Images,
  Move3d,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import "@fontsource/ibm-plex-sans-thai/thai-400.css";
import "@fontsource/orbitron/latin-800.css";
import "@fontsource/space-grotesk/latin-500.css";
import "./style.css";
import { groups, titles, rooms, items, research, type Photo } from "./data";
import { initial, Studio, type Pack } from "./studio";
import { player as p } from "./player";
const pad = (n: number) => String(n).padStart(2, "0");
const filmZones = [0, 1, 2, 3, 4, 7];
const Btn = ({
  label,
  go,
  children,
  on = false,
}: {
  label: string;
  go: () => void;
  children: React.ReactNode;
  on?: boolean;
}) => (
  <button
    className={"icon " + (on ? "active" : "")}
    aria-label={label}
    title={label}
    onClick={go}
  >
    {children}
  </button>
);
function App() {
  const [pack, P] = useState(initial),
    [mode, M] = useState("home"),
    [zone, Z] = useState(0),
    [time, T] = useState(0),
    [modal, D] = useState(""),
    [pick, I] = useState(0),
    [photo, F] = useState<Photo>(),
    [quality, Q] = useState("auto"),
    [reduce, R] = useState(
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [flat, H] = useState(false),
    [loading, L] = useState(true),
    [full, U] = useState(false),
    [err, E] = useState(""),
    [, force] = useState(0);
  const [page, G] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const home = mode === "home",
    film = mode === "film",
    end = mode === "end",
    explore = mode === "explore",
    scene = Math.min(5, Math.floor(time / 10)),
    z = film ? filmZones[scene] : end ? 7 : home ? 0 : zone;
  const { config: c, photos } = pack,
    list = items(z, c),
    local = photos.filter((a) => a.zone === z);
  const pics =
    z === 6 || end || (film && z === 7)
      ? photos
      : z === 5 && !local.length
        ? photos.filter((a) => a.zone === 4)
        : local;
  const refresh = () => force((v) => v + 1);
  const show = (m: string) => {
    if (p.running) {
      p.seek(p.time(), false);
      T(p.time());
    }
    D(m);
  };
  const open = (i: number) => {
    I(i);
    show("item");
  };
  const view = (v: Photo) => {
    F(v);
    show("photo");
  };
  const navigate = (i: number) => {
    G(0);
    Z((i + 9) % 9);
    I(0);
    D("");
  };
  const leave = (m: string) => {
    p.seek(0, false);
    T(0);
    M(m);
    D("");
    navigate(0);
  };
  async function start(i = 0) {
    L(true);
    D("");
    p.seek(0, false);
    try {
      await p.load(pack);
    } catch {
      E("ไม่สามารถเริ่มเสียงได้");
    }
    T(i * 10);
    M("film");
    L(false);
    p.seek(i * 10, true);
  }
  function seek(t: number, play = p.running) {
    if (t >= 60) {
      p.seek(60, false);
      T(60);
      M("end");
      return;
    }
    p.seek(t, play);
    T(p.time());
    refresh();
  }
  const change = (d: number) =>
    film ? seek(Math.max(0, (scene + d) * 10)) : navigate(z + d);
  function mix(k: "music" | "voice") {
    p[k] = !p[k];
    p.mix();
    if (p.fallback) p.seek(p.time());
    refresh();
  }
  function volume(n: number) {
    p.volume = n;
    p.mix();
    refresh();
  }
  useEffect(() => {
    get<Pack>("tony-v1")
      .then((v) => {
        if (v) P(v);
      })
      .catch(() => E("เปิดพื้นที่บันทึกไม่ได้"))
      .finally(() => L(false));
    const full = () => U(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", full);
    document.onvisibilitychange = () => {
      if (document.hidden && p.running) seek(p.time(), false);
    };
    return () => document.removeEventListener("fullscreenchange", full);
  }, []);
  useEffect(() => {
    if (!film) return;
    let id = 0,
      prev = -100;
    function run(n: number) {
      if (p.running) {
        p.tick();
        if (n - prev >= 32) {
          prev = n;
          T(p.time());
        }
        if (p.time() >= 60) {
          seek(60);
          return;
        }
      }
      id = requestAnimationFrame(run);
    }
    id = requestAnimationFrame(run);
    return () => cancelAnimationFrame(id);
  }, [film]);
  useEffect(() => {
    if (flat) return;
    let off: (() => void) | undefined,
      stop = false;
    import("./world")
      .then(({ createWorld }) => {
        if (!stop && canvas.current)
          off = createWorld(
            canvas.current,
            {
              zone: z,
              mode,
              photos: z === 6 ? pics.slice(page * 9, page * 9 + 9) : pics,
              index: pick,
              quality,
              reduce,
              clock: p.time,
              select: (n) => {
                if (n >= 0 && pics[n + (z === 6 ? page * 9 : 0)])
                  view(pics[n + (z === 6 ? page * 9 : 0)]);
                else if (list.length)
                  open(Math.min(list.length - 1, Math.max(0, -n - 1)));
              },
            },
            () => H(true),
          );
      })
      .catch(() => H(true));
    return () => {
      stop = true;
      off?.();
    };
  }, [mode, z, pack, quality, flat, reduce, page]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        modal ||
        loading ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement).tagName,
        )
      )
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        if (film || explore) change(e.key === "ArrowRight" ? 1 : -1);
      } else if (e.key === " " && film) {
        e.preventDefault();
        seek(p.time(), !p.running);
      } else if (e.key === "Escape") leave("home");
      else if (explore && /^[1-9]$/.test(e.key)) navigate(+e.key - 1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const controls = (
    <>
      <Btn label="เสียงบรรยาย" go={() => mix("voice")} on={p.voice}>
        {p.voice ? <Mic /> : <MicOff />}
      </Btn>
      <Btn label="ดนตรี" go={() => mix("music")} on={p.music}>
        <Music2 />
      </Btn>
      <input
        aria-label="ระดับเสียง"
        className="vol"
        type="range"
        min="0"
        max="1"
        step=".01"
        value={p.volume}
        onChange={(e) => volume(+e.target.value)}
      />
    </>
  );
  const brand = (
    <button className="brand" aria-label="หน้าหลัก" onClick={() => leave("home")}>
      <svg width="46" height="40" viewBox="0 0 50 44">
        <path fill="#65eeff" d="M1 4H49L44 12H31L25 39L19 12H6Z" />
        <path fill="white" d="M6 16H14L23 42ZM44 16H36L27 42Z" />
      </svg>
      <span>
        TONY <b>AI</b>
        <small>UNIVERSE</small>
      </span>
    </button>
  );
  const title = (
    <div className="titlewrap">
      <i className="flare" />
      <h1>
        TONY AI<span>UNIVERSE</span>
      </h1>
    </div>
  );
  return (
    <main className={mode + (reduce ? " reduced" : "")}>
      <div
        className="space"
        key={mode}
        style={
          film && !reduce
            ? {
                filter:
                  "blur(" +
                  Math.pow(Math.abs((time % 10) - 5) / 5, 18) * 6 +
                  "px)",
              }
            : undefined
        }
      >
        <div className="sky" />
        {!flat ? (
          <canvas ref={canvas} aria-label="พื้นที่สามมิติ" />
        ) : pics.length && !home ? (
          <button className="fallback" onClick={() => explore && view(pics[0])}>
            <img
              src={
                pics[film ? Math.floor((time % 10) / 4) % pics.length : 0].url
              }
            />
          </button>
        ) : (
          <Orbit className="fallback" />
        )}
      </div>
      {!explore && <div className="grain" />}
      {film && <div className="bars" />}
      {film && !reduce && <div className="streak" key={"s" + scene} />}
      <header>
        {brand}
        <div className="tools">
          {explore && (
            <Btn label="เล่นบทนำอีกครั้ง" go={() => start()}>
              <RotateCcw />
            </Btn>
          )}
          <button
            className="sound"
            aria-label="เปิดปิดเสียงทั้งหมด"
            onClick={() => volume(p.volume ? 0 : 0.85)}
          >
            {p.volume ? <Volume2 /> : <VolumeX />}
            <span>SOUND {p.volume ? "ON" : "OFF"}</span>
          </button>
          <Btn label="ตั้งค่า" go={() => show("settings")}>
            <Settings2 />
          </Btn>
          <Btn
            label="เต็มจอ"
            go={() => {
              if (full) document.exitFullscreen();
              else if (document.documentElement.requestFullscreen)
                document.documentElement
                  .requestFullscreen()
                  .catch(() => E("อุปกรณ์นี้ไม่รองรับเต็มจอ"));
              else E("ใช้เพิ่มไปยังหน้าจอโฮมเพื่อแสดงเต็มจอ");
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </Btn>
        </div>
      </header>
      {home && (
        <>
          <section className="hero">
            <div className="kicker">CINEMATIC PORTFOLIO</div>
            {title}
            <p>
              Transforming Healthcare Through
              <br className="mobile" /> Research, Innovation &amp; Artificial
              Intelligence
            </p>
            <button
              className="cta enter"
              disabled={loading}
              onClick={() => start()}
            >
              <Play fill="currentColor" /> ENTER MY UNIVERSE
            </button>
            <button className="skip" onClick={() => leave("explore")}>
              SKIP INTRO <SkipForward />
            </button>
          </section>
          <div className="chapters">
            <div className="legend">
              THE JOURNEY <span /> 01:00
            </div>
            <nav>
              {[
                "Beginning",
                "Public Health",
                "Research",
                "Education",
                "Innovation",
                "Future",
              ].map((v, i) => (
                <button key={v} disabled={loading} onClick={() => start(i)}>
                  <b>0{i + 1}</b>
                  {v}
                </button>
              ))}
            </nav>
          </div>
        </>
      )}
      {film && (
        <>
          <div
            className="warp"
            style={{
              opacity: reduce ? 0 : Math.pow(Math.abs((time % 10) - 5) / 5, 24),
            }}
          />
          <div className="stamp" key={"t" + scene}>
            0{scene + 1} / 06 <span>{titles[scene]}</span>
          </div>
          <section
            key={"f" + scene}
            className="filmtext"
            style={{
              opacity: reduce
                ? 1
                : Math.min(1, (10 - (time % 10)) * 2, (time % 10) * 2),
            }}
          >
            <h2>
              {
                [
                  c.name,
                  "Public Health",
                  "The Researcher",
                  "The Educator",
                  "The Innovator",
                  flat ? "TONY AI UNIVERSE" : "The Future",
                ][scene]
              }
            </h2>
            <div className="micro">
              {
                [
                  "PUBLIC HEALTH · RESEARCH · AI INNOVATION",
                  "COMMUNITY HEALTH · HEALTH DATA · STRATEGY",
                  research
                    .slice(
                      Math.floor((time % 10) / 2.5) * 2,
                      Math.floor((time % 10) / 2.5) * 2 + 2,
                    )
                    .join(" · "),
                  "AI · MEDICINE · NURSING · PUBLIC HEALTH",
                  c.projects
                    // keep place names out of the film
                    .filter(([n]) => !/selaphum|เสลภูมิ/i.test(n))
                    .slice(
                      Math.floor((time % 10) / 2) * 2,
                      Math.floor((time % 10) / 2) * 2 + 2,
                    )
                    .map((a) => a[0] + " (" + a[1] + ")")
                    .join(" · "),
                  "RESEARCH. INNOVATION. INTELLIGENCE.",
                ][scene]
              }
            </div>
            <p>{c.script[scene]}</p>
          </section>
          <div className="deck">
            <input
              aria-label="เวลา"
              type="range"
              min="0"
              max="60"
              step=".01"
              value={time}
              onChange={(e) => seek(+e.target.value)}
            />
            <div className="row">
              <Btn label="ย้อนฉาก" go={() => change(-1)}>
                <SkipBack />
              </Btn>
              <Btn
                label={p.running ? "หยุด" : "เล่น"}
                go={() => seek(p.time(), !p.running)}
              >
                {p.running ? <Pause /> : <Play />}
              </Btn>
              <Btn label="ฉากถัดไป" go={() => change(1)}>
                <SkipForward />
              </Btn>
              <small>00:{pad(Math.floor(time))} / 01:00</small>
              <div className="audio">{controls}</div>
              <button className="skip" onClick={() => leave("explore")}>
                SKIP INTRO <SkipForward />
              </button>
            </div>
          </div>
        </>
      )}
      {end && (
        <section className="hero">
          <div className="kicker">RESEARCH. INNOVATION. INTELLIGENCE.</div>
          {title}
          <p>BUILDING THE FUTURE OF HEALTHCARE</p>
          <button className="cta" onClick={() => leave("explore")}>
            EXPLORE MY UNIVERSE <ArrowRight />
          </button>
          <button className="skip" onClick={() => start()}>
            <RotateCcw /> REPLAY
          </button>
        </section>
      )}
      {explore && (
        <>
          <div className="zones">
            <Btn label="ก่อนหน้า" go={() => change(-1)}>
              <ChevronLeft />
            </Btn>
            <button className="zone" onClick={() => show("rooms")}>
              <Orbit /> 0{z + 1} / 09 · {rooms[z]}
            </button>
            <Btn label="ถัดไป" go={() => change(1)}>
              <ChevronRight />
            </Btn>
          </div>
          <article key={z}>
            <div className="micro">{groups[z]}</div>
            <h2>{rooms[z]}</h2>
            {z === 0 && <p>{c.bio}</p>}
            {z === 6 && pics.length > 9 && (
              <button
                className="entry"
                onClick={() => G((page + 1) % Math.ceil(pics.length / 9))}
              >
                ชุดภาพ 3D {page + 1} / {Math.ceil(pics.length / 9)}{" "}
                <ChevronRight />
              </button>
            )}
            {z === 6 ? (
              <div className="gallery">
                {pics.map((a) => (
                  <button key={a.id} onClick={() => view(a)}>
                    <img loading="lazy" src={a.url} />
                    {a.label}
                  </button>
                ))}
                {!pics.length && "เพิ่มภาพใน Portfolio Studio"}
              </div>
            ) : (
              list.map(([name, status], i) => (
                <button className="entry" key={i} onClick={() => open(i)}>
                  <span>
                    {name}
                    {status && <small>{status}</small>}
                  </span>
                  <ArrowUpRight />
                </button>
              ))
            )}
            {z === 8 && (
              <>
                {c.contact && <p>{c.contact}</p>}
                {!c.contact && !c.email && (
                  <p>เพิ่มช่องทางติดต่อ เช่น อีเมล ได้ใน Portfolio Studio</p>
                )}
                {c.email && (
                  <a href={"mailto:" + encodeURIComponent(c.email)}>
                    {c.email}
                  </a>
                )}
              </>
            )}
            <button className="skip" onClick={() => navigate(z + 1)}>
              NEXT · {rooms[(z + 1) % 9]} <ArrowRight />
            </button>
          </article>
          <div className="hint">
            <Move3d /> ลากเพื่อหมุน · แตะวัตถุเพื่อดูรายละเอียด
          </div>
        </>
      )}
      {err && (
        <button className="error" onClick={() => E("")}>
          {err} ×
        </button>
      )}
      {loading && (
        <div className="load">
          <Orbit /> LOADING UNIVERSE
        </div>
      )}
      <dialog
        ref={dialog}
        onCancel={() => D("")}
        className={modal === "photo" ? "viewer" : ""}
      >
        <button aria-label="ปิด" className="close icon" onClick={() => D("")}>
          <X />
        </button>
        {modal === "settings" && (
          <>
            <h2>Experience</h2>
            <div className="row">{controls}</div>
            <label>
              คุณภาพกราฟิก
              <select value={quality} onChange={(e) => Q(e.target.value)}>
                <option value="auto">อัตโนมัติ</option>
                <option value="high">สูง</option>
                <option value="medium">ปานกลาง</option>
                <option value="low">ประหยัดทรัพยากร</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={!flat}
                onChange={() => H(!flat)}
              />{" "}
              เปิดภาพ 3D
            </label>
            <label>
              <input
                type="checkbox"
                checked={reduce}
                onChange={() => R(!reduce)}
              />{" "}
              ลดการเคลื่อนไหว
            </label>
            <button className="entry" onClick={() => D("studio")}>
              Portfolio Studio · แก้ไขข้อมูล <SlidersHorizontal />
            </button>
            <button className="entry" onClick={() => start()}>
              Replay Intro <RotateCcw />
            </button>
            <button className="entry" onClick={() => leave("explore")}>
              Explore <Orbit />
            </button>
            {film && (
              <button
                className="cta"
                onClick={() => {
                  D("");
                  seek(p.time(), true);
                }}
              >
                เล่นต่อ
              </button>
            )}
          </>
        )}
        {modal === "studio" && (
          <Studio
            pack={pack}
            save={async (a) => {
              await set("tony-v1", a);
              G(0);
              P(a);
              if (film) await p.load(a);
              D("");
            }}
          />
        )}
        {modal === "rooms" && (
          <>
            <h2>Explore</h2>
            {rooms.map((a, i) => (
              <button className="entry" key={a} onClick={() => navigate(i)}>
                0{i + 1}　{a}
                <ChevronRight />
              </button>
            ))}
          </>
        )}
        {modal === "item" && list[pick] && (
          <>
            <div className="micro">{list[pick][1] || rooms[z]}</div>
            <h2>{list[pick][0]}</h2>
            <p>{list[pick][2]}</p>
            {pics
              .filter(
                (a) =>
                  a.label === list[pick][0] ||
                  (a.id === "er" && pick === 5 && z === 4),
              )
              .map((a) => (
                <img key={a.id} src={a.url} />
              ))}
          </>
        )}
        {modal === "photo" && photo && (
          <>
            <img src={photo.url} />
            <div className="row">
              <Btn
                label="ภาพก่อนหน้า"
                go={() =>
                  F(
                    photos[
                      (photos.indexOf(photo) + photos.length - 1) %
                        photos.length
                    ],
                  )
                }
              >
                <ChevronLeft />
              </Btn>
              {photo.label}
              <Btn
                label="ภาพต่อไป"
                go={() =>
                  F(photos[(photos.indexOf(photo) + 1) % photos.length])
                }
              >
                <ChevronRight />
              </Btn>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
// Netlify's free plan pins a "Powered by Netlify" badge to the bottom-right corner.
// Flag it on <html> so style.css can keep the controls out from under it.
const badge = () =>
  document.documentElement.classList.toggle(
    "nl-badge",
    !!document.getElementById("nl-badge-frame"),
  );
new MutationObserver(badge).observe(document.body, { childList: true });
badge();
createRoot(document.getElementById("root")!).render(<App />);
