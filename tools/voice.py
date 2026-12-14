"""สร้างเสียงพากย์ 6 ฉาก (public/0.mp3 ถึง 5.mp3) จาก src/script.json
ด้วยเสียง Microsoft Neural th-TH-NiwatNeural ผ่าน edge-tts (ต้องใช้อินเทอร์เน็ต ข้อความบทพากย์ถูกส่งไปยัง Microsoft)

ต้องมี: pip install edge-tts และ ffmpeg ใน PATH
ใช้งานจากโฟลเดอร์ Tony:   python tools/voice.py
ดูความยาวเสียงตามธรรมชาติก่อน:  python tools/voice.py src/script.json public probe
จากนั้น npm run build เพื่ออัปเดต dist
"""
import asyncio, json, subprocess, sys, re, tempfile
from pathlib import Path
import edge_tts

VOICE = "th-TH-NiwatNeural"
TARGET = 8.9      # seconds of speech we aim for
LEAD = 0.30       # silence before speech
TOTAL = 9.60      # final clip length (player switches scene every 10 s)

# Spoken form for words the Thai voice reads badly; on-screen text stays as written.
SPOKEN = {"จรัญญู ทองเอนก": "จะรันยู ทองอเนก"}  # read "ทอง-อะ-เหนก", not "ทอง-เอง-กะ"

root = Path(__file__).resolve().parent.parent
script = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else root / "src/script.json").read_text(encoding="utf-8"))
out = Path(sys.argv[2] if len(sys.argv) > 2 else root / "public"); out.mkdir(parents=True, exist_ok=True)
probe = len(sys.argv) > 3 and sys.argv[3] == "probe"
raw = Path(tempfile.mkdtemp(prefix="tony-voice-"))  # intermediate files stay out of public


def speech_len(path: Path) -> float:
    """Length after trimming leading/trailing silence."""
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af",
         "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,"
         "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse",
         "-f", "wav", "-"], capture_output=True)
    pcm = len(r.stdout) - 44
    return pcm / 2 / 24000


async def tts(text: str, rate: int, path: Path):
    c = edge_tts.Communicate(text, VOICE, rate=f"{rate:+d}%")
    await c.save(str(path))


def finish(src: Path, dst: Path):
    trim = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,"
            "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse")
    tone = ("highpass=f=75,"
            "equalizer=f=220:t=q:w=1.0:g=1.2,"          # a little warmth
            "equalizer=f=6800:t=q:w=1.5:g=-2.0,"        # soften sibilance
            "acompressor=threshold=-20dB:ratio=2:attack=12:release=180:makeup=1")
    first = f"{trim},{tone}"
    # pass 1: measure loudness
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(src), "-af",
                        first + ",loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json",
                        "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8")
    m = json.loads(re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr).group(0))
    norm = (f"loudnorm=I=-16:TP=-1.5:LRA=7:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
            f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:"
            f"offset={m['target_offset']}:linear=true")
    chain = (f"{first},{norm},aresample=44100,asetpts=N/SR/TB,"
             f"afade=t=in:d=0.04,areverse,afade=t=in:d=0.18,areverse,asetpts=N/SR/TB,"
             f"adelay=delays={int(LEAD*1000)}:all=1,asetpts=N/SR/TB,"
             f"apad=whole_len={int(TOTAL*44100)},atrim=end_sample={int(TOTAL*44100)}")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src),
                    "-af", chain, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "96k",
                    "-map_metadata", "-1", str(dst)], check=True)


async def main():
    for i, line in enumerate(script):
        text = line
        for k, v in SPOKEN.items():
            text = text.replace(k, v)
        p0 = raw / f"{i}_r0.mp3"
        await tts(text, 0, p0)
        n = speech_len(p0)
        if probe:
            print(f"{i}: natural {n:.2f}s")
            continue
        rate = round((n / TARGET - 1) * 100)
        rate = max(-7, min(18, rate))
        p = raw / f"{i}_final.mp3"
        await tts(text, rate, p)
        s = speech_len(p)
        if s > TOTAL - LEAD - 0.25:            # still too long -> speed up a bit more
            rate += round((s / TARGET - 1) * 100) + 1
            await tts(text, rate, p)
            s = speech_len(p)
        finish(p, out / f"{i}.mp3")
        print(f"{i}: natural {n:.2f}s  rate {rate:+d}%  speech {s:.2f}s")


asyncio.run(main())
