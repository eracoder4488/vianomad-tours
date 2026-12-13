/**
 * Tour catalogue. Places and photos are real (licensed, located; see PHOTOS).
 * TOURS, PRICES, DATES AND PLACES-LEFT ARE EXAMPLES ONLY. They are labelled as
 * examples in the UI and must be replaced with the owner's real data before launch.
 */
import { asset } from "./asset";

export type Love = "mountains" | "nature" | "culture";

export interface Stop {
  place: string;
  nights: number;
  img: string;
}

export interface Tour {
  slug: string;
  title: string;
  loves: Love[];
  days: number;
  months: number[]; // 1..12 when it runs
  level: "Easy" | "Moderate" | "Active";
  maxAltitude: number;
  types: ("Group" | "Private")[];
  img: string;
  route: Stop[];
  permit: boolean;
  /** EXAMPLE price per person, USD: [season][hotel][groupSize 1..6+] */
  prices: { high: { standard: number[]; comfort: number[] }; shoulder: { standard: number[]; comfort: number[] } };
  departures: { start: string; left: number }[];
  dayPlan: { title: string; sleep: string }[];
}

const P = (base: number) => {
  const sizes = [1, 2, 3, 4, 5, 6].map((n) => Math.round((base * (1 + 1.2 / n)) / 10) * 10);
  return {
    high: { standard: sizes, comfort: sizes.map((v) => v + 180) },
    shoulder: { standard: sizes.map((v) => Math.round(v * 0.88 / 10) * 10), comfort: sizes.map((v) => Math.round((v + 180) * 0.88 / 10) * 10) },
  };
};

export interface Photo {
  src: string;
  place: string;
  credit: string;
  source: string;
}

const C = (t: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(t.replaceAll(" ", "_"))}`;

/** Licensed, located photos used on tour cards and pages. */
export const PHOTOS = {
  kelsuu: { src: asset("/media/mountain/landscape-1280.webp"), place: "Kel-Suu lake, Naryn Region", credit: "Калачев Сергей · CC BY 3.0", source: C("Кель-Суу - panoramio.jpg") },
  alaarcha: { src: asset("/media/tours/ala-archa-960.webp"), place: "Ala-Archa, Chüy Region", credit: "Davide Mauro · CC BY-SA 4.0", source: C("Ala Archa panorama 02.jpg") },
  jailoo: { src: asset("/media/jailoo/landscape-1280.webp"), place: "Yurt camp near Song-Kul", credit: "Kondephy · CC BY-SA 4.0", source: C("Yurt Camp in Song kol region.jpg") },
  valley: { src: asset("/media/valley/landscape-1280.webp"), place: "Altyn Arashan valley", credit: "Aidar Em · CC BY-SA 4.0", source: C("Altyn Arashan.jpg") },
  tunduk: { src: asset("/media/tours/tunduk-960.webp"), place: "Issyk-Kul Region", credit: "Ada Awa · CC BY-SA 2.0", source: C("Түндүк.jpg") },
  shyrdak: { src: asset("/media/tours/shyrdak-960.webp"), place: "Issyk-Kul Region", credit: "Ada Awa · CC BY-SA 2.0", source: C("Kyrgyz shyrdak.jpg") },
  burana: { src: asset("/media/tours/burana-960.webp"), place: "Burana Tower, Chüy Region", credit: "Bernard Gagnon · CC0", source: C("Burana Tower, Kyrgyzstan 01.jpg") },
  tashrabat: { src: asset("/media/tours/tashrabat-960.webp"), place: "Tash Rabat, Naryn Region", credit: "Martin Jung · CC BY-SA 3.0", source: C("Tash Rabat September 2012.jpg") },
  issykkul: { src: asset("/media/tours/issyk-kul-960.webp"), place: "Southern shore of Issyk-Kul", credit: "Ninara · CC BY 2.0", source: C("Issyk-Kul, Kyrgyzstan (29685360547).jpg") },
} satisfies Record<string, Photo>;

const IMG = Object.fromEntries(Object.entries(PHOTOS).map(([k, v]) => [k, v.src])) as Record<keyof typeof PHOTOS, string>;


export const TOURS: Tour[] = [
  {
    slug: "high-lakes",
    title: "Lakes of the Tian Shan",
    loves: ["mountains", "nature"],
    days: 8,
    months: [6, 7, 8, 9],
    level: "Moderate",
    maxAltitude: 3514,
    types: ["Group", "Private"],
    img: IMG.kelsuu,
    permit: true,
    route: [
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
      { place: "Kel-Suu", nights: 2, img: IMG.kelsuu },
      { place: "Tash Rabat", nights: 1, img: IMG.tashrabat },
      { place: "Song-Kul", nights: 2, img: IMG.jailoo },
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
    ],
    prices: P(980),
    departures: [
      { start: "2027-06-14", left: 6 },
      { start: "2027-07-12", left: 3 },
      { start: "2027-08-09", left: 8 },
    ],
    dayPlan: [
      { title: "Arrive in Bishkek", sleep: "Hotel" },
      { title: "Drive to Naryn region", sleep: "Guesthouse" },
      { title: "Kel-Suu lake", sleep: "Yurt camp" },
      { title: "Kel-Suu → Tash Rabat", sleep: "Yurt camp" },
      { title: "Over the pass to Song-Kul", sleep: "Yurt camp" },
      { title: "Riding on the jailoo", sleep: "Yurt camp" },
      { title: "Back to Bishkek", sleep: "Hotel" },
      { title: "Departure", sleep: "—" },
    ],
  },
  {
    slug: "nomad-summer",
    title: "A nomad summer",
    loves: ["culture", "nature"],
    days: 5,
    months: [6, 7, 8, 9],
    level: "Easy",
    maxAltitude: 3016,
    types: ["Group", "Private"],
    img: IMG.jailoo,
    permit: false,
    route: [
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
      { place: "Kochkor", nights: 1, img: IMG.shyrdak },
      { place: "Song-Kul", nights: 2, img: IMG.jailoo },
    ],
    prices: P(560),
    departures: [
      { start: "2027-06-21", left: 4 },
      { start: "2027-07-05", left: 2 },
      { start: "2027-07-26", left: 10 },
    ],
    dayPlan: [
      { title: "Arrive in Bishkek", sleep: "Hotel" },
      { title: "Felt workshop in Kochkor", sleep: "Guesthouse" },
      { title: "Up to Song-Kul", sleep: "Yurt camp" },
      { title: "A day with a herding family", sleep: "Yurt camp" },
      { title: "Back to Bishkek", sleep: "—" },
    ],
  },
  {
    slug: "silk-road-issyk-kul",
    title: "Silk Road & Issyk-Kul",
    loves: ["culture", "mountains", "nature"],
    days: 7,
    months: [5, 6, 7, 8, 9, 10],
    level: "Easy",
    maxAltitude: 2600,
    types: ["Private"],
    img: IMG.burana,
    permit: false,
    route: [
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
      { place: "Burana", nights: 0, img: IMG.burana },
      { place: "Issyk-Kul", nights: 2, img: IMG.issykkul },
      { place: "Altyn Arashan", nights: 2, img: IMG.valley },
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
    ],
    prices: P(720),
    departures: [],
    dayPlan: [
      { title: "Arrive in Bishkek", sleep: "Hotel" },
      { title: "Burana tower → Issyk-Kul", sleep: "Guesthouse" },
      { title: "South shore of Issyk-Kul", sleep: "Guesthouse" },
      { title: "Hike to Altyn Arashan", sleep: "Mountain guesthouse" },
      { title: "Hot springs & valley", sleep: "Mountain guesthouse" },
      { title: "Back to Bishkek", sleep: "Hotel" },
      { title: "Departure", sleep: "—" },
    ],
  },
  {
    slug: "eagles-and-horses",
    title: "Eagles & horses",
    loves: ["culture", "nature"],
    days: 6,
    months: [6, 7, 8, 9],
    level: "Moderate",
    maxAltitude: 3016,
    types: ["Group", "Private"],
    img: IMG.issykkul,
    permit: false,
    route: [
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
      { place: "Issyk-Kul", nights: 1, img: IMG.issykkul },
      { place: "Song-Kul", nights: 2, img: IMG.jailoo },
      { place: "Bishkek", nights: 1, img: IMG.alaarcha },
    ],
    prices: P(690),
    departures: [{ start: "2027-08-16", left: 5 }],
    dayPlan: [
      { title: "Arrive in Bishkek", sleep: "Hotel" },
      { title: "Meet an eagle hunter", sleep: "Guesthouse" },
      { title: "Ride to Song-Kul", sleep: "Yurt camp" },
      { title: "Horse games on the jailoo", sleep: "Yurt camp" },
      { title: "Back to Bishkek", sleep: "Hotel" },
      { title: "Departure", sleep: "—" },
    ],
  },
];

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const fromPrice = (t: Tour) => Math.min(...t.prices.shoulder.standard, ...t.prices.high.standard);

export const seasonOf = (t: Tour) => `${MONTHS[t.months[0] - 1]}–${MONTHS[t.months[t.months.length - 1] - 1]}`;

/** Route as a line of unique places, keeping the final return stop. */
export const routeLine = (t: Tour) =>
  t.route
    .map((s) => s.place)
    .filter((p, i, a) => a.indexOf(p) === i || i === a.length - 1)
    .join(" → ");

/** Per-person price for a private trip; groups above 6 pay the 6-person rate. */
export function pricePerPerson(t: Tour, season: "high" | "shoulder", stay: "standard" | "comfort", people: number) {
  const row = t.prices[season][stay];
  return row[Math.min(Math.max(1, Math.round(people)), row.length) - 1];
}

export const toursFor = (love: Love, n = 3) => TOURS.filter((t) => t.loves.includes(love)).slice(0, n);
