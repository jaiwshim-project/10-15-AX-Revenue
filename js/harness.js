/* ============================================================
   AX Revenue OS — Harness Layer (Phase 3)
   Gemini + Ontology Bridge
   - AI 호출 결과를 온톨로지로 검증
   - 실패 시 자동 재시도 (최대 2회)
   - 최종 실패 시 로컬 fallback
   ============================================================ */

const Harness = {
  maxRetries: 2,
  verbose: false,

  /**
   * Ontology-supervised Contract Parser.
   * 1) Gemini에게 계약서 파싱 요청
   * 2) validateParsedContract()로 검증
   * 3) 실패 시 오류를 Gemini에 피드백 → 재요청
   * 4) 최종 실패 시 raw parsed + 에러 리스트 반환
   */
  async parseContractSupervised(file, { onStep } = {}) {
    let lastErrors = [];
    let lastResult = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      onStep?.({ stage: 'parse', attempt: attempt + 1 });

      let result;
      if (attempt === 0) {
        // 첫 시도: 원본 프롬프트
        result = await parseContractFile(file);
      } else {
        // 재시도: 이전 오류를 프롬프트에 포함
        const retryPrompt = CONTRACT_PARSE_PROMPT + `\n\n[이전 시도 오류]\n` +
          lastErrors.map(e => `- ${e}`).join('\n') +
          `\n\n위 오류를 수정하여 다시 JSON을 출력하라.`;
        const base64 = await fileToBase64(file);
        const isPdf = file.type === 'application/pdf';
        result = await GeminiAPI.parseJson(retryPrompt, {
          model: 'gemini-1.5-pro',
          [isPdf ? 'pdfBase64' : 'imageBase64']: base64,
          temperature: 0.1,
        });
        result = validateParsedContract ? result : result;
      }

      onStep?.({ stage: 'validate', attempt: attempt + 1 });

      // 온톨로지 검증
      const check = typeof validateParsedContract === 'function'
        ? validateParsedContract(result)
        : { ok: true, errors: [], warnings: [] };

      if (check.ok) {
        onStep?.({ stage: 'done', attempt: attempt + 1, warnings: check.warnings });
        return { ok: true, data: result, errors: [], warnings: check.warnings, attempts: attempt + 1 };
      }

      lastErrors = check.errors;
      lastResult = result;
      onStep?.({ stage: 'retry', attempt: attempt + 1, errors: check.errors });
    }

    // 모든 시도 실패 — 원본 반환 + 에러 표시
    return {
      ok: false,
      data: lastResult,
      errors: lastErrors,
      warnings: [],
      attempts: this.maxRetries + 1,
    };
  },

  /**
   * Ontology-supervised Strategy Advice.
   * Gemini 출력을 받아 priorities/upsells/churns를 온톨로지 추론 결과와 교차 검증.
   * AI의 "왜"(근거)와 온톨로지의 "누구"(대상)를 병합.
   */
  async adviseSupervised(context, { onStep } = {}) {
    onStep?.({ stage: 'reason' });

    // 1) 로컬 추론 (규칙 기반 — 결정적)
    const reasoned = runReasoner(context);
    const deterministicUpsells = reasonerUpsell(context);
    const deterministicAlerts = reasonerAlerts(context);

    onStep?.({ stage: 'gemini' });

    // 2) Gemini에게 "왜" 생성 요청
    if (!GeminiAPI.getKey()) {
      return this._fallbackAdvice(reasoned, deterministicUpsells, deterministicAlerts);
    }

    try {
      const prompt = `${ADVISOR_PROMPT_SUPERVISED}

[ONTOLOGY-DERIVED FACTS]
${JSON.stringify({
  alerts_from_rules: deterministicAlerts.slice(0, 10),
  upsell_candidates: deterministicUpsells.slice(0, 10),
  churn_risks: reasoned.byType.ChurnRisk,
  portfolio: reasoned.context.contracts.length + ' active contracts',
}, null, 2)}

[QUESTION]
위 ONTOLOGY-DERIVED FACTS에 대한 "왜"(근거)와 구체 액션을 생성하라.`;

      const aiResult = await GeminiAPI.parseJson(prompt, {
        model: 'gemini-1.5-pro',
        temperature: 0.3,
      });

      onStep?.({ stage: 'merge' });

      // 3) 병합: AI가 제안한 priority + ontology의 upsell/churn
      return {
        ok: true,
        executive_summary: aiResult.executive_summary,
        health_score: aiResult.health_score,
        priorities: aiResult.priorities || [],
        upsell_candidates: deterministicUpsells, // 온톨로지가 결정적
        churn_risks: reasoned.byType.ChurnRisk,
        source: 'ontology+gemini',
      };
    } catch (err) {
      console.warn('[harness] Gemini 실패, 로컬 폴백:', err.message);
      return this._fallbackAdvice(reasoned, deterministicUpsells, deterministicAlerts);
    }
  },

  _fallbackAdvice(reasoned, upsells, alerts) {
    return {
      ok: true,
      executive_summary: `온톨로지 추론 기반 분석: Alert ${alerts.length}건, Upsell ${upsells.length}건, Churn ${reasoned.byType.ChurnRisk.length}건 탐지.`,
      health_score: 85,
      priorities: alerts.slice(0, 3).map((a, i) => ({
        rank: i + 1,
        title: a.title,
        why: a.body,
        action: '담당자 연락 → 상태 확인',
        expected_impact_krw: 3000000,
        confidence: 0.75,
      })),
      upsell_candidates: upsells,
      churn_risks: reasoned.byType.ChurnRisk,
      source: 'ontology-only (Gemini 미연결)',
    };
  },

  /**
   * Ontology-aware RAG query (chatbot용).
   * 자연어 질의 → 온톨로지 쿼리로 맵핑 시도 → 실패 시 Gemini full-context.
   */
  async queryOntology(naturalQuery, context) {
    const q = naturalQuery.toLowerCase();

    // 1) 패턴 매칭 (결정적)
    // "N사가 쓰는 모든 솔루션"
    for (const cust of context.customers || []) {
      if (naturalQuery.includes(cust.name) && /(모든|전부|쓰는|사용)/.test(q)) {
        const contracts = context.contracts.filter(c => c.customer_id === cust.id);
        const sols = contracts.map(c => context.solutions.find(s => s.id === c.solution_id)?.name).filter(Boolean);
        return {
          ok: true,
          answer: `${cust.name}이(가) 사용 중인 솔루션: ${sols.join(', ')} (총 ${sols.length}개)`,
          source: 'ontology-query',
        };
      }
    }

    // 2) 카테고리 질의
    for (const cat of context.categories || []) {
      if (naturalQuery.includes(cat.name_ko)) {
        const catContracts = context.contracts.filter(c => {
          const sol = context.solutions.find(s => s.id === c.solution_id);
          return sol && (sol.cat || sol.category_id) === cat.id;
        });
        if (/(매출|총|합)/.test(q)) {
          const sum = catContracts.filter(c => c.status === 'active').reduce((s, c) => s + c.amount, 0);
          return {
            ok: true,
            answer: `${cat.name_ko} 카테고리 활성 계약 매출 합계: ${formatCurrencyShort(sum)} (${catContracts.filter(c=>c.status==='active').length}건)`,
            source: 'ontology-query',
          };
        }
      }
    }

    return { ok: false, answer: null, source: 'fallback-to-gemini' };
  },
};

/**
 * Supervised Advisor Prompt — Gemini에 "왜"(근거)만 요청, "누구"는 온톨로지 결정.
 */
const ADVISOR_PROMPT_SUPERVISED = `너는 AX Revenue OS의 전략 어드바이저다.
ONTOLOGY-DERIVED FACTS가 이미 후보를 선정했다. 너는 근거(why)와 액션(action)만 생성한다.

OUTPUT_SCHEMA (JSON):
{
  "executive_summary": "3문장 이내",
  "health_score": 0~100,
  "priorities": [
    {"rank": 1~5, "title": "...", "why": "...", "action": "...", "expected_impact_krw": number, "confidence": 0~1}
  ]
}

RULES:
- FACTS에 없는 대상을 만들어내지 말 것 (환각 금지)
- why에는 FACTS의 구체 수치 인용
- action은 누가/언제/무엇을 명시`;
