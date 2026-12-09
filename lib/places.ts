// 시연용 약도: 서울 도심 범위와 역·동네 목록. 외부 지도·키 없이 좌표만으로 그린다(실제 위치와 조금 다를 수 있음).

export type Place = { name: string; gu: string; lat: number; lng: number; major?: boolean };

export const PLACES: Place[] = [
  { name: "합정역", gu: "마포구", lat: 37.5495, lng: 126.9139, major: true },
  { name: "망원역", gu: "마포구", lat: 37.5560, lng: 126.9101 },
  { name: "망원시장", gu: "마포구", lat: 37.5561, lng: 126.9063 },
  { name: "홍대입구역", gu: "마포구", lat: 37.5572, lng: 126.9245, major: true },
  { name: "연남동", gu: "마포구", lat: 37.5620, lng: 126.9230 },
  { name: "상수역", gu: "마포구", lat: 37.5478, lng: 126.9229 },
  { name: "연희동", gu: "서대문구", lat: 37.5680, lng: 126.9300 },
  { name: "신촌역", gu: "서대문구", lat: 37.5552, lng: 126.9369 },
  { name: "공덕역", gu: "마포구", lat: 37.5443, lng: 126.9516, major: true },
  { name: "여의도역", gu: "영등포구", lat: 37.5216, lng: 126.9243, major: true },
  { name: "영등포역", gu: "영등포구", lat: 37.5156, lng: 126.9073, major: true },
  { name: "문래역", gu: "영등포구", lat: 37.5180, lng: 126.8950 },
  { name: "서울역", gu: "중구", lat: 37.5547, lng: 126.9707, major: true },
  { name: "경복궁역", gu: "종로구", lat: 37.5759, lng: 126.9735 },
  { name: "서촌", gu: "종로구", lat: 37.5790, lng: 126.9700 },
  { name: "종로3가역", gu: "종로구", lat: 37.5714, lng: 126.9918, major: true },
  { name: "익선동", gu: "종로구", lat: 37.5742, lng: 126.9894 },
  { name: "을지로3가역", gu: "중구", lat: 37.5663, lng: 126.9917 },
  { name: "동대문역", gu: "종로구", lat: 37.5714, lng: 127.0095 },
  { name: "신당역", gu: "중구", lat: 37.5657, lng: 127.0176 },
  { name: "이태원역", gu: "용산구", lat: 37.5345, lng: 126.9946, major: true },
  { name: "해방촌", gu: "용산구", lat: 37.5441, lng: 126.9858 },
  { name: "한남동", gu: "용산구", lat: 37.5345, lng: 127.0010 },
  { name: "성수역", gu: "성동구", lat: 37.5446, lng: 127.0559, major: true },
  { name: "성수동", gu: "성동구", lat: 37.5445, lng: 127.0520 },
  { name: "서울숲", gu: "성동구", lat: 37.5444, lng: 127.0374 },
  { name: "건대입구역", gu: "광진구", lat: 37.5404, lng: 127.0702 },
  { name: "압구정역", gu: "강남구", lat: 37.5270, lng: 127.0284 },
  { name: "신사역", gu: "강남구", lat: 37.5164, lng: 127.0203 },
  { name: "강남역", gu: "강남구", lat: 37.4979, lng: 127.0276, major: true },
  { name: "잠실역", gu: "송파구", lat: 37.5133, lng: 127.1001, major: true },
  { name: "석촌호수", gu: "송파구", lat: 37.5087, lng: 127.1045 },
];

/** '합정', '합정역', '성수 동' 모두 찾는다. 정확히 같은 이름 → 앞부분 일치 → 포함 순. */
export function findPlace(q: string): Place | undefined {
  const n = (s: string) => s.replace(/\s/g, "");
  const k = n(q);
  if (!k) return undefined;
  return PLACES.find((p) => n(p.name) === k) ?? PLACES.find((p) => n(p.name).startsWith(k)) ?? PLACES.find((p) => n(p.name).includes(k) || k.includes(n(p.name)));
}

// 약도 범위(서울 도심)와 투영: 100px = 1km (zoom 1).
export const AREA = { west: 126.86, east: 127.13, north: 37.6, south: 37.48 };
const PX_LNG = 8820; // px per degree of longitude at 37.5°N
const PX_LAT = 11100;
export const WORLD = { w: (AREA.east - AREA.west) * PX_LNG, h: (AREA.north - AREA.south) * PX_LAT };
export const ZOOMS = [0.3, 0.45, 0.65, 1, 1.5, 2.2, 3.2];
export const project = (lat: number, lng: number) => ({ x: (lng - AREA.west) * PX_LNG, y: (AREA.north - lat) * PX_LAT });
export const unproject = (x: number, y: number) => ({ lat: AREA.north - y / PX_LAT, lng: AREA.west + x / PX_LNG });

export type View = { lat: number; lng: number; lv: number };
export const DEFAULT_VIEW: View = { lat: 37.543, lng: 126.98, lv: 0 };

/** 화면에 보이는 범위 → "swLat,swLng,neLat,neLng" (지도 검색 범위 b). */
export function boundsOf(v: View, size: { w: number; h: number }) {
  const s = ZOOMS[v.lv], c = project(v.lat, v.lng);
  const sw = unproject(c.x - size.w / 2 / s, c.y + size.h / 2 / s);
  const ne = unproject(c.x + size.w / 2 / s, c.y - size.h / 2 / s);
  return [sw.lat, sw.lng, ne.lat, ne.lng].map((n) => n.toFixed(5)).join(",");
}
