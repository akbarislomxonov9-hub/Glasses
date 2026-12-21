export interface Product {
  id: number;
  name: string;
  price: number;
  sheet: 0 | 1 | 2 | 3;
  x: number;
  y: number;
  w: number;
  h: number;
  round: boolean;
  aviator: boolean;
  metal: boolean;
  acetate: boolean;
  under150: boolean;
}

export const SHEET_WIDTH = 3840;
export const SHEET_HEIGHT = 2160;

export const SHEET_URLS: readonly string[] = [
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261201_071427_37674baf-49d2-4843-ba36-ec950b721853.png&w=3840&q=85',
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261201_072038_69d2fb68-588a-4346-b90b-8aef7a23605c.png&w=3840&q=85',
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261201_072039_4871323d-ce73-4288-91b6-947d2b798f8f.png&w=3840&q=85',
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261201_072041_a66a9de9-b1cb-4245-ad4f-5486caba45f4.png&w=3840&q=85',
];

type RawRow = [
  id: number,
  name: string,
  price: number,
  sheet: 0 | 1 | 2 | 3,
  x: number,
  y: number,
  w: number,
  h: number,
  tags: string,
];

const RAW_PRODUCTS: RawRow[] = [
  [0, 'Vela Round 48 Havana Green', 78, 0, 63, 69, 843, 341, 'RC'],
  [1, 'Orla Round 55 Dark Havana', 258, 0, 1021, 71, 843, 340, 'RC'],
  [2, 'Nimo Round 53 Honey Green', 248, 0, 1986, 72, 836, 336, 'RC'],
  [3, 'Seren Round 51 Black Smoke', 238, 0, 2942, 67, 831, 344, 'RC'],
  [4, 'Arlo Round 49 Crystal Green', 228, 0, 63, 501, 839, 350, 'RC'],
  [5, 'Juno Round 56 Smoke Crystal', 218, 0, 1023, 502, 837, 345, 'RC'],
  [6, 'Kite Round 54 Steel Blue', 208, 0, 1983, 506, 836, 348, 'RC'],
  [7, 'Lumen Round 52 Champagne Fade', 198, 0, 2942, 504, 833, 352, 'RC'],
  [8, 'Rhea Round 50 Cream Brown', 188, 0, 64, 925, 842, 352, 'RC'],
  [9, 'Tova Round 48 Tortoise Green', 178, 0, 1028, 933, 835, 335, 'RC'],
  [10, 'Ines Round 55 Espresso Oval', 168, 0, 1984, 953, 841, 298, 'RC'],
  [11, 'Calder Round 53 Black Oval', 158, 0, 2943, 962, 832, 285, 'RC'],
  [12, 'Mara Round 51 Slate Oval', 148, 0, 63, 1369, 843, 309, 'RC'],
  [13, 'Vela Round 49 Honey Oval', 138, 0, 1022, 1369, 843, 312, 'RC'],
  [14, 'Orla Round 56 Crystal Blue Fade', 128, 0, 1982, 1358, 841, 338, 'RC'],
  [15, 'Nimo Round 54 Olive Green', 118, 0, 2942, 1366, 834, 331, 'RC'],
  [16, 'Seren Round 52 Havana Fade', 108, 0, 64, 1758, 843, 339, 'RC'],
  [17, 'Arlo Round 50 Grey Crystal', 98, 0, 1021, 1767, 846, 327, 'RC'],
  [18, 'Juno Round 48 Cream Green', 88, 0, 1982, 1770, 840, 332, 'RC'],
  [19, 'Kite Round 55 Dark Tortoise', 78, 0, 2945, 1770, 831, 333, 'RC'],
  [20, 'Lumen Pilot 53 Silver Smoke', 258, 1, 53, 80, 854, 313, 'AM'],
  [21, 'Rhea Pilot 51 Gunmetal Green', 248, 1, 1011, 77, 867, 311, 'AM'],
  [22, 'Tova Pilot 49 Gold Octagon', 238, 1, 1987, 92, 838, 289, 'M'],
  [23, 'Ines Pilot 56 Rose Gold Fade', 228, 1, 2958, 99, 838, 291, 'RM'],
  [24, 'Calder Pilot 54 Black Browline', 218, 1, 56, 521, 853, 294, 'M'],
  [25, 'Mara Pilot 52 Steel Shield', 208, 1, 1014, 530, 874, 301, 'M'],
  [26, 'Vela Pilot 50 Silver Octagon Fade', 198, 1, 1987, 533, 866, 304, 'AM'],
  [27, 'Orla Pilot 48 Mirror Shield', 188, 1, 2950, 545, 850, 290, 'M'],
  [28, 'Nimo Pilot 55 Gold Green', 178, 1, 44, 936, 882, 328, 'AM'],
  [29, 'Seren Pilot 53 Gunmetal Fade', 168, 1, 990, 947, 893, 313, 'AM'],
  [30, 'Arlo Pilot 51 Gold Round Green', 158, 1, 1992, 954, 849, 305, 'RM'],
  [31, 'Juno Pilot 49 Steel Rectangle', 148, 1, 2950, 984, 850, 266, 'AM'],
  [32, 'Kite Pilot 56 Black Hexagon', 138, 1, 52, 1396, 852, 285, 'M'],
  [33, 'Lumen Pilot 54 Silver Mirror', 128, 1, 1006, 1377, 865, 309, 'AM'],
  [34, 'Rhea Pilot 52 Havana Browline', 118, 1, 1967, 1386, 859, 295, 'M'],
  [35, 'Tova Pilot 50 Gunmetal Blue', 108, 1, 2960, 1390, 838, 295, 'RAM'],
  [36, 'Ines Pilot 48 Gold Shield Fade', 98, 1, 54, 1781, 853, 303, 'M'],
  [37, 'Calder Pilot 55 Gold Hexagon Fade', 88, 1, 1008, 1787, 874, 306, 'M'],
  [38, 'Mara Pilot 53 Gunmetal Pilot Blue', 78, 1, 1987, 1793, 842, 296, 'AM'],
  [39, 'Vela Pilot 51 Silver Oval Smoke', 258, 1, 2949, 1809, 851, 257, 'RAM'],
  [40, 'Orla Frame 49 Black Square', 248, 2, 66, 77, 831, 331, 'C'],
  [41, 'Nimo Frame 56 Havana Slim', 238, 2, 1013, 135, 850, 249, 'C'],
  [42, 'Seren Frame 54 Steel Blue Square', 228, 2, 1988, 87, 840, 319, 'C'],
  [43, 'Arlo Frame 52 Tortoise Oversize', 218, 2, 2971, 64, 816, 356, 'C'],
  [44, 'Juno Frame 50 Black Cat-Eye', 208, 2, 64, 476, 840, 344, 'C'],
  [45, 'Kite Frame 48 Ivory Cat-Eye', 198, 2, 1023, 501, 839, 322, 'C'],
  [46, 'Lumen Frame 55 Olive Cat-Eye', 188, 2, 1991, 501, 837, 336, 'C'],
  [47, 'Rhea Frame 53 Wine Butterfly', 178, 2, 2963, 488, 821, 356, 'C'],
  [48, 'Tova Frame 51 Black Two-Tone', 168, 2, 62, 902, 838, 323, 'C'],
  [49, 'Ines Frame 49 Crystal Square', 158, 2, 1023, 903, 841, 338, 'C'],
  [50, 'Calder Frame 56 Havana Square', 148, 2, 1984, 908, 847, 327, 'C'],
  [51, 'Mara Frame 54 Slate Rectangle', 138, 2, 2950, 934, 839, 282, 'C'],
  [52, 'Vela Frame 52 Ivory Square', 128, 2, 68, 1305, 834, 338, 'C'],
  [53, 'Orla Frame 50 Crystal Cat-Eye', 118, 2, 1027, 1330, 833, 321, 'C'],
  [54, 'Nimo Frame 48 Black Bold', 108, 2, 1986, 1303, 847, 348, 'C'],
  [55, 'Seren Frame 55 Tortoise Cat-Eye', 98, 2, 2955, 1311, 839, 345, 'C'],
  [56, 'Arlo Frame 53 Olive Square', 88, 2, 55, 1723, 848, 336, 'C'],
  [57, 'Juno Frame 51 Wine Rectangle', 78, 2, 1018, 1745, 852, 316, 'C'],
  [58, 'Kite Frame 49 Ivory Two-Tone', 258, 2, 1986, 1718, 846, 352, 'C'],
  [59, 'Lumen Frame 56 Champagne Crystal', 248, 2, 2961, 1723, 832, 362, 'C'],
  [60, 'Rhea Edit 54 Ice Mirror Shield', 238, 3, 85, 66, 797, 359, ''],
  [61, 'Tova Edit 52 Black Sport Wrap', 228, 3, 1037, 94, 806, 288, ''],
  [62, 'Ines Edit 50 Navy Square', 218, 3, 2000, 87, 799, 330, 'C'],
  [63, 'Calder Edit 48 Silver Oval', 208, 3, 2950, 113, 822, 286, 'RM'],
  [64, 'Mara Edit 55 Black Clubline', 198, 3, 68, 502, 821, 326, 'C'],
  [65, 'Vela Edit 53 White Ice Shield', 188, 3, 1039, 484, 810, 356, ''],
  [66, 'Orla Edit 51 Tortoise Block', 178, 3, 1987, 494, 817, 344, 'C'],
  [67, 'Nimo Edit 49 Amber Rimless', 168, 3, 2949, 511, 824, 313, 'M'],
  [68, 'Seren Edit 56 Graphite Shield', 158, 3, 77, 914, 811, 342, ''],
  [69, 'Arlo Edit 54 Grey Ice Sport', 148, 3, 1035, 951, 815, 287, ''],
  [70, 'Juno Edit 52 Black Butterfly', 138, 3, 1996, 915, 804, 354, 'C'],
  [71, 'Kite Edit 50 Black Green Shield', 128, 3, 2953, 912, 820, 362, ''],
  [72, 'Lumen Edit 48 Blue Oval', 118, 3, 57, 1339, 840, 331, 'RC'],
  [73, 'Rhea Edit 55 Gunmetal Half-Rim', 108, 3, 1034, 1351, 816, 304, 'M'],
  [74, 'Tova Edit 53 White Fire Shield', 98, 3, 2002, 1339, 801, 352, ''],
  [75, 'Ines Edit 51 Matte Grey Square', 88, 3, 2951, 1367, 825, 320, 'C'],
  [76, 'Calder Edit 49 Tortoise Kitten', 78, 3, 67, 1744, 829, 324, 'C'],
  [77, 'Mara Edit 56 Graphite Mirror', 258, 3, 1031, 1748, 821, 335, ''],
  [78, 'Vela Edit 54 Silver Ice Pilot', 248, 3, 2000, 1769, 794, 319, 'AM'],
  [79, 'Orla Edit 52 Sand Square', 238, 3, 2957, 1765, 817, 331, 'C'],
];

export const PRODUCTS: Product[] = RAW_PRODUCTS.map(
  ([id, name, price, sheet, x, y, w, h, tags]) => ({
    id,
    name,
    price,
    sheet,
    x,
    y,
    w,
    h,
    round: tags.includes('R'),
    aviator: tags.includes('A'),
    metal: tags.includes('M'),
    acetate: tags.includes('C'),
    under150: price < 150,
  }),
);
