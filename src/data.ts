import script from "./script.json";
export const titles = [
  "The Beginning",
  "Public Health Professional",
  "The Researcher",
  "The Educator",
  "The Innovator",
  "The Future",
];
export const rooms = [
  "About Me",
  "Public Health",
  "Research Laboratory",
  "AI Academy",
  "Innovation Center",
  "Software Development",
  "Digital Gallery",
  "Future Vision",
  "Contact",
];
export const bio =
  "นายจรัญญู ทองเอนก (ต้น)\n\nสาธารณศาสตรมหาบัณฑิต ด้านการบริหารสาธารณสุข มีประสบการณ์ทำงานสาธารณสุขมากกว่า 10 ปี ผมทำงานร่วมกับทีมสุขภาพในฐานะนักวิจัย อาจารย์พิเศษ วิทยากรด้าน AI และนักพัฒนาระบบสารสนเทศสุขภาพ";
export const research = [
  "Medical and Nursing Research",
  "Research and Development",
  "Epidemiology",
  "Advanced Statistics",
  "Structural Equation Modeling",
  "Survival Analysis",
  "Machine Learning",
  "AI-assisted Research",
];
export const groups = [
  "ภาพบุคคล",
  "สาธารณสุข",
  "งานวิจัย",
  "การสอน",
  "นวัตกรรม",
  "ซอฟต์แวร์",
  "ภาพอื่น ๆ",
  "วิสัยทัศน์",
  "ติดต่อ",
];
export const defaults = {
  name: "จรัญญู ทองเอนก",
  bio,
  contact: "",
  email: "",
  script,
  projects: [
    [
      "Selaphum Online",
      "ใช้งานจริง",
      "เชื่อมการรายงานโรค การสอบสวน และการติดตามเหตุการณ์ระหว่างโรงพยาบาลกับทีมระดับตำบล",
    ],
    [
      "AI Epidemiology Surveillance",
      "ทดลองใช้ในงานวิจัย",
      "ใช้ข้อมูลรายงานผู้ป่วยเพื่อช่วยทีมระบาดวิทยาตรวจหากลุ่มก้อนและติดตามความครบถ้วนของการสอบสวนโรค",
    ],
    [
      "NCD Intelligence Dashboard",
      "กำลังพัฒนา",
      "เชื่อมผลคัดกรองเบาหวานและความดันโลหิตสูงกับการติดตามเยี่ยมบ้านและการส่งต่อ",
    ],
    [
      "D-RTI Online",
      "ใช้งานจริง",
      "วิเคราะห์การบาดเจ็บจากอุบัติเหตุทางถนน แสดงจุดเสี่ยงและสรุปข้อมูลในช่วงเฝ้าระวังเทศกาล",
    ],
    [
      "Smart Home Visit",
      "ต้นแบบ",
      "แผนที่ติดตามการเยี่ยมบ้าน เชื่อมตำแหน่งกับสถานะการเยี่ยมและการวางแผนของทีม",
    ],
    [
      "Emergency Healthcare Dashboard",
      "ต้นแบบ",
      "ER Smart Flow แสดงภาพรวมความแออัด เวลารอ และการไหลของผู้ป่วยในห้องฉุกเฉิน",
    ],
    [
      "AI Strategic Management System",
      "เตรียมขยายผล",
      "ต่อยอดระบบแผนงานของโรงพยาบาลร่วมกับทีมยุทธศาสตร์ เพื่อร่างโครงการ ติดตามตัวชี้วัด และสรุปผลสำหรับผู้บริหาร",
    ],
    [
      "Tony Agentic Work Studio",
      "กำลังพัฒนา",
      "พื้นที่ทำงานบนเดสก์ท็อปสำหรับจัดการโครงการ สร้างเอกสาร และวิเคราะห์ข้อมูลด้วยผู้ช่วย AI หลายตัว",
    ],
    [
      "TonyverseX",
      "ทดลองใช้ส่วนตัว",
      "เครื่องมือสำหรับรีโมตคอมพิวเตอร์และประชุมผ่านวิดีโอ เพื่อช่วยแก้ปัญหาระหว่างการสอนและสนับสนุนทีม",
    ],
    [
      "Agentic AI & Local AI Solutions",
      "กำลังพัฒนา",
      "ออกแบบกระบวนการให้ AI ช่วยทำงานหลายขั้นตอนและประมวลผลในเครื่อง โดยให้คนตรวจสอบผลก่อนนำไปใช้",
    ],
  ],
};
export type Config = typeof defaults;
export type Photo = { id: string; url: string; zone: number; label: string };
export const base: Photo[] = [
  "ton",
  "profile",
  "hall",
  "teach",
  "class",
  "map",
  "er",
].map((id, i) => ({
  id,
  url: "./" + id + ".webp",
  zone: [0, 0, 1, 3, 3, 4, 4][i],
  label: [
    "จรัญญู ทองเอนก",
    "ภาพบุคคล",
    "ประชุมวิชาการที่ศรีราชา",
    "วิทยากรด้าน AI",
    "อบรมเชิงปฏิบัติการ",
    "Smart Home Visit",
    "ER Smart Flow",
  ][i],
}));
export function items(z: number, c: Config): string[][] {
  switch (z) {
    case 0:
      return [[c.name, "", c.bio]];
    case 1:
      return [0, 1, 2, 3].map((i) => c.projects[i]);
    case 2:
      return [
        [
          "การรอดชีพหลังอุบัติเหตุ",
          "หัวข้อวิจัย",
          "ศึกษาปัจจัยทำนายการเสียชีวิตในผู้บาดเจ็บรุนแรงจากอุบัติเหตุทางถนน ด้วยการวิเคราะห์การรอดชีพ",
        ],
        [
          "การยอมรับ AI ในงานสาธารณสุข",
          "หัวข้อวิจัย",
          "ใช้โมเดลสมการโครงสร้างเพื่อศึกษาความสัมพันธ์ระหว่างความตั้งใจใช้ AI การยอมรับเทคโนโลยี และประสิทธิผลการทำงาน",
        ],
        [
          "ระบบเฝ้าระวังโรคออนไลน์",
          "วิจัยและพัฒนา",
          "พัฒนาระบบรายงานและสอบสวนโรคระดับอำเภอ ประเมินจากระยะเวลารายงาน ความครบถ้วน และความพึงพอใจ",
        ],
        ["Methods", "", research.join("\n")],
      ];
    case 3:
      return [
        [
          "Generative AI for Work",
          "ศรีราชา",
          "ฝึกใช้ AI จัดทำเอกสารราชการ วิเคราะห์ข้อมูล และพัฒนาเครื่องมือสำหรับงานประจำของทีมสาธารณสุข",
        ],
        [
          "AI for Nursing",
          "วิทยาลัยพยาบาลบรมราชชนนี สุราษฎร์ธานี",
          "อาจารย์พิเศษ ถ่ายทอดการใช้ AI ช่วยวางแผนการพยาบาล สร้างแดชบอร์ด และสนับสนุนงานวิจัย",
        ],
        [
          "AI for Research",
          "อบรมออนไลน์",
          "ตั้งคำถามวิจัย ทบทวนหลักฐาน เลือกสถิติ และตรวจสอบผลลัพธ์จาก AI สำหรับแพทย์ พยาบาล และนักวิชาการสาธารณสุข",
        ],
      ];
    case 4:
      return c.projects;
    case 5:
      return c.projects.slice(7);
    case 7:
      return [
        [
          "Local AI",
          "วิสัยทัศน์",
          "พัฒนาระบบประมวลผลในหน่วยงาน เพื่อให้ทีมสุขภาพใช้ประโยชน์จากข้อมูลโดยควบคุมการเข้าถึงได้",
        ],
        [
          "Connected Care",
          "วิสัยทัศน์",
          "เชื่อมการคัดกรองในชุมชน การส่งต่อ การรักษา และการติดตามที่บ้าน ให้ทีมดูแลผู้ป่วยร่วมกันได้ต่อเนื่อง",
        ],
      ];
    case 8: {
      const how = [c.contact, c.email].filter(Boolean).join("\n");
      return how ? [["ติดต่อประสานงาน", "", how]] : [];
    }
    default:
      return [];
  }
}
