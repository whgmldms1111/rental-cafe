import type { DB } from "./db.ts";
import { DEPOSIT, FEE_RATE, quote, TERMS } from "./logic.ts";

// ponytail: ensureSamples re-runs on every boot (INSERT OR IGNORE), so samples stay idempotent without a migration table.

// Fictional demo data (기획서의 가상 예시). Photos: Unsplash, free license, stored in public/photos.

const P = (name: string, caption: string) => ({ src: `/photos/${name}.jpg`, caption });

const users = [
  { id: "jimin", name: "지민", role: "renter", brand: "지민의 라테랩", default_menu: "시그니처 라테", intro: "바리스타 5년 차, 첫 브랜드를 준비하고 있어요." },
  { id: "sua", name: "수아", role: "renter", brand: "오후의 크럼블", default_menu: "말차 라테 · 크럼블 쿠키", intro: "디저트 팝업 3회 운영" },
  { id: "dohyun", name: "도현", role: "renter", brand: "콜드브루 공방", default_menu: "더치 콜드브루", intro: "콜드브루 정기 배송 브랜드" },
  { id: "host-hapjeong", name: "김민호", role: "host", brand: "", default_menu: "", intro: "합정에서 6년째 카페를 운영하고 있어요." },
  { id: "host-teahouse", name: "이서연", role: "host", brand: "", default_menu: "", intro: "차와 디저트를 내는 작은 찻집" },
  { id: "host-yeonnam", name: "박준", role: "host", brand: "", default_menu: "", intro: "식물 가득한 온실 카페" },
  { id: "host-mangwon", name: "최유나", role: "host", brand: "", default_menu: "", intro: "망원시장 앞 코너 스탠드" },
  { id: "host-seongsu", name: "정우성", role: "host", brand: "", default_menu: "", intro: "성수동 창고를 고친 대형 카페" },
  { id: "host-euljiro", name: "한지수", role: "host", brand: "", default_menu: "", intro: "을지로 골목 2층 다방" },
  { id: "host-ikseon", name: "오세린", role: "host", brand: "", default_menu: "", intro: "한옥을 고친 다실" },
  { id: "host-haebangchon", name: "윤태오", role: "host", brand: "", default_menu: "", intro: "남산이 보이는 언덕 카페" },
  { id: "host-mullae", name: "강도윤", role: "host", brand: "", default_menu: "", intro: "철공소 골목의 아침 카페" },
  { id: "host-seochon", name: "임하늘", role: "host", brand: "", default_menu: "", intro: "창가 자리가 예쁜 서촌 카페" },
  { id: "host-songridan", name: "서지후", role: "host", brand: "", default_menu: "", intro: "오븐이 있는 베이크룸" },
  { id: "host-dripbar", name: "정다온", role: "host", brand: "", default_menu: "", intro: "핸드드립만 내는 작은 바" },
  { id: "host-fruit", name: "남궁별", role: "host", brand: "", default_menu: "", intro: "시장 앞 과일 주스 창구" },
  { id: "host-butter", name: "한보름", role: "host", brand: "", default_menu: "", intro: "쿠키·스콘 굽는 작업실" },
  { id: "host-yeonhui", name: "도은재", role: "host", brand: "", default_menu: "", intro: "오후에 여는 연희동 에스프레소 바" },
  { id: "host-gongdeok", name: "류한결", role: "host", brand: "", default_menu: "", intro: "공덕역 앞 대형 카페" },
  { id: "host-sunoven", name: "채다인", role: "host", brand: "", default_menu: "", intro: "햇살 드는 베이커리 카페" },
  { id: "host-new", name: "신규 사장님", role: "host", brand: "", default_menu: "", intro: "아직 등록한 매장이 없어요." },
];

const ESPRESSO = ["에스프레소 머신", "그라인더"];

const cafes = [
  {
    id: "hapjeong-alley", host_id: "host-hapjeong", name: "합정 골목카페", area: "합정", district: "마포구",
    tagline: "골목 안쪽, 2그룹 머신이 있는 14석 카페",
    description: "합정역 7번 출구에서 4분 거리의 골목 카페입니다. 매주 월요일 정기휴무일에 매장 전체와 바 장비를 빌려드립니다. 오전 9시부터 오후 6시까지 준비와 청소 시간을 포함합니다.",
    photos: [
      P("curved-counter", "홀과 바 전경"),
      P("counter-cups", "2그룹 에스프레소 머신 · 그라인더 2대 · 사용 가능"),
      P("machine-black", "에스프레소 머신 추출부 · 사용 가능"),
      P("empty-seats", "홀 좌석 14석"),
      P("paper-cups", "작업대 · 컵 보관 선반"),
    ],
    weekdays: [1], open: "09:00", close: "18:00", price: 150000,
    equipment_ok: [...ESPRESSO, "제빙기"], equipment_no: ["오븐", "로스터"],
    allowed_menu: "커피·논커피 음료, 완제품 디저트 판매 (매장 내 조리 불가)",
    rules: ["입실 전 장비·청결·재고 상태를 사진으로 남겨 주세요.", "원두와 우유는 대여자가 준비합니다.", "마감 후 머신 백플러싱과 바닥 청소를 해 주세요."],
    seats: 14,
  },
  {
    id: "hapjeong-teahouse", host_id: "host-teahouse", name: "합정 찻집 오후", area: "합정", district: "마포구",
    tagline: "핸드드립과 차를 위한 조용한 찻집",
    description: "에스프레소 머신 없이 드립과 차 메뉴에 맞춘 공간입니다. 화요일 정기휴무일에 대여합니다.",
    photos: [P("round-table", "창가 원형 테이블"), P("teapot", "다기 세트 · 사용 가능"), P("modern-seating", "홀 좌석 10석")],
    weekdays: [2], open: "10:00", close: "19:00", price: 60000,
    equipment_ok: ["핸드드립 세트", "블렌더", "제빙기"], equipment_no: [],
    allowed_menu: "드립 커피, 차, 에이드·스무디", rules: ["향이 강한 조리는 불가합니다.", "다기는 사용 후 세척해 제자리에 둡니다."], seats: 10,
  },
  {
    id: "yeonnam-greenhouse", host_id: "host-yeonnam", name: "연남 온실카페", area: "연남", district: "마포구",
    tagline: "식물 사이에서 여는 하루 매장",
    description: "경의선숲길 옆 온실 콘셉트 카페입니다. 월·화요일 휴무일에 대여합니다.",
    photos: [P("hanging-bulbs", "전구 조명이 달린 홀"), P("machine-beans", "에스프레소 머신 · 사용 가능"), P("warm-lighting", "저녁 조명")],
    weekdays: [1, 2], open: "08:00", close: "17:00", price: 200000,
    equipment_ok: [...ESPRESSO, "제빙기", "블렌더"], equipment_no: ["오븐"],
    allowed_menu: "음료 전 메뉴, 완제품 디저트", rules: ["식물에 물을 주지 않아도 됩니다.", "마감 시 창문을 모두 닫아 주세요."], seats: 20,
  },
  {
    id: "mangwon-corner", host_id: "host-mangwon", name: "망원 코너스탠드", area: "망원", district: "마포구",
    tagline: "시장 앞 테이크아웃 스탠드",
    description: "망원시장 입구 코너의 테이크아웃 매장입니다. 유동 인구가 많은 수요일에 대여합니다.",
    photos: [P("storefront-plants", "매장 외관"), P("cups-on-machine", "에스프레소 머신 · 사용 가능"), P("coldbrew-cans", "냉장 쇼케이스 · 사용 가능")],
    weekdays: [3], open: "10:00", close: "20:00", price: 70000,
    equipment_ok: [...ESPRESSO, "냉장 쇼케이스"], equipment_no: ["제빙기"],
    allowed_menu: "테이크아웃 음료, 병음료", rules: ["매장 앞 입간판은 대여자 브랜드로 교체할 수 있습니다."], seats: 4,
  },
  {
    id: "seongsu-warehouse", host_id: "host-seongsu", name: "성수 창고카페", area: "성수", district: "성동구",
    tagline: "오븐까지 갖춘 대형 창고형 매장",
    description: "성수동 창고를 고친 2층 카페입니다. 월요일에 대여하며 베이커리 장비도 사용할 수 있습니다.",
    photos: [P("modern-tables", "1층 홀"), P("latte-machine", "에스프레소 머신 · 사용 가능"), P("kitchen-island", "베이킹 작업대 · 사용 가능")],
    weekdays: [1], open: "09:00", close: "21:00", price: 250000,
    equipment_ok: [...ESPRESSO, "제빙기", "오븐", "블렌더", "냉장 쇼케이스"], equipment_no: ["로스터"],
    allowed_menu: "음료, 매장 내 베이킹 디저트", rules: ["오븐 사용 시 사전 교육(15분)을 받아야 합니다."], seats: 40,
  },
  {
    id: "euljiro-night", host_id: "host-euljiro", name: "을지로 야간다방", area: "을지로", district: "중구",
    tagline: "인쇄소 골목 2층, 일요일의 다방",
    description: "을지로 인쇄소 골목 2층에 있는 다방입니다. 일요일 휴무일에 대여합니다.",
    photos: [P("storefront-night", "저녁 외관"), P("wood-counter-brew", "원목 바 · 사용 가능"), P("espresso-pour", "에스프레소 머신 · 사용 가능")],
    weekdays: [0], open: "12:00", close: "22:00", price: 85000,
    equipment_ok: [...ESPRESSO, "제빙기"], equipment_no: ["로스터"],
    allowed_menu: "음료, 완제품 디저트", rules: ["22시 이후 소음에 주의해 주세요."], seats: 18,
  },
  {
    id: "ikseon-hanok", host_id: "host-ikseon", name: "익선 한옥다실", area: "익선", district: "종로구",
    tagline: "마당이 있는 한옥에서 드립 커피를",
    description: "익선동 한옥을 고친 다실입니다. 에스프레소 머신은 점검 중이라 이번 시즌에는 드립과 차 메뉴만 가능합니다.",
    photos: [P("wooden-door", "한옥 대문"), P("long-table", "대청 긴 테이블")],
    weekdays: [1], open: "10:00", close: "18:00", price: 100000,
    equipment_ok: ["핸드드립 세트", "제빙기", "냉장 쇼케이스"], equipment_no: ["에스프레소 머신 (점검 중)"],
    allowed_menu: "드립 커피, 전통차, 완제품 디저트", rules: ["실내에서는 신발을 벗습니다.", "마당 사용은 18시까지입니다."], seats: 16,
  },
  {
    id: "haebangchon-hill", host_id: "host-haebangchon", name: "해방촌 언덕카페", area: "해방촌", district: "용산구",
    tagline: "남산이 보이는 테라스",
    description: "신흥시장 위 언덕에 있는 작은 카페입니다. 화요일에 대여합니다.",
    photos: [P("bench-shelf", "매장 앞 벤치"), P("rustic-barista", "바 작업대 · 사용 가능")],
    weekdays: [2], open: "09:00", close: "18:00", price: 65000,
    equipment_ok: [...ESPRESSO], equipment_no: ["제빙기"],
    allowed_menu: "음료", rules: ["테라스 좌석은 20시까지 사용할 수 있습니다."], seats: 8,
  },
  {
    id: "mullae-ironworks", host_id: "host-mullae", name: "문래 철공소커피", area: "문래", district: "영등포구",
    tagline: "아침 손님이 많은 철공소 골목 카페",
    description: "철공소 골목의 아침 카페입니다. 월·목요일 휴무일에 대여합니다.",
    photos: [P("rustic-walls", "노출 벽돌 홀"), P("cups-on-machine", "에스프레소 머신 · 사용 가능"), P("paper-cups", "컵 보관 선반")],
    weekdays: [1, 4], open: "08:00", close: "16:00", price: 55000,
    equipment_ok: [...ESPRESSO, "제빙기", "블렌더"], equipment_no: [],
    allowed_menu: "음료, 완제품 디저트", rules: ["입실 전 장비·청결·재고 상태를 사진으로 남겨 주세요."], seats: 12,
  },
  {
    id: "seochon-window", host_id: "host-seochon", name: "서촌 창가", area: "서촌", district: "종로구",
    tagline: "통창 너머 인왕산",
    description: "서촌 골목의 통창 카페입니다. 월요일에 대여하며 소형 오븐을 쓸 수 있습니다.",
    photos: [P("sunny-window", "통창 좌석"), P("pastry-counter", "디저트 작업대 · 사용 가능")],
    weekdays: [1], open: "09:00", close: "18:00", price: 75000,
    equipment_ok: [...ESPRESSO, "오븐", "냉장 쇼케이스"], equipment_no: ["블렌더"],
    allowed_menu: "음료, 구움과자", rules: ["오븐은 180도 이하로 사용해 주세요."], seats: 12,
  },
  {
    id: "songridan-bake", host_id: "host-songridan", name: "송리단길 베이크룸", area: "송리단길", district: "송파구",
    tagline: "디저트 브랜드를 위한 베이크룸",
    description: "송리단길의 베이커리 카페입니다. 수요일에 대여합니다.",
    photos: [P("large-windows", "큰 창의 홀"), P("pastry-counter", "베이킹 작업대 · 사용 가능"), P("latte-machine", "에스프레소 머신 · 사용 가능")],
    weekdays: [3], open: "10:00", close: "19:00", price: 220000,
    equipment_ok: [...ESPRESSO, "오븐", "냉장 쇼케이스", "블렌더"], equipment_no: [],
    allowed_menu: "음료, 매장 내 베이킹 디저트", rules: ["오븐 사용 후 내부 청소를 해 주세요."], seats: 22,
  },
  // ---- 추가 6곳: 소형 8만 · 표준형 15만 · 대형 25만 (PPT 면적·장비 기준) ----
  {
    id: "hapjeong-dripbar", host_id: "host-dripbar", name: "합정 한 잔 드립바", area: "합정", district: "마포구",
    tagline: "핸드드립 한 잔에 집중하는 10평 바",
    description: "합정역 3번 출구 앞 골목의 작은 드립바입니다. 매주 월요일 휴무일에 드립 스테이션과 바를 빌려드립니다. 에스프레소 머신은 없습니다.",
    photos: [P("drip-bar", "핸드드립 스테이션 · 사용 가능"), P("wood-counter-brew", "바 카운터"), P("teapot", "차 도구 · 사용 가능")],
    weekdays: [1], open: "09:00", close: "17:00", price: 80000,
    equipment_ok: ["핸드드립 세트", "그라인더"], equipment_no: ["에스프레소 머신"],
    allowed_menu: "드립커피·차", rules: ["드립 도구는 사용 후 세척해 제자리에 둡니다."], seats: 8,
  },
  {
    id: "sindang-fruit", host_id: "host-fruit", name: "신당 과일창구", area: "신당", district: "중구",
    tagline: "포장 주스·스무디를 위한 창구형 매장",
    description: "중앙시장 입구의 창구형 매장입니다. 금요일에 블렌더와 쇼케이스를 그대로 쓰며 포장 음료를 팔 수 있습니다. 매장 취식 공간은 없습니다.",
    photos: [P("juice-stand", "과일 진열 창구"), P("paper-cups", "포장 컵 · 작업대")],
    weekdays: [5], open: "10:00", close: "17:00", price: 80000,
    equipment_ok: ["블렌더", "제빙기", "냉장 쇼케이스"], equipment_no: ["에스프레소 머신", "오븐"],
    allowed_menu: "포장용 주스·스무디", rules: ["과일 껍질은 마감 때 음식물 쓰레기로 분리해 주세요."], seats: 4,
  },
  {
    id: "mangwon-butter", host_id: "host-butter", name: "망원 버터작업실", area: "망원", district: "마포구",
    tagline: "현장에서 굽는 쿠키·스콘 작업실",
    description: "망원시장 뒷골목의 베이킹 작업실입니다. 목요일 하루 동안 오븐과 작업대를 쓰고, 구운 과자를 바로 진열해 팔 수 있습니다.",
    photos: [P("bake-workshop", "오븐과 작업대 · 사용 가능"), P("pastry-counter", "구움과자 진열대"), P("kitchen-island", "반죽 작업대")],
    weekdays: [4], open: "08:00", close: "18:00", price: 150000,
    equipment_ok: ["오븐", "냉장 쇼케이스"], equipment_no: ["에스프레소 머신"],
    allowed_menu: "현장에서 구운 쿠키·스콘", rules: ["오븐 사용 후 내부와 트레이를 닦아 주세요."], seats: 12,
  },
  {
    id: "yeonhui-bar", host_id: "host-yeonhui", name: "연희 오후의 바", area: "연희", district: "서대문구",
    tagline: "라테와 에스프레소를 내는 20평 바",
    description: "연희동 주택가 사이의 에스프레소 바입니다. 화요일 정기휴무일을 월 단위로만 빌려드리며, 2개월 이상 계약하면 장기 할인이 붙습니다.",
    photos: [P("espresso-bar", "에스프레소 머신 · 사용 가능"), P("warm-lighting", "저녁 조명의 홀"), P("modern-seating", "좌석 18석")],
    weekdays: [2], open: "10:00", close: "19:00", price: 150000,
    equipment_ok: [...ESPRESSO, "제빙기"], equipment_no: ["오븐"],
    allowed_menu: "라테·에스프레소 음료", rules: ["마감 후 머신 백플러싱을 해 주세요."], seats: 18,
  },
  {
    id: "gongdeok-weekend", host_id: "host-gongdeok", name: "공덕 주말커피", area: "공덕", district: "마포구",
    tagline: "토요일에 여는 32평 대형 카페",
    description: "공덕역 앞 오피스 상권의 대형 카페로, 평일에만 영업해 토요일이 비어 있습니다. 2그룹 머신과 오븐을 함께 씁니다.",
    photos: [P("big-hall", "넓은 홀 · 30석"), P("machine-beans", "2그룹 에스프레소 머신 · 사용 가능"), P("long-table", "단체석")],
    weekdays: [6], open: "09:00", close: "16:00", price: 250000,
    equipment_ok: ["2그룹 에스프레소 머신", "그라인더", "오븐", "제빙기"], equipment_no: [],
    allowed_menu: "라테·갓 구운 쿠키", rules: ["오븐과 머신은 마감 때 전원을 꺼 주세요."], seats: 30,
  },
  {
    id: "yeongdeungpo-sun", host_id: "host-sunoven", name: "영등포 햇살오븐", area: "영등포", district: "영등포구",
    tagline: "햇살 드는 36평 베이커리 카페",
    description: "영등포역 건너편의 베이커리 카페입니다. 일요일에 에스프레소 머신과 컨벡션 오븐을 모두 쓸 수 있습니다.",
    photos: [P("bakery-display", "빵 진열대"), P("sunny-window", "햇살 드는 창가 좌석"), P("latte-machine", "에스프레소 머신 · 사용 가능")],
    weekdays: [0], open: "08:00", close: "18:00", price: 250000,
    equipment_ok: ["에스프레소 머신", "그라인더", "컨벡션 오븐", "냉장 쇼케이스"], equipment_no: [],
    allowed_menu: "커피·스콘·구움과자", rules: ["컨벡션 오븐은 사전 교육(10분) 후 사용합니다."], seats: 36,
  },
];

// 요청서(12/7) 항목: 면적·하루 대여·장기 할인·취식/포장·준비 재료·공유 카드용 공개 위치
const EXTRA: Record<string, { area_m2: number; single_day: number; long_discount: number; dine_in: number; takeout: number; bring: string[]; public_location: string }> = {
  "hapjeong-alley": { area_m2: 40, single_day: 1, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유"], public_location: "합정역 7번 출구 도보 4분 골목" },
  "hapjeong-teahouse": { area_m2: 28, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["찻잎", "시럽"], public_location: "합정역 2번 출구 도보 6분" },
  "yeonnam-greenhouse": { area_m2: 55, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["원두", "우유"], public_location: "경의선숲길 연남 구간" },
  "mangwon-corner": { area_m2: 15, single_day: 1, long_discount: 1, dine_in: 0, takeout: 1, bring: ["원두", "우유", "컵 홀더"], public_location: "망원시장 입구 코너" },
  "seongsu-warehouse": { area_m2: 120, single_day: 0, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유", "베이킹 재료"], public_location: "성수역 3번 출구 도보 5분" },
  "euljiro-night": { area_m2: 45, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["원두", "우유"], public_location: "을지로3가역 인쇄소 골목 2층" },
  "ikseon-hanok": { area_m2: 50, single_day: 0, long_discount: 1, dine_in: 1, takeout: 0, bring: ["원두", "찻잎"], public_location: "종로3가역 익선동 한옥 골목" },
  "haebangchon-hill": { area_m2: 22, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["원두", "우유"], public_location: "신흥시장 위 언덕길" },
  "mullae-ironworks": { area_m2: 35, single_day: 1, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유"], public_location: "문래역 철공소 골목" },
  "seochon-window": { area_m2: 33, single_day: 1, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유", "구움과자 재료"], public_location: "경복궁역 서촌 골목" },
  "songridan-bake": { area_m2: 60, single_day: 0, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유", "베이킹 재료"], public_location: "석촌호수 송리단길" },
  "hapjeong-dripbar": { area_m2: 33, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["원두", "찻잎"], public_location: "합정역 3번 출구 도보 3분" },
  "sindang-fruit": { area_m2: 30, single_day: 1, long_discount: 0, dine_in: 0, takeout: 1, bring: ["과일", "컵·빨대"], public_location: "신당역 중앙시장 입구 앞" },
  "mangwon-butter": { area_m2: 63, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["버터·밀가루 등 베이킹 재료", "포장 박스"], public_location: "망원시장 뒷골목" },
  "yeonhui-bar": { area_m2: 66, single_day: 0, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유"], public_location: "연희동 주택가 사러가마트 뒤" },
  "gongdeok-weekend": { area_m2: 106, single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: ["원두", "우유", "쿠키 반죽"], public_location: "공덕역 5번 출구 도보 2분" },
  "yeongdeungpo-sun": { area_m2: 119, single_day: 1, long_discount: 1, dine_in: 1, takeout: 1, bring: ["원두", "우유", "베이킹 재료"], public_location: "영등포역 건너편 골목" },
};

// 입지 특성: 같은 좌석·장비여도 상권에 따라 대여료가 다를 수 있음을 대여자에게 보여준다(할증률은 미정).
const LOCATION: Record<string, string> = {
  "hapjeong-alley": "역세권 · 유동인구 많음",
  "hapjeong-teahouse": "주거 골목 · 조용한 편",
  "yeonnam-greenhouse": "경의선숲길 · 주말 유동인구 많음",
  "mangwon-corner": "시장 입구 · 유동인구 많음",
  "seongsu-warehouse": "성수 핫플 상권 · 유동인구 많음",
  "euljiro-night": "인쇄소 골목 · 저녁 직장인",
  "ikseon-hanok": "관광 상권 · 주말 혼잡",
  "haebangchon-hill": "언덕 주거지 · 단골 위주",
  "mullae-ironworks": "공장 골목 · 평일 오전 직장인",
  "seochon-window": "관광·주거 혼합 · 주말 산책객",
  "songridan-bake": "석촌호수 상권 · 주말 유동인구 많음",
  "hapjeong-dripbar": "역세권 골목 · 평일 직장인",
  "sindang-fruit": "전통시장 입구 · 유동인구 많음",
  "mangwon-butter": "주거 골목 · 주말 산책객",
  "yeonhui-bar": "주거·대학가 사이 · 단골 위주",
  "gongdeok-weekend": "오피스 상권 · 주말 가족 방문",
  "yeongdeungpo-sun": "역세권 · 쇼핑몰 유동인구 많음",
};

// 시연용 매장 위치: 공개 위치 설명에 맞춘 대략적인 좌표(실제 매장 아님). address가 비어 있으면 지도에 '시연용 매장 위치'로 표시.
const COORD: Record<string, [number, number]> = {
  "hapjeong-alley": [37.5503, 126.9126],
  "hapjeong-teahouse": [37.5486, 126.9152],
  "yeonnam-greenhouse": [37.5609, 126.9232],
  "mangwon-corner": [37.5561, 126.9063],
  "seongsu-warehouse": [37.5451, 127.0574],
  "euljiro-night": [37.5662, 126.9915],
  "ikseon-hanok": [37.5742, 126.9894],
  "haebangchon-hill": [37.5441, 126.9858],
  "mullae-ironworks": [37.5152, 126.8957],
  "seochon-window": [37.5791, 126.9703],
  "songridan-bake": [37.5086, 127.1064],
  "hapjeong-dripbar": [37.5491, 126.9131],
  "sindang-fruit": [37.5659, 127.0172],
  "mangwon-butter": [37.5569, 126.9050],
  "yeonhui-bar": [37.5681, 126.9301],
  "gongdeok-weekend": [37.5441, 126.9522],
  "yeongdeungpo-sun": [37.5161, 126.9071],
};

/** INSERT by column name, so adding a column never shifts positional values. */
export function insertRow(db: DB, table: string, row: Record<string, unknown>, orIgnore = false) {
  const k = Object.keys(row);
  return db.prepare(`INSERT ${orIgnore ? "OR IGNORE " : ""}INTO ${table} (${k.join(", ")}) VALUES (${k.map((x) => "@" + x).join(", ")})`).run(row);
}

/** Users and sample cafes. Safe to run on every boot: existing rows and bookings are left alone. */
export function ensureSamples(db: DB) {
  db.transaction(() => {
    const u = db.prepare("INSERT OR IGNORE INTO users VALUES (@id, @name, @role, @brand, @default_menu, @intro)");
    for (const x of users) u.run(x);
    // 20석 이상 → 200,000원 이상: raise only, never lower a price a host may have set.
    const raise = db.prepare("UPDATE cafes SET price = ? WHERE id = ? AND price < ?");
    const note = db.prepare("UPDATE cafes SET location_note = ? WHERE id = ? AND COALESCE(location_note, '') = ''");
    const coord = db.prepare("UPDATE cafes SET lat = ?, lng = ? WHERE id = ? AND lat IS NULL");
    for (const x of cafes) {
      const e = EXTRA[x.id];
      insertRow(db, "cafes", { ...x, ...e, verified: 1, photos: JSON.stringify(x.photos), weekdays: JSON.stringify(x.weekdays),
        equipment_ok: JSON.stringify(x.equipment_ok), equipment_no: JSON.stringify(x.equipment_no), rules: JSON.stringify(x.rules),
        bring: JSON.stringify(e.bring), location_note: LOCATION[x.id] }, true);
      raise.run(x.price, x.id, x.price);
      note.run(LOCATION[x.id], x.id);
      coord.run(...COORD[x.id], x.id);
    }
  })();
}

const blocked = [
  ["hapjeong-alley", "2026-12-28", "연말 휴가"],
  ["seongsu-warehouse", "2027-04-12", "사장님 일정"],
  ["yeonnam-greenhouse", "2027-01-05", "설비 점검"],
];

const NEW = { deposit: DEPOSIT, fee_rate: FEE_RATE }; // 현재 기준: 보증금 300,000원
const PAID_1207 = { deposit: 100_000, fee_rate: FEE_RATE }; // 보증금 변경 전에 결제한 예약 — 결제 당시 100,000원으로 정산
const LEGACY = { deposit: 0, fee_rate: 0 }; // 그 전에 만든 예약 — 보증금·수수료 소급 없음

type SeedBooking = {
  cafe: string; renter: string; dates: string[]; status: string; brand: string; menu: string; equipment: string[];
  mode: string; months: number; rate: { deposit: number; fee_rate: number }; paidAt?: string;
  price?: number; // 가격 조정 전에 결제한 예약은 그때 가격 그대로
};
const bookings: SeedBooking[] = [
  // 1. 지민의 지난 계약(새 요금): 이용 기록·판매 기록·채팅·보증금 반납 시연
  { cafe: "mullae-ironworks", renter: "jimin", dates: ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"], status: "confirmed",
    brand: "지민의 라테랩", menu: "흑임자 라테", equipment: [...ESPRESSO, "제빙기"], mode: "period", months: 1, rate: PAID_1207, paidAt: "2026-10-20 14:00:00" },
  // 2. 합정 1월은 수아가 이미 사용 중 (이전 요금 기준 → 보증금 없음)
  { cafe: "hapjeong-alley", renter: "sua", dates: ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"], status: "confirmed",
    brand: "오후의 크럼블", menu: "말차 라테 · 크럼블 쿠키", equipment: [...ESPRESSO], mode: "period", months: 1, rate: LEGACY, paidAt: "2026-11-25 10:00:00" },
  // 3. 사장님 신청 목록에 보일 다른 신청
  { cafe: "hapjeong-alley", renter: "dohyun", dates: ["2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22"], status: "pending",
    brand: "콜드브루 공방", menu: "더치 콜드브루", equipment: ["제빙기"], mode: "period", months: 1, rate: NEW },
  // 4. 성수 4월 (사장님 일정 4/12 제외)
  { cafe: "seongsu-warehouse", renter: "dohyun", dates: ["2027-04-05", "2027-04-19", "2027-04-26"], status: "confirmed",
    brand: "콜드브루 공방", menu: "더치 콜드브루", equipment: ["제빙기", "냉장 쇼케이스"], mode: "period", months: 1, rate: PAID_1207, paidAt: "2026-12-01 09:00:00", price: 120000 },
  // 5. 새 보증금(300,000원)으로 하루 이용을 마친 예약: 대여자가 '제자리 복귀'를 체크하지 않음 → 반납 확인 시 50:50 시연
  { cafe: "mangwon-butter", renter: "sua", dates: ["2026-12-03"], status: "confirmed",
    brand: "오후의 크럼블", menu: "크럼블 쿠키 · 스콘", equipment: ["오븐"], mode: "dates", months: 0, rate: NEW, paidAt: "2026-12-02 10:00:00" },
];

export function seed(db: DB) {
  ensureSamples(db);

  const bl = db.prepare("INSERT INTO blocked_dates VALUES (?, ?, ?)");
  for (const x of blocked) bl.run(...x);

  const b = db.prepare(`INSERT INTO bookings (cafe_id, renter_id, dates, brand, menu, equipment, note, price, open, close, terms, count,
      mode, months, discount_rate, deposit, fee_rate, status, request_key)
    VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`);
  const lock = db.prepare("INSERT INTO confirmed_dates VALUES (?, ?, ?)");
  const pay = db.prepare("INSERT INTO payments (booking_id, status, amount, created_at) VALUES (?, 'success', ?, ?)");
  const room = db.prepare("INSERT INTO chat_rooms (booking_id, created_at) VALUES (?, ?)");
  const dep = db.prepare("INSERT INTO deposits (booking_id, amount, status) VALUES (?, ?, 'held')");
  bookings.forEach((x, i) => {
    const cafe = cafes.find((k) => k.id === x.cafe)!;
    const price = x.price ?? cafe.price;
    const id = Number(b.run(x.cafe, x.renter, JSON.stringify(x.dates), x.brand, x.menu, JSON.stringify(x.equipment), price,
      cafe.open, cafe.close, JSON.stringify([...cafe.rules, ...TERMS]), x.dates.length, x.mode, x.months,
      x.rate.deposit, x.rate.fee_rate, x.status, `seed-${i}`).lastInsertRowid);
    if (x.status === "confirmed") {
      for (const d of x.dates) lock.run(x.cafe, d, id);
      const q = quote({ price, count: x.dates.length, discountRate: 0, deposit: x.rate.deposit, feeRate: x.rate.fee_rate });
      pay.run(id, q.pay, x.paidAt);
      room.run(id, x.paidAt);
      if (x.rate.deposit) dep.run(id, x.rate.deposit);
    }
  });

  // 지민의 문래 계약(booking 1) 회차별 인수인계 기록
  const op = db.prepare("INSERT INTO operation_logs VALUES (1, ?, ?, ?, ?, ?, ?)");
  const ok = "에스프레소 머신·그라인더 정상 · 제빙기 얼음 70% · 우유 냉장고 청결";
  op.run("2026-11-02", ok, "머신 백플러싱 · 바닥 청소 · 쓰레기 배출 완료", "/photos/rustic-walls.jpg", "첫 영업", 0);
  op.run("2026-11-09", ok, "마감 청소 완료", "/photos/cups-on-machine.jpg", "", 0);
  op.run("2026-11-16", "스팀 노즐 압력 약함 — 입실 사진으로 기록", "마감 청소 완료", "/photos/paper-cups.jpg",
    "스팀 노즐 압력 저하 신고 → 사장님 확인 결과 기존 노후, 대여자 비용 없음", 1);
  op.run("2026-11-23", ok, "마감 청소 완료", "/photos/rustic-walls.jpg", "", 0);
  op.run("2026-11-30", ok, "마감 청소 · 재고 반출 완료", "/photos/cups-on-machine.jpg", "마지막 회차", 0);

  // 대여자 마감 확인 (지난 회차는 모두 완료)
  const co = db.prepare("INSERT INTO checkouts VALUES (1, ?, 1, 1)");
  for (const d of ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]) co.run(d);
  db.prepare("INSERT INTO checkouts VALUES (5, '2026-12-03', 1, 0)").run();

  // 판매 기록 예시 (23일·30일은 시연 중 직접 입력)
  const sl = db.prepare("INSERT INTO sales_logs VALUES (1, ?, ?, ?, ?, ?)");
  sl.run("2026-11-02", "흑임자 라테", 30, 24, "다음 주에는 덜 단 버전도 준비");
  sl.run("2026-11-09", "흑임자 라테 · 덜 단 버전", 34, 31, "덜 단 버전 반응이 더 좋음");
  sl.run("2026-11-16", "흑임자 라테", 30, 26, "스팀 노즐 문제로 오전 오픈 20분 지연");

  // 채팅 예시: 마지막 사장님 메시지는 지민이 아직 안 읽음 → "새 메시지 1"
  const m = db.prepare("INSERT INTO messages (booking_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)");
  m.run(1, "host-mullae", "결제 확인했어요. 열쇠는 우편함 안 파란 봉투에 넣어둘게요.", "2026-10-20 15:10:00");
  m.run(1, "jimin", "감사합니다! 마감하고 청소 사진 올려둘게요.", "2026-10-20 15:22:00");
  m.run(1, "host-mullae", "11월 30일이 마지막 회차였죠? 매장 확인하고 보증금 반납 처리할게요.", "2026-12-01 09:05:00");
  m.run(2, "host-hapjeong", "1월 첫 영업 때 머신 사용법 알려드릴게요.", "2026-11-25 11:00:00");
  db.prepare("INSERT INTO chat_reads VALUES (1, 'jimin', 2), (1, 'host-mullae', 3), (2, 'host-hapjeong', 4)").run();
}
