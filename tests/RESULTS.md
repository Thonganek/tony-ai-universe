# รายงานทดสอบ

ทดสอบด้วย Playwright และ Chromium แบบ headless ที่ใช้ SwiftShader ใน Linux เสียงในเบราว์เซอร์ทดสอบถูกปิดที่ระบบ จึงตรวจการโหลดไฟล์ ระดับสัญญาณและระยะเวลาด้วย FFmpeg แยกต่างหาก ไม่ได้ประเมินการออกเสียงภาษาไทยโดยการฟัง

- npm install, npm run dev, npm run build และตัวเปิด node local.mjs ผ่าน
- ทดสอบ 1280 × 800 เปิดจากหน้าหลัก เล่นต่อเนื่องครบหกช่วง เข้าหน้าจบ และเปิดรายละเอียดทั้ง 9 พื้นที่ ไม่พบ console error หรือ warning ในการทดสอบรอบสุดท้าย
- 390 × 844 ทดสอบ layout หยุด ข้ามฉาก เปิด Studio เพิ่มภาพ บันทึก รีโหลดและตรวจจำนวน 7 เป็น 8
- 844 × 390 ปิด WebGL ทดสอบ fallback 2D ย้อนฉาก เลื่อนเวลา สลับเสียงใน settings และส่งออก JSON เปลี่ยนประวัติ นำกลับเข้าแล้วรีโหลด
- ไฟล์เสียงพากย์แต่ละไฟล์ (Niwat Neural, 13 ธ.ค. 2026) ยาว 9.600 วินาที เงียบช่วงต้น 0.3 วินาที เสียงพูดจบไม่เกิน 9.22 วินาที ความดัง −16.4 ถึง −16.7 LUFS ตรวจคำอ่านด้วย Whisper large-v3 ดนตรี 60.024 วินาที นาฬิกาตัดการเล่นที่ 60 วินาที
- 13 ธ.ค. 2026 หลังเพิ่มเอฟเฟกต์ภาพยนตร์ รัน smoke.py ผ่านบน Windows 11 กับ Microsoft Edge แบบ headless (ANGLE Direct3D11, RTX 4060) และเก็บภาพหน้าจอ 1280 × 720 กับ 390 × 844 ตรวจทุกฉาก หน้าจบ และ Explore ไม่พบ console error
- ไม่ได้ทดสอบบนมือถือจริง, Safari, Firefox, Google OAuth หรือทุกชุดค่ากราฟิกและอุปกรณ์ ไม่ได้ฟังเสียงกระแทกด้วยหูจริง
- smoke.py เป็นสคริปต์ย่อสำหรับทดสอบซ้ำ รอบทดสอบจริงใช้สคริปต์ภายในที่เก็บภาพตรวจหน้าจอเพิ่ม เวลา END ด้านล่างเริ่มจับหลังตรวจพบหน้าบทนำ จึงมีความคลาดเคลื่อนจากการรอวาดเฟรม

## บันทึกรอบสุดท้าย

```text
4.001135426000019 01 / 06 THE BEGINNING 00:05 / 01:00
14.004019375999974 02 / 06 PUBLIC HEALTH PROFESSIONAL 00:15 / 01:00
24.00841005799998 03 / 06 THE RESEARCHER 00:25 / 01:00
34.004402956000035 04 / 06 THE EDUCATOR 00:35 / 01:00
44.00494688599997 05 / 06 THE INNOVATOR 00:45 / 01:00
54.00753660500004 06 / 06 THE FUTURE 00:55 / 01:00
END 59.78174001900004
About Me
Public Health
Research Laboratory
AI Academy
Innovation Center
Software Development
Digital Gallery
Future Vision
Contact
Gallery 8
03 / 06 THE RESEARCHER
2D, JSON import / export and persistence OK
Dev OK
```
