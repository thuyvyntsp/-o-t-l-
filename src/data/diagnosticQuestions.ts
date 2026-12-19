export type DiagnosticGameId = 'game1' | 'game2' | 'game3' | 'game4';
export type DiagnosticCognitiveLevel = 1 | 2 | 3;
export type DiagnosticOptionKey = 'A' | 'B' | 'C' | 'D';

export type DiagnosticVisualType =
  | 'bar_3_5'
  | 'bar_2_7'
  | 'pizza_story_2_5_1_5'
  | 'cake_story_2_7_1_7'
  | 'equiv_2_3_to_9'
  | 'equiv_3_4_to_8'
  | 'plank_3_4_1_2'
  | 'plank_2_5_1_3'
  | 'oranges_24_take_3_4'
  | 'strawberries_20_take_2_5';

export interface DiagnosticOption {
  key: DiagnosticOptionKey;
  label: string;
}

export interface DiagnosticQuestion {
  question_id: string;
  parent_question_id?: string;
  game_id: DiagnosticGameId;
  knowledge_unit: string;
  cognitive_level: DiagnosticCognitiveLevel;
  min_time_sec: number;
  target_time_sec: number;
  prompt: string;
  speech_text: string;
  visualType?: DiagnosticVisualType;
  options: DiagnosticOption[];
  correct_option: DiagnosticOptionKey;
  error_mapping: Partial<Record<DiagnosticOptionKey, string>>;
}

export const MAIN_DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  // ========================================================================
  // TRÒ 1 (game1) — Quán Ăn Siêu Tốc
  // ========================================================================
  {
    question_id: 'Q01',
    game_id: 'game1',
    knowledge_unit: 'Khái niệm phân số',
    cognitive_level: 1,
    min_time_sec: 5,
    target_time_sec: 20,
    prompt: 'Hình dưới đây được chia thành 5 phần bằng nhau. Phân số chỉ số phần đã tô màu là:',
    speech_text:
      'Hình dưới đây được chia thành 5 phần bằng nhau. Phân số chỉ số phần đã tô màu là bao nhiêu?',
    visualType: 'bar_3_5',
    options: [
      { key: 'A', label: '5/3' },
      { key: 'B', label: '3/5' },
      { key: 'C', label: '3/2' },
      { key: 'D', label: '2/5' },
    ],
    correct_option: 'B',
    error_mapping: {
      A: 'Đảo ngược tử số và mẫu số (viết tổng số phần lên trên).',
      C: 'Đếm số phần tô màu trên số phần chưa tô màu thay vì tổng số phần bằng nhau.',
      D: 'Đếm nhầm sang số phần chưa tô màu.',
    },
  },
  {
    question_id: 'Q02',
    game_id: 'game1',
    knowledge_unit: 'Cộng phân số cùng mẫu số',
    cognitive_level: 2,
    min_time_sec: 7,
    target_time_sec: 30,
    prompt: 'Kết quả của phép tính 3/8 + 2/8 là:',
    speech_text: 'Kết quả của phép tính ba phần tám cộng hai phần tám là bao nhiêu?',
    options: [
      { key: 'A', label: '5/16' },
      { key: 'B', label: '6/8' },
      { key: 'C', label: '5/8' },
      { key: 'D', label: '1/8' },
    ],
    correct_option: 'C',
    error_mapping: {
      A: 'Cộng cả tử số với tử số và mẫu số với mẫu số.',
      B: 'Nhân hai tử số thay vì cộng hai tử số.',
      D: 'Nhầm phép cộng thành phép trừ.',
    },
  },
  {
    question_id: 'Q03',
    game_id: 'game1',
    knowledge_unit: 'Giải toán lời văn cộng trừ phân số',
    cognitive_level: 3,
    min_time_sec: 12,
    target_time_sec: 50,
    prompt:
      'Một chiếc bánh pizza nguyên, sáng bán 2/5 cái, chiều bán 1/5 cái. Hỏi còn lại mấy phần cái bánh?',
    speech_text:
      'Một chiếc bánh pi-da nguyên, sáng bán hai phần năm cái, chiều bán một phần năm cái. Hỏi còn lại mấy phần cái bánh?',
    visualType: 'pizza_story_2_5_1_5',
    options: [
      { key: 'A', label: '2/5' },
      { key: 'B', label: '3/5' },
      { key: 'C', label: '3/10' },
      { key: 'D', label: '4/5' },
    ],
    correct_option: 'A',
    error_mapping: {
      B: 'Mới tính tổng số phần bánh đã bán, quên lấy 1 chiếc bánh trừ đi.',
      C: 'Cộng cả mẫu số khi tính phần bánh đã bán.',
      D: 'Trừ thiếu một phần bánh đã bán.',
    },
  },

  // ========================================================================
  // TRÒ 2 (game2) — Phiêu Lưu Xây Cầu
  // ========================================================================
  {
    question_id: 'Q04',
    game_id: 'game2',
    knowledge_unit: 'Quy đồng / phân số bằng nhau',
    cognitive_level: 1,
    min_time_sec: 5,
    target_time_sec: 20,
    prompt: 'Phân số nào dưới đây bằng 2/3 và có mẫu số là 9?',
    speech_text: 'Phân số nào dưới đây bằng hai phần ba và có mẫu số là chín?',
    visualType: 'equiv_2_3_to_9',
    options: [
      { key: 'A', label: '2/9' },
      { key: 'B', label: '5/9' },
      { key: 'C', label: '4/9' },
      { key: 'D', label: '6/9' },
    ],
    correct_option: 'D',
    error_mapping: {
      A: 'Đổi mẫu số từ 3 lên 9 nhưng quên nhân tử số với 3.',
      B: 'Cộng thêm 3 vào cả tử số và mẫu số thay vì nhân với 3.',
      C: 'Nhân tử số sai hệ số (nhân 2 thay vì nhân 3).',
    },
  },
  {
    question_id: 'Q05',
    game_id: 'game2',
    knowledge_unit: 'Trừ phân số khác mẫu số',
    cognitive_level: 2,
    min_time_sec: 8,
    target_time_sec: 35,
    prompt: 'Kết quả của phép tính 3/4 - 1/8 là:',
    speech_text: 'Kết quả của phép tính ba phần tư trừ một phần tám là bao nhiêu?',
    options: [
      { key: 'A', label: '2/4' },
      { key: 'B', label: '5/8' },
      { key: 'C', label: '2/8' },
      { key: 'D', label: '7/8' },
    ],
    correct_option: 'B',
    error_mapping: {
      A: 'Trừ tử số cho tử số và mẫu số cho mẫu số mà không quy đồng.',
      C: 'Quy đồng mẫu số thành 8 nhưng quên nhân tử số của 3/4.',
      D: 'Nhầm phép trừ thành phép cộng.',
    },
  },
  {
    question_id: 'Q06',
    game_id: 'game2',
    knowledge_unit: 'Diện tích hình chữ nhật với phân số',
    cognitive_level: 3,
    min_time_sec: 12,
    target_time_sec: 55,
    prompt: 'Tấm ván cầu hình chữ nhật dài 3/4 m, rộng 1/2 m. Diện tích tấm ván là:',
    speech_text:
      'Tấm ván cầu hình chữ nhật dài ba phần tư mét, rộng một phần hai mét. Diện tích tấm ván là bao nhiêu?',
    visualType: 'plank_3_4_1_2',
    options: [
      { key: 'A', label: '4/6 m²' },
      { key: 'B', label: '3/6 m²' },
      { key: 'C', label: '3/8 m²' },
      { key: 'D', label: '5/4 m²' },
    ],
    correct_option: 'C',
    error_mapping: {
      A: 'Cộng tử số với tử số và mẫu số với mẫu số thay vì nhân.',
      B: 'Nhân đúng tử số nhưng cộng hai mẫu số.',
      D: 'Tính nhầm sang phép cộng độ dài hai cạnh thay vì diện tích.',
    },
  },

  // ========================================================================
  // TRÒ 3 (game3) — Đường Đua Tỉ Lệ
  // ========================================================================
  {
    question_id: 'Q07',
    game_id: 'game3',
    knowledge_unit: 'Rút gọn phân số',
    cognitive_level: 1,
    min_time_sec: 5,
    target_time_sec: 20,
    prompt: 'Rút gọn phân số 6/9 đến tối giản, ta được:',
    speech_text: 'Rút gọn phân số sáu phần chín đến tối giản, ta được phân số nào?',
    options: [
      { key: 'A', label: '2/3' },
      { key: 'B', label: '3/9' },
      { key: 'C', label: '3/4' },
      { key: 'D', label: '6/9' },
    ],
    correct_option: 'A',
    error_mapping: {
      B: 'Chỉ chia tử số mà quên chia mẫu số cho cùng một số.',
      C: 'Chia tử số và mẫu số cho hai số khác nhau.',
      D: 'Giữ nguyên phân số, chưa thực hiện rút gọn.',
    },
  },
  {
    question_id: 'Q08',
    game_id: 'game3',
    knowledge_unit: 'So sánh phân số khác mẫu số',
    cognitive_level: 2,
    min_time_sec: 8,
    target_time_sec: 35,
    prompt: 'Chọn dấu hoặc cách so sánh đúng giữa 2/3 và 5/6:',
    speech_text: 'Hãy so sánh hai phân số: hai phần ba và năm phần sáu.',
    options: [
      { key: 'A', label: '2/3 > 5/6' },
      { key: 'B', label: '2/3 = 5/6' },
      { key: 'C', label: 'Không so sánh được' },
      { key: 'D', label: '2/3 < 5/6' },
    ],
    correct_option: 'D',
    error_mapping: {
      A: 'Chỉ nhìn mẫu số bé hơn nên tưởng phân số lớn hơn mà không quy đồng.',
      B: 'Ước lượng sai giá trị hai phân số.',
      C: 'Chưa biết cách quy đồng mẫu số để so sánh hai phân số khác mẫu.',
    },
  },
  {
    question_id: 'Q09',
    game_id: 'game3',
    knowledge_unit: 'Rút gọn & phân số đảo ngược',
    cognitive_level: 3,
    min_time_sec: 12,
    target_time_sec: 50,
    prompt: 'Rút gọn phân số 4/6 rồi tìm phân số đảo ngược của kết quả đó:',
    speech_text: 'Rút gọn phân số bốn phần sáu rồi tìm phân số đảo ngược của kết quả đó.',
    options: [
      { key: 'A', label: '2/3' },
      { key: 'B', label: '3/2' },
      { key: 'C', label: '6/4' },
      { key: 'D', label: '4/6' },
    ],
    correct_option: 'B',
    error_mapping: {
      A: 'Rút gọn đúng thành 2/3 nhưng quên tìm phân số đảo ngược.',
      C: 'Đã đảo ngược phân số nhưng quên rút gọn đến tối giản.',
      D: 'Không thực hiện bước rút gọn và cũng không đảo ngược.',
    },
  },

  // ========================================================================
  // TRÒ 4 (game4) — Xưởng Pha Chế Dây Chuyền
  // ========================================================================
  {
    question_id: 'Q10',
    game_id: 'game4',
    knowledge_unit: 'Nhân phân số',
    cognitive_level: 1,
    min_time_sec: 6,
    target_time_sec: 25,
    prompt: 'Kết quả của phép tính 2/5 × 3/7 là:',
    speech_text: 'Kết quả của phép tính hai phần năm nhân ba phần bảy là bao nhiêu?',
    options: [
      { key: 'A', label: '5/12' },
      { key: 'B', label: '14/15' },
      { key: 'C', label: '6/35' },
      { key: 'D', label: '6/12' },
    ],
    correct_option: 'C',
    error_mapping: {
      A: 'Cộng tử số với tử số và mẫu số với mẫu số thay vì nhân.',
      B: 'Nhân chéo hai phân số (nhầm sang phép chia).',
      D: 'Nhân tử số với tử số nhưng lại cộng hai mẫu số.',
    },
  },
  {
    question_id: 'Q11',
    game_id: 'game4',
    knowledge_unit: 'Chia phân số',
    cognitive_level: 2,
    min_time_sec: 8,
    target_time_sec: 35,
    prompt: 'Kết quả của phép tính 2/3 : 3/5 là:',
    speech_text: 'Kết quả của phép tính hai phần ba chia ba phần năm là bao nhiêu?',
    options: [
      { key: 'A', label: '10/9' },
      { key: 'B', label: '6/15' },
      { key: 'C', label: '9/10' },
      { key: 'D', label: '5/8' },
    ],
    correct_option: 'A',
    error_mapping: {
      B: 'Nhân thẳng hai phân số, quên đảo ngược phân số thứ hai.',
      C: 'Đảo ngược nhầm phân số thứ nhất thay vì phân số thứ hai.',
      D: 'Cộng tử số với tử số và mẫu số với mẫu số thay vì chia.',
    },
  },
  {
    question_id: 'Q12',
    game_id: 'game4',
    knowledge_unit: 'Tìm phân số của một số',
    cognitive_level: 3,
    min_time_sec: 15,
    target_time_sec: 60,
    prompt:
      'Kho có 24 quả cam, xưởng lấy 3/4 số cam để ép nước. Hỏi xưởng đã lấy bao nhiêu quả cam?',
    speech_text:
      'Kho có 24 quả cam, xưởng lấy ba phần tư số cam để ép nước. Hỏi xưởng đã lấy bao nhiêu quả cam?',
    visualType: 'oranges_24_take_3_4',
    options: [
      { key: 'A', label: '32 quả' },
      { key: 'B', label: '6 quả' },
      { key: 'C', label: '8 quả' },
      { key: 'D', label: '18 quả' },
    ],
    correct_option: 'D',
    error_mapping: {
      A: 'Nhầm với bài toán tìm một số khi biết giá trị phân số (lấy 24 × 4 : 3).',
      B: 'Mới chia 24 cho 4 để tìm 1/4 số cam, quên nhân với 3.',
      C: 'Chia nhầm cho tử số 3 thay vì chia cho mẫu số 4.',
    },
  },
];

export const VERIFICATION_BANK: DiagnosticQuestion[] = [
  {
    question_id: 'V01',
    parent_question_id: 'Q01',
    game_id: 'game1',
    knowledge_unit: 'Khái niệm phân số',
    cognitive_level: 1,
    min_time_sec: 5,
    target_time_sec: 20,
    prompt: 'Hình dưới đây được chia thành 7 phần bằng nhau. Phân số chỉ số phần đã tô màu là:',
    speech_text:
      'Hình dưới đây được chia thành 7 phần bằng nhau. Phân số chỉ số phần đã tô màu là bao nhiêu?',
    visualType: 'bar_2_7',
    options: [
      { key: 'A', label: '2/7' },
      { key: 'B', label: '7/2' },
      { key: 'C', label: '2/5' },
      { key: 'D', label: '5/7' },
    ],
    correct_option: 'A',
    error_mapping: {
      B: 'Đảo ngược tử số và mẫu số.',
      C: 'Đếm số phần tô màu trên số phần chưa tô màu.',
      D: 'Đếm nhầm sang số phần chưa tô màu.',
    },
  },
  {
    question_id: 'V02',
    parent_question_id: 'Q02',
    game_id: 'game1',
    knowledge_unit: 'Cộng phân số cùng mẫu số',
    cognitive_level: 2,
    min_time_sec: 7,
    target_time_sec: 30,
    prompt: 'Kết quả của phép tính 2/9 + 5/9 là:',
    speech_text: 'Kết quả của phép tính hai phần chín cộng năm phần chín là bao nhiêu?',
    options: [
      { key: 'A', label: '7/18' },
      { key: 'B', label: '10/9' },
      { key: 'C', label: '7/9' },
      { key: 'D', label: '3/9' },
    ],
    correct_option: 'C',
    error_mapping: {
      A: 'Cộng cả tử số và mẫu số.',
      B: 'Nhân hai tử số thay vì cộng.',
      D: 'Nhầm phép cộng thành phép trừ.',
    },
  },
  {
    question_id: 'V03',
    parent_question_id: 'Q03',
    game_id: 'game1',
    knowledge_unit: 'Giải toán lời văn cộng trừ phân số',
    cognitive_level: 3,
    min_time_sec: 12,
    target_time_sec: 50,
    prompt:
      'Một ổ bánh ngọt nguyên, buổi sáng ăn 2/7 cái, buổi chiều ăn 1/7 cái. Hỏi còn lại mấy phần cái bánh?',
    speech_text:
      'Một ổ bánh ngọt nguyên, buổi sáng ăn hai phần bảy cái, buổi chiều ăn một phần bảy cái. Hỏi còn lại mấy phần cái bánh?',
    visualType: 'cake_story_2_7_1_7',
    options: [
      { key: 'A', label: '3/7' },
      { key: 'B', label: '4/7' },
      { key: 'C', label: '3/14' },
      { key: 'D', label: '5/7' },
    ],
    correct_option: 'B',
    error_mapping: {
      A: 'Mới tính tổng số phần bánh đã ăn, quên lấy 1 trừ đi.',
      C: 'Cộng cả mẫu số khi tính phần đã ăn.',
      D: 'Trừ thiếu một phần bánh đã ăn.',
    },
  },
  {
    question_id: 'V04',
    parent_question_id: 'Q04',
    game_id: 'game2',
    knowledge_unit: 'Quy đồng / phân số bằng nhau',
    cognitive_level: 1,
    min_time_sec: 5,
    target_time_sec: 20,
    prompt: 'Phân số nào dưới đây bằng 3/4 và có mẫu số là 8?',
    speech_text: 'Phân số nào dưới đây bằng ba phần tư và có mẫu số là tám?',
    visualType: 'equiv_3_4_to_8',
    options: [
      { key: 'A', label: '3/8' },
      { key: 'B', label: '7/8' },
      { key: 'C', label: '9/8' },
      { key: 'D', label: '6/8' },
    ],
    correct_option: 'D',
    error_mapping: {
      A: 'Đổi mẫu số lên 8 nhưng quên nhân tử số với 2.',
      B: 'Cộng thêm 4 vào cả tử số và mẫu số thay vì nhân với 2.',
      C: 'Nhân tử số sai hệ số (nhân 3 thay vì nhân 2).',
    },
  },
  {
    question_id: 'V05',
    parent_question_id: 'Q05',
    game_id: 'game2',
    knowledge_unit: 'Trừ phân số khác mẫu số',
    cognitive_level: 2,
    min_time_sec: 8,
    target_time_sec: 35,
    prompt: 'Kết quả của phép tính 2/3 - 1/9 là:',
    speech_text: 'Kết quả của phép tính hai phần ba trừ một phần chín là bao nhiêu?',
    options: [
      { key: 'A', label: '1/6' },
      { key: 'B', label: '1/9' },
      { key: 'C', label: '5/9' },
      { key: 'D', label: '7/9' },
    ],
    correct_option: 'C',
    error_mapping: {
      A: 'Trừ tử cho tử và mẫu cho mẫu mà không quy đồng.',
      B: 'Quy đồng mẫu số thành 9 nhưng quên nhân tử số của 2/3.',
      D: 'Nhầm phép trừ thành phép cộng.',
    },
  },
  {
    question_id: 'V06',
    parent_question_id: 'Q06',
    game_id: 'game2',
    knowledge_unit: 'Diện tích hình chữ nhật với phân số',
    cognitive_level: 3,
    min_time_sec: 12,
    target_time_sec: 55,
    prompt: 'Tấm ván cầu hình chữ nhật dài 2/5 m, rộng 1/3 m. Diện tích tấm ván là:',
    speech_text:
      'Tấm ván cầu hình chữ nhật dài hai phần năm mét, rộng một phần ba mét. Diện tích tấm ván là bao nhiêu?',
    visualType: 'plank_2_5_1_3',
    options: [
      { key: 'A', label: '2/15 m²' },
      { key: 'B', label: '3/8 m²' },
      { key: 'C', label: '2/8 m²' },
      { key: 'D', label: '11/15 m²' },
    ],
    correct_option: 'A',
    error_mapping: {
      B: 'Cộng tử số và cộng mẫu số thay vì nhân.',
      C: 'Nhân đúng tử số nhưng cộng hai mẫu số.',
      D: 'Tính nhầm sang phép cộng hai cạnh thay vì diện tích.',
    },
  },
  {
    question_id: 'V07',
    parent_question_id: 'Q07',
    game_id: 'game3',
    knowledge_unit: 'Rút gọn phân số',
    cognitive_level: 1,
    min_time_sec: 5,
    target_time_sec: 20,
    prompt: 'Rút gọn phân số 8/12 đến tối giản, ta được:',
    speech_text: 'Rút gọn phân số tám phần mười hai đến tối giản, ta được phân số nào?',
    options: [
      { key: 'A', label: '4/12' },
      { key: 'B', label: '2/3' },
      { key: 'C', label: '4/5' },
      { key: 'D', label: '8/12' },
    ],
    correct_option: 'B',
    error_mapping: {
      A: 'Chỉ chia tử số, quên chia mẫu số.',
      C: 'Chia tử số và mẫu số cho hai số khác nhau.',
      D: 'Giữ nguyên phân số, chưa rút gọn.',
    },
  },
  {
    question_id: 'V08',
    parent_question_id: 'Q08',
    game_id: 'game3',
    knowledge_unit: 'So sánh phân số khác mẫu số',
    cognitive_level: 2,
    min_time_sec: 8,
    target_time_sec: 35,
    prompt: 'Chọn dấu hoặc cách so sánh đúng giữa 3/4 và 7/8:',
    speech_text: 'Hãy so sánh hai phân số: ba phần tư và bảy phần tám.',
    options: [
      { key: 'A', label: '3/4 > 7/8' },
      { key: 'B', label: '3/4 = 7/8' },
      { key: 'C', label: '3/4 < 7/8' },
      { key: 'D', label: 'Không so sánh được' },
    ],
    correct_option: 'C',
    error_mapping: {
      A: 'Chỉ nhìn mẫu số bé hơn nên tưởng phân số lớn hơn.',
      B: 'Ước lượng sai giá trị hai phân số.',
      D: 'Chưa biết cách quy đồng để so sánh phân số khác mẫu.',
    },
  },
  {
    question_id: 'V09',
    parent_question_id: 'Q09',
    game_id: 'game3',
    knowledge_unit: 'Rút gọn & phân số đảo ngược',
    cognitive_level: 3,
    min_time_sec: 12,
    target_time_sec: 50,
    prompt: 'Rút gọn phân số 6/8 rồi tìm phân số đảo ngược của kết quả đó:',
    speech_text: 'Rút gọn phân số sáu phần tám rồi tìm phân số đảo ngược của kết quả đó.',
    options: [
      { key: 'A', label: '3/4' },
      { key: 'B', label: '8/6' },
      { key: 'C', label: '6/8' },
      { key: 'D', label: '4/3' },
    ],
    correct_option: 'D',
    error_mapping: {
      A: 'Rút gọn đúng nhưng quên tìm phân số đảo ngược.',
      B: 'Đã đảo ngược nhưng quên rút gọn đến tối giản.',
      C: 'Giữ nguyên, không rút gọn và không đảo ngược.',
    },
  },
  {
    question_id: 'V10',
    parent_question_id: 'Q10',
    game_id: 'game4',
    knowledge_unit: 'Nhân phân số',
    cognitive_level: 1,
    min_time_sec: 6,
    target_time_sec: 25,
    prompt: 'Kết quả của phép tính 2/3 × 4/5 là:',
    speech_text: 'Kết quả của phép tính hai phần ba nhân bốn phần năm là bao nhiêu?',
    options: [
      { key: 'A', label: '6/8' },
      { key: 'B', label: '8/15' },
      { key: 'C', label: '10/12' },
      { key: 'D', label: '8/8' },
    ],
    correct_option: 'B',
    error_mapping: {
      A: 'Cộng tử số với tử số và mẫu số với mẫu số thay vì nhân.',
      C: 'Nhân chéo nhầm sang phép chia phân số.',
      D: 'Nhân tử số nhưng cộng hai mẫu số.',
    },
  },
  {
    question_id: 'V11',
    parent_question_id: 'Q11',
    game_id: 'game4',
    knowledge_unit: 'Chia phân số',
    cognitive_level: 2,
    min_time_sec: 8,
    target_time_sec: 35,
    prompt: 'Kết quả của phép tính 3/4 : 2/5 là:',
    speech_text: 'Kết quả của phép tính ba phần tư chia hai phần năm là bao nhiêu?',
    options: [
      { key: 'A', label: '6/20' },
      { key: 'B', label: '8/15' },
      { key: 'C', label: '5/9' },
      { key: 'D', label: '15/8' },
    ],
    correct_option: 'D',
    error_mapping: {
      A: 'Nhân thẳng hai phân số, quên đảo ngược phân số thứ hai.',
      B: 'Đảo ngược nhầm phân số thứ nhất thay vì phân số thứ hai.',
      C: 'Cộng thẳng tử và mẫu thay vì chia phân số.',
    },
  },
  {
    question_id: 'V12',
    parent_question_id: 'Q12',
    game_id: 'game4',
    knowledge_unit: 'Tìm phân số của một số',
    cognitive_level: 3,
    min_time_sec: 15,
    target_time_sec: 60,
    prompt:
      'Kho có 20 quả dâu tây, xưởng lấy 2/5 số dâu để ép nước. Hỏi xưởng đã lấy bao nhiêu quả dâu?',
    speech_text:
      'Kho có 20 quả dâu tây, xưởng lấy hai phần năm số dâu để ép nước. Hỏi xưởng đã lấy bao nhiêu quả dâu?',
    visualType: 'strawberries_20_take_2_5',
    options: [
      { key: 'A', label: '8 quả' },
      { key: 'B', label: '50 quả' },
      { key: 'C', label: '4 quả' },
      { key: 'D', label: '10 quả' },
    ],
    correct_option: 'A',
    error_mapping: {
      B: 'Nhầm với bài toán tìm một số khi biết giá trị phân số (lấy 20 × 5 : 2).',
      C: 'Mới chia 20 cho 5 để tìm 1/5 số dâu, quên nhân với 2.',
      D: 'Chia nhầm cho tử số 2 thay vì chia cho mẫu số 5.',
    },
  },
];
