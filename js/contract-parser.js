/* ============================================================
   AX Revenue OS — Contract Parser (AI-powered)
   Gemini 1.5 Pro로 계약서(PDF/이미지/텍스트)를 JSON으로 파싱
   ============================================================ */

const CONTRACT_PARSE_PROMPT = `너는 AX Revenue OS의 계약서 파싱 엔진이다.
한국어/영어 계약서를 읽고, 아래 JSON 스키마로만 응답한다.
추론 불가 필드는 null. 주석·설명·마크다운 금지. 순수 JSON만.

OUTPUT_SCHEMA:
{
  "contract_no": "string|null",
  "customer": {
    "company_name": "string",
    "business_reg_no": "string|null",
    "representative": "string|null",
    "contact_email": "string|null",
    "contact_phone": "string|null",
    "address": "string|null"
  },
  "solution": {
    "category_hint": "AX비즈|AX덴탈|AX마케팅|AX에듀|unknown",
    "product_name": "string",
    "license_count": "number|null"
  },
  "dates": {
    "signed_date": "YYYY-MM-DD|null",
    "start_date": "YYYY-MM-DD",
    "end_date": "YYYY-MM-DD"
  },
  "money": {
    "total_amount": "number",
    "currency": "KRW|USD|JPY",
    "is_tax_included": "boolean"
  },
  "payment": {
    "cycle": "monthly|quarterly|annual|onetime",
    "day_of_cycle": "number|null",
    "first_payment_date": "YYYY-MM-DD|null",
    "method": "card|transfer|invoice|null",
    "installments": "number|null"
  },
  "termination": {
    "notice_period_days": "number|null",
    "auto_renewal": "boolean",
    "penalty_clause": "string|null"
  },
  "sla": {
    "uptime_percent": "number|null",
    "support_hours": "string|null",
    "response_time": "string|null"
  },
  "risks": [
    {"clause": "string", "severity": "low|medium|high", "reason": "string"}
  ],
  "confidence": {
    "overall": 0.0,
    "field_scores": {"customer": 0.0, "dates": 0.0, "money": 0.0}
  }
}

RULES:
1. 금액은 "₩5,000,000" → 5000000 (숫자).
2. 날짜는 "2026년 4월 1일" → "2026-04-01".
3. 카테고리 힌트 키워드 기반 추론:
   - 치과/진료/상담/임플란트/라미네이트 → AX덴탈
   - 광고/SNS/콘텐츠/브랜딩/마케팅 → AX마케팅
   - 강의/학습/교육/튜터/수업 → AX에듀
   - 그 외 업무/자동화/RPA → AX비즈
4. "자동 갱신"/"갱신 시 별도 통보" 문구 → auto_renewal = true
5. risks: 위약금, 책임한도, 해지 제한, 비정상 지불 조건 등 추출
6. confidence.overall < 0.6 이면 사람 검토 필요
7. JSON 외 어떤 텍스트도 출력하지 말 것`;

/**
 * PDF 또는 이미지 파일을 Gemini로 파싱
 */
async function parseContractFile(file) {
  if (!GeminiAPI.getKey()) throw new Error('Gemini API 키가 설정되지 않았습니다.');

  const base64 = await fileToBase64(file);
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  const result = await GeminiAPI.parseJson(CONTRACT_PARSE_PROMPT, {
    model: 'gemini-1.5-pro',
    [isPdf ? 'pdfBase64' : 'imageBase64']: base64,
    mime: file.type,
    temperature: 0.1,
  });

  return validateParsedContract(result);
}

/**
 * 텍스트 직접 파싱
 */
async function parseContractText(text) {
  if (!GeminiAPI.getKey()) throw new Error('Gemini API 키가 설정되지 않았습니다.');
  const result = await GeminiAPI.parseJson(
    CONTRACT_PARSE_PROMPT + '\n\nCONTRACT_TEXT:\n' + text,
    { model: 'gemini-1.5-pro', temperature: 0.1 }
  );
  return validateParsedContract(result);
}

function validateParsedContract(r) {
  // 최소 필드 보정
  r.customer = r.customer || {};
  r.solution = r.solution || {};
  r.dates = r.dates || {};
  r.money = r.money || {};
  r.payment = r.payment || {};
  r.termination = r.termination || { auto_renewal: false };
  r.risks = r.risks || [];
  r.confidence = r.confidence || { overall: 0.5, field_scores: {} };
  return r;
}

async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 파싱 결과 → Supabase 저장용 레코드로 변환
 */
function parsedToContractRecord(parsed, fileUrl = null) {
  return {
    contract_no: parsed.contract_no || 'AUTO-' + Date.now(),
    customer_name: parsed.customer.company_name,
    customer_email: parsed.customer.contact_email,
    customer_phone: parsed.customer.contact_phone,
    category_hint: parsed.solution.category_hint,
    solution_name: parsed.solution.product_name,
    license_count: parsed.solution.license_count,
    signed_date: parsed.dates.signed_date,
    start_date: parsed.dates.start_date,
    end_date: parsed.dates.end_date,
    total_amount: parsed.money.total_amount,
    currency: parsed.money.currency || 'KRW',
    payment_cycle: parsed.payment.cycle || 'monthly',
    payment_day: parsed.payment.day_of_cycle,
    first_payment_date: parsed.payment.first_payment_date,
    auto_renewal: parsed.termination.auto_renewal,
    contract_file_url: fileUrl,
    parsed_data: parsed,
    status: 'draft',
    stage: 'signed',
  };
}

/**
 * 데모용 Mock 파싱 결과 (API 키 없을 때)
 */
function getMockParsedContract() {
  return {
    contract_no: 'AX-2026-0423',
    customer: {
      company_name: '(주)네오덴탈클리닉',
      business_reg_no: '123-45-67890',
      representative: '김원장',
      contact_email: 'ceo@neodental.co.kr',
      contact_phone: '02-555-1234',
      address: '서울시 강남구 테헤란로 152'
    },
    solution: {
      category_hint: 'AX덴탈',
      product_name: '스마일비전 AI + 파이어 내비',
      license_count: 3
    },
    dates: {
      signed_date: '2026-04-20',
      start_date: '2026-05-01',
      end_date: '2027-04-30'
    },
    money: {
      total_amount: 18000000,
      currency: 'KRW',
      is_tax_included: false
    },
    payment: {
      cycle: 'monthly',
      day_of_cycle: 1,
      first_payment_date: '2026-05-01',
      method: 'transfer',
      installments: 12
    },
    termination: {
      notice_period_days: 30,
      auto_renewal: true,
      penalty_clause: '중도 해지 시 잔여 기간의 30% 위약금'
    },
    sla: {
      uptime_percent: 99.5,
      support_hours: '평일 09-18',
      response_time: '4시간 이내'
    },
    risks: [
      { clause: '자동 갱신 조항', severity: 'medium', reason: '30일 전 해지 통보 필수' },
      { clause: '위약금 30%', severity: 'high', reason: '중도 해지 부담 큰 편' }
    ],
    confidence: {
      overall: 0.92,
      field_scores: { customer: 0.95, dates: 0.98, money: 0.9 }
    }
  };
}
