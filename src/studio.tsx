import { useState } from "react";
import { base, defaults, groups, titles, type Photo } from "./data";
export const initial = {
  config: defaults,
  photos: base,
  voices: Array(6).fill("") as string[],
};
export type Pack = typeof initial;
function read(file: Blob) {
  return new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = no;
    r.readAsDataURL(file);
  });
}
async function optimize(f: File) {
  const b = await createImageBitmap(f),
    k = Math.min(1, 1600 / Math.max(b.width, b.height)),
    c = document.createElement("canvas");
  c.width = b.width * k;
  c.height = b.height * k;
  c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c.toDataURL("image/webp", 0.88);
}
async function drive() {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID,
    key = import.meta.env.VITE_GOOGLE_API_KEY,
    app = import.meta.env.VITE_GOOGLE_APP_ID;
  if (!id || !key || !app)
    throw Error(
      "ต้องตั้งค่า Google Picker ใน .env ก่อน หรือเลือกไฟล์จาก Google Drive for Desktop",
    );
  const w = window as any;
  for (const url of [
    "https://accounts.google.com/gsi/client",
    "https://apis.google.com/js/api.js",
  ])
    await new Promise<void>((resolve, reject) => {
      const e = document.createElement("script");
      e.src = url;
      e.onload = () => resolve();
      e.onerror = reject;
      document.head.appendChild(e);
    });
  await new Promise((ok) => w.gapi.load("picker", ok));
  const token = await new Promise<string>((ok, no) =>
    w.google.accounts.oauth2
      .initTokenClient({
        client_id: id,
        scope: "https://www.googleapis.com/auth/drive.file",
        callback: (a: any) =>
          a.access_token ? ok(a.access_token) : no(Error("ไม่ได้รับสิทธิ์")),
        error_callback: no,
      })
      .requestAccessToken(),
  );
  const p = w.google.picker;
  const dialog = document.querySelector("dialog")!;
  dialog.close();
  try {
    const docs = await new Promise<any[]>((ok) =>
      new p.PickerBuilder()
        .addView(
          new p.DocsView()
            .setIncludeFolders(true)
            .setMimeTypes("image/png,image/jpeg,image/webp"),
        )
        .setDeveloperKey(key)
        .setAppId(app)
        .setOAuthToken(token)
        .enableFeature(p.Feature.MULTISELECT_ENABLED)
        .setCallback((d: any) => {
          if (d.action === "picked") ok(d.docs);
          if (d.action === "cancel") ok([]);
        })
        .build()
        .setVisible(true),
    );
    return Promise.all(
      docs.map(async (d) => {
        const r = await fetch(
          "https://www.googleapis.com/drive/v3/files/" +
            encodeURIComponent(d.id) +
            "?alt=media",
          { headers: { Authorization: "Bearer " + token } },
        );
        if (!r.ok) throw Error("อ่านรูปไม่ได้");
        const b = await r.blob();
        return new File([b], d.name, { type: b.type });
      }),
    );
  } finally {
    dialog.showModal();
  }
}
function validate(data: Pack) {
  const c = data.config,
    strings = (a: unknown, n: number) =>
      Array.isArray(a) &&
      a.length === n &&
      a.every((v) => typeof v === "string");
  if (
    !strings([c.name, c.bio, c.contact, c.email], 4) ||
    !strings(c.script, 6) ||
    !Array.isArray(c.projects) ||
    c.projects.length < 10 ||
    !c.projects.every((a) => strings(a, 3)) ||
    !strings(data.voices, 6) ||
    data.voices.some((a) => a && !/^data:audio\/[\w.+-]+;base64,/.test(a)) ||
    !Array.isArray(data.photos) ||
    data.photos.some(
      (p) =>
        typeof p.label !== "string" ||
        typeof p.id !== "string" ||
        typeof p.url !== "string" ||
        !Number.isInteger(p.zone) ||
        !groups[p.zone] ||
        (!base.some((x) => x.url === p.url) &&
          !/^data:image\/(jpeg|webp|png);base64,/.test(p.url)),
    )
  )
    throw Error("ไฟล์ไม่ตรงรูปแบบ");
  return data;
}
export function Studio({
  pack,
  save,
}: {
  pack: Pack;
  save: (p: Pack) => Promise<void>;
}) {
  const [draft, set] = useState(() => structuredClone(pack)),
    [tab, T] = useState(0),
    [zone, Z] = useState(0),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  const { config: c, photos, voices } = draft;
  const sync = () => set({ ...draft });
  async function task(fn: () => Promise<void>) {
    B(true);
    M("");
    try {
      await fn();
    } catch (e) {
      M(String(e));
    } finally {
      B(false);
    }
  }
  async function add(files: File[]) {
    const out: Photo[] = [];
    for (const f of files.filter((f) =>
      /^image\/(png|jpeg|webp)$/.test(f.type),
    )) {
      out.push({
        id: crypto.randomUUID(),
        label: f.name.replace(/\.[^.]+$/, ""),
        zone,
        url: await optimize(f),
      });
    }
    set({ ...draft, photos: [...out, ...photos] });
    M("เพิ่มแล้ว " + out.length + " ภาพ");
  }
  function exportPack() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(draft)], { type: "application/json" }),
    );
    a.download = "TonyUniverse.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const opts = groups.map((g, i) => (
    <option key={g} value={i}>
      {g}
    </option>
  ));
  return (
    <>
      <h2>Portfolio Studio</h2>
      <div className="tabs">
        {["ประวัติ", "ผลงาน", "ภาพถ่าย", "พากย์", "ไฟล์"].map((v, i) => (
          <button
            className={i === tab ? "active" : ""}
            key={i}
            onClick={() => T(i)}
          >
            {v}
          </button>
        ))}
      </div>
      <fieldset disabled={busy}>
        {tab === 0 &&
          (["name", "bio", "contact", "email"] as const).map((k, i) => (
            <label key={k}>
              {["ชื่อที่แสดง", "ประวัติ", "ที่อยู่ติดต่อ", "อีเมลสาธารณะ"][i]}
              <textarea
                rows={i === 1 ? 7 : 2}
                value={c[k]}
                onChange={(e) => {
                  c[k] = e.target.value;
                  sync();
                }}
              />
            </label>
          ))}
        {tab === 1 && (
          <>
            {c.projects.map((a, i) => (
              <details key={i}>
                <summary>
                  {a[0]} · {a[1]}
                </summary>
                {a.map((v, j) => (
                  <label key={j}>
                    {["ชื่อ", "สถานะ", "รายละเอียด"][j]}
                    <textarea
                      rows={j === 2 ? 4 : 1}
                      value={v}
                      onChange={(e) => {
                        a[j] = e.target.value;
                        sync();
                      }}
                    />
                  </label>
                ))}
              </details>
            ))}
            <button
              onClick={() => {
                c.projects.push(["โครงการใหม่", "กำลังพัฒนา", ""]);
                sync();
              }}
            >
              ＋ เพิ่มโครงการ
            </button>
          </>
        )}
        {tab === 2 && (
          <>
            <p>
              เลือกหมวดก่อนนำเข้า ใช้เฉพาะภาพที่ได้รับอนุญาตและไม่มีข้อมูลผู้ป่วย
              ภาพแรกในหมวดบุคคลใช้เปิดเรื่อง
            </p>
            <select value={zone} onChange={(e) => Z(+e.target.value)}>
              {opts}
            </select>
            <div
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!busy) task(() => add(Array.from(e.dataTransfer.files)));
              }}
            >
              ลากภาพมาวางที่นี่
              {[false, true].map((folder) => (
                <label key={String(folder)}>
                  {folder ? "โฟลเดอร์" : "เลือกหลายภาพ"}
                  <input
                    type="file"
                    multiple
                    {...(folder ? { webkitdirectory: "" } : {})}
                    accept="image/jpeg,image/webp,image/png"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      task(() => add(files));
                      e.target.value = "";
                    }}
                  />
                </label>
              ))}
              <button onClick={() => task(async () => add(await drive()))}>
                Google Drive
              </button>
            </div>
            {photos.map((p, i) => (
              <div className="photoRow" key={p.id}>
                <img src={p.url} loading="lazy" />
                <div>
                  <input
                    value={p.label}
                    onChange={(e) => {
                      p.label = e.target.value;
                      sync();
                    }}
                  />
                  <select
                    value={p.zone}
                    onChange={(e) => {
                      p.zone = +e.target.value;
                      sync();
                    }}
                  >
                    {opts}
                  </select>
                </div>
                <button
                  onClick={() => {
                    photos.unshift(...photos.splice(i, 1));
                    sync();
                  }}
                >
                  ↑
                </button>
                <button
                  onClick={() => {
                    photos.splice(i, 1);
                    sync();
                  }}
                >
                  ลบ
                </button>
              </div>
            ))}
          </>
        )}
        {tab === 3 && (
          <>
            <p>
              แก้คำบรรยายและเปลี่ยนไฟล์เสียงแยกกัน เสียงยาวเกิน 10 วินาทีจะถูกตัดเมื่อเปลี่ยนฉาก
            </p>
            {titles.map((v, i) => (
              <details key={v}>
                <summary>{v}</summary>
                <textarea
                  rows={4}
                  value={c.script[i]}
                  onChange={(e) => {
                    c.script[i] = e.target.value;
                    sync();
                  }}
                />
                <audio controls src={voices[i] || "./" + i + ".mp3"} />
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => {
                    let f = e.target.files?.[0];
                    if (f)
                      task(async () => {
                        voices[i] = await read(f);
                        sync();
                      });
                  }}
                />
                <button
                  onClick={() => {
                    voices[i] = "";
                    sync();
                  }}
                >
                  ใช้เสียงเดิม
                </button>
              </details>
            ))}
          </>
        )}
        {tab === 4 && (
          <>
            <p>
              JSON รวมข้อมูล ภาพและเสียงที่นำเข้า ใช้กับโปรเจกต์รุ่นเดียวกัน เก็บไฟล์นี้เป็นส่วนตัว
            </p>
            <button onClick={exportPack}>Export JSON</button>
            <label>
              Import JSON
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    task(async () => {
                      set(validate(JSON.parse(await f.text())));
                      M("ตรวจสอบแล้ว กดบันทึกเพื่อยืนยัน");
                    });
                }}
              />
            </label>
          </>
        )}
      </fieldset>
      <footer>
        {busy ? "กำลังประมวลผล…" : msg}
        <button
          disabled={busy}
          className="cta"
          onClick={() => task(() => save(validate(draft)))}
        >
          บันทึกในเครื่อง
        </button>
      </footer>
    </>
  );
}
