/* ============================================================
   AX Revenue OS — Ontology Layer (Phase 1)
   Classes · Relations · Constraints · Light Reasoning
   ============================================================ */

/**
 * 도메인 온톨로지 — AX Revenue OS의 지식 구조를 공식화.
 * Gemini(하네스) 출력을 이 레이어로 검증하여 환각·오류를 차단한다.
 */
const Ontology = {
  version: '1.0',
  namespace: 'axros',

  // ============================================================
  // CLASSES (엔티티 + 개념)
  // ============================================================
  classes: {
    // --- Entity ---
    Customer: {
      superClass: 'Entity',
      required: ['company_name'],
      optional: ['business_reg_no', 'representative', 'contact_email', 'contact_phone', 'industry', 'size_category'],
      constraints: [
        { id: 'C_email_fmt', field: 'contact_email', rule: v => !v || /^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(v), msg: '이메일 형식 오류' },
        { id: 'C_size', field: 'size_category', rule: v => !v || ['Startup','SMB','Mid','Enterprise'].includes(v), msg: '유효하지 않은 기업규모' },
      ],
    },
    Solution: {
      superClass: 'Entity',
      required: ['name', 'category_id'],
      optional: ['tagline', 'base_price', 'pricing_model'],
      constraints: [
        { id: 'S_cat', field: 'category_id', rule: v => [1,2,3,4].includes(Number(v)), msg: '유효하지 않은 카테고리' },
        { id: 'S_price', field: 'base_price', rule: v => v == null || v >= 0, msg: '가격은 0 이상' },
      ],
    },
    Contract: {
      superClass: 'Entity',
      required: ['contract_no', 'customer_id', 'solution_id', 'start_date', 'end_date', 'total_amount'],
      optional: ['status', 'stage', 'payment_cycle', 'payment_day', 'auto_renewal'],
      constraints: [
        { id: 'CT_dates', rule: d => new Date(d.end_date) >= new Date(d.start_date), msg: '종료일은 시작일 이후' },
        { id: 'CT_amount', field: 'total_amount', rule: v => v > 0, msg: '계약금액은 0보다 커야 함' },
        { id: 'CT_status', field: 'status', rule: v => !v || ['draft','active','ended','cancelled'].includes(v), msg: '유효하지 않은 상태' },
        { id: 'CT_cycle', field: 'payment_cycle', rule: v => !v || ['monthly','quarterly','annual','onetime'].includes(v), msg: '유효하지 않은 지불주기' },
        { id: 'CT_payday', rule: d => !d.payment_day || (d.payment_day >= 1 && d.payment_day <= 31), msg: '지불일은 1-31' },
        { id: 'CT_notice', rule: d => !d.auto_renewal || (d.notice_period_days == null || d.notice_period_days >= 0), msg: '통지기간은 0일 이상' },
      ],
    },
    Payment: {
      superClass: 'Entity',
      required: ['contract_id', 'due_date', 'amount'],
      optional: ['paid_date', 'status'],
      constraints: [
        { id: 'P_amount', field: 'amount', rule: v => v > 0, msg: '지불액은 0보다 커야 함' },
        { id: 'P_status', field: 'status', rule: v => !v || ['scheduled','invoiced','paid','overdue','cancelled'].includes(v), msg: '유효하지 않은 상태' },
      ],
    },

    // --- Concept ---
    Category: {
      superClass: 'Concept',
      required: ['code', 'name_ko'],
      constraints: [
        { id: 'CAT_code', field: 'code', rule: v => ['biz','dental','marketing','edu'].includes(v), msg: '알려진 카테고리 코드가 아님' },
      ],
    },
    KPI: {
      superClass: 'Concept',
      required: ['key', 'label', 'unit', 'categoryId'],
      constraints: [
        { id: 'K_unit', field: 'unit', rule: v => ['%','h','x','원','건','%p','분','점'].includes(v), msg: '유효하지 않은 단위' },
        { id: 'K_cat', field: 'categoryId', rule: v => [1,2,3,4].includes(Number(v)), msg: '유효하지 않은 카테고리' },
      ],
    },
    Risk: {
      superClass: 'Concept',
      required: ['severity', 'clause'],
      constraints: [
        { id: 'R_sev', field: 'severity', rule: v => ['low','medium','high'].includes(v), msg: '심각도는 low/medium/high' },
      ],
    },

    // --- Event ---
    Alert: {
      superClass: 'Event',
      required: ['type', 'severity'],
      optional: ['contract_id', 'due_date'],
      constraints: [
        { id: 'A_type', field: 'type', rule: v => ['payment_due','payment_overdue','contract_ending','kpi_anomaly','custom','portfolio_risk','upsell','churn'].includes(v), msg: '유효하지 않은 알림 타입' },
        { id: 'A_sev', field: 'severity', rule: v => ['info','warning','urgent'].includes(v), msg: '심각도 오류' },
      ],
    },
  },

  // ============================================================
  // RELATIONS (Object Properties)
  // ============================================================
  relations: [
    { id: 'hasCustomer',        from: 'Contract',  to: 'Customer', card: 'N:1', inverse: 'hasContract' },
    { id: 'usesSolution',       from: 'Contract',  to: 'Solution', card: 'N:1', inverse: 'usedByContract' },
    { id: 'generatesPayment',   from: 'Contract',  to: 'Payment',  card: '1:N' },
    { id: 'raisesAlert',        from: 'Contract',  to: 'Alert',    card: '1:N' },
    { id: 'belongsToCategory',  from: 'Solution',  to: 'Category', card: 'N:1' },
    { id: 'measuredBy',         from: 'Category',  to: 'KPI',      card: '1:N' },
    { id: 'hasRisk',            from: 'Contract',  to: 'Risk',     card: '1:N' },
    { id: 'sameIndustry',       from: 'Customer',  to: 'Customer', card: 'N:M', symmetric: true },
  ],

  // ============================================================
  // GLOBAL CONSTRAINTS (cross-class)
  // ============================================================
  globalConstraints: [
    {
      id: 'G_category_kpi_count',
      desc: '카테고리당 KPI는 정확히 4개',
      check: ({ kpis }) => {
        const byCat = {};
        (kpis || []).forEach(k => { byCat[k.categoryId] = (byCat[k.categoryId]||0) + 1; });
        const bad = Object.entries(byCat).filter(([, n]) => n !== 4);
        return { ok: bad.length === 0, errors: bad.map(([c, n]) => `카테고리 ${c}: KPI ${n}개 (4개 기대)`) };
      },
    },
    {
      id: 'G_payment_in_period',
      desc: 'Payment.due_date는 Contract 기간 내',
      check: ({ contracts, payments }) => {
        const errs = [];
        for (const p of (payments || [])) {
          const c = (contracts || []).find(x => x.id === p.contract_id);
          if (!c) continue;
          const due = new Date(p.due_date);
          if (due < new Date(c.start_date || c.start) || due > new Date(c.end_date || c.end)) {
            errs.push(`Payment for ${c.contract_no || c.id}: due_date ${p.due_date}가 계약 기간 밖`);
          }
        }
        return { ok: errs.length === 0, errors: errs };
      },
    },
  ],

  // ============================================================
  // RULES (Inference)
  // ============================================================
  rules: [
    {
      id: 'R1_payment_due_urgent',
      desc: '지불 예정 D-7 이내 → urgent Alert',
      when: (ctx) => ctx.contracts.filter(c =>
        c.status === 'active' && c.next &&
        daysUntilDate(c.next, ctx.today) !== null &&
        daysUntilDate(c.next, ctx.today) <= 7
      ),
      emit: (c, ctx) => ({
        type: 'Alert',
        alertType: daysUntilDate(c.next, ctx.today) < 0 ? 'payment_overdue' : 'payment_due',
        severity: daysUntilDate(c.next, ctx.today) <= 3 ? 'urgent' : 'warning',
        contract_id: c.id,
        due_date: c.next,
        source: 'R1',
      }),
    },
    {
      id: 'R2_portfolio_concentration',
      desc: '단일 카테고리 매출 50% 초과 → PortfolioRisk',
      when: (ctx) => {
        const byCat = {};
        ctx.contracts.filter(c => c.status === 'active').forEach(c => {
          const sol = ctx.solutions.find(s => s.id === c.solution_id);
          if (!sol) return;
          const cat = sol.cat || sol.category_id;
          byCat[cat] = (byCat[cat] || 0) + c.amount;
        });
        const total = Object.values(byCat).reduce((s, v) => s + v, 0) || 1;
        return Object.entries(byCat)
          .map(([cat, amt]) => ({ cat: Number(cat), share: amt / total, amount: amt }))
          .filter(x => x.share > 0.5);
      },
      emit: (x) => ({
        type: 'Alert',
        alertType: 'portfolio_risk',
        severity: 'warning',
        category_id: x.cat,
        share: x.share,
        source: 'R2',
        message: `카테고리 ${x.cat} 매출 비중 ${(x.share*100).toFixed(1)}% — 편중 위험`,
      }),
    },
    {
      id: 'R3_upsell_candidate',
      desc: '채택률 ≥70% + 미사용 동종 솔루션 → UpsellCandidate',
      when: (ctx) => {
        const results = [];
        const highAdopters = (ctx.kpiSnapshots || []).filter(k => (k.ai_adoption || 0) >= 0.7 || (k.mau_rate || 0) >= 0.7);
        for (const snap of highAdopters) {
          const contract = ctx.contracts.find(c => c.id === snap.contract_id);
          if (!contract) continue;
          const currentSol = ctx.solutions.find(s => s.id === contract.solution_id);
          if (!currentSol) continue;
          const catId = currentSol.cat || currentSol.category_id;
          const usedSolIds = new Set(ctx.contracts.filter(c => c.customer_id === contract.customer_id).map(c => c.solution_id));
          const candidates = ctx.solutions.filter(s => (s.cat || s.category_id) === catId && !usedSolIds.has(s.id));
          for (const cand of candidates) {
            results.push({ customer_id: contract.customer_id, from_solution: currentSol, to_solution: cand });
          }
        }
        return results;
      },
      emit: (x) => ({
        type: 'UpsellCandidate',
        customer_id: x.customer_id,
        from_solution_id: x.from_solution.id,
        to_solution_id: x.to_solution.id,
        rationale: `기존 ${x.from_solution.name} 채택률 ≥70% — 동종 ${x.to_solution.name} 업셀 후보`,
        source: 'R3',
      }),
    },
    {
      id: 'R4_churn_risk',
      desc: 'KPI 평균 <60% + 종료 D-60 이내 → ChurnRisk',
      when: (ctx) => {
        return (ctx.kpiSnapshots || []).filter(snap => {
          const contract = ctx.contracts.find(c => c.id === snap.contract_id);
          if (!contract || contract.status !== 'active') return false;
          const daysToEnd = daysUntilDate(contract.end, ctx.today);
          if (daysToEnd == null || daysToEnd > 60 || daysToEnd < 0) return false;
          return (snap.overall_score || 0) < 60;
        }).map(snap => ({ snap, contract: ctx.contracts.find(c => c.id === snap.contract_id) }));
      },
      emit: ({ snap, contract }) => ({
        type: 'ChurnRisk',
        contract_id: contract.id,
        severity: 'high',
        score: snap.overall_score,
        days_to_end: daysUntilDate(contract.end, new Date()),
        rationale: `KPI 종합점수 ${snap.overall_score} + 종료 임박 — 이탈 위험`,
        source: 'R4',
      }),
    },
  ],
};

// ============================================================
// VALIDATION API
// ============================================================

/**
 * 단일 엔티티 검증. Gemini 출력물에 먼저 통과시킨다.
 * @returns {{ok:boolean, errors:string[], warnings:string[]}}
 */
function validateEntity(className, data) {
  const spec = Ontology.classes[className];
  if (!spec) return { ok: false, errors: [`알 수 없는 클래스: ${className}`], warnings: [] };

  const errors = [], warnings = [];

  // Required fields
  for (const field of spec.required || []) {
    if (data[field] == null || data[field] === '') errors.push(`[${className}] 필수 필드 누락: ${field}`);
  }

  // Constraints
  for (const c of spec.constraints || []) {
    let pass = true;
    if (c.field) {
      try { pass = c.rule(data[c.field]); } catch { pass = false; }
    } else {
      try { pass = c.rule(data); } catch { pass = false; }
    }
    if (!pass) errors.push(`[${className}:${c.id}] ${c.msg}`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * 파싱된 계약서 검증 — Gemini가 추출한 데이터를 여기에 통과시킨다.
 */
function validateParsedContract(parsed) {
  const errors = [], warnings = [];

  // 1. Customer 검증
  if (parsed.customer) {
    const r = validateEntity('Customer', {
      company_name: parsed.customer.company_name,
      contact_email: parsed.customer.contact_email,
    });
    errors.push(...r.errors);
  }

  // 2. Contract 핵심 필드
  const contractData = {
    contract_no: parsed.contract_no || 'AUTO-' + Date.now(),
    customer_id: 1, // placeholder
    solution_id: 1, // placeholder
    start_date: parsed.dates?.start_date,
    end_date: parsed.dates?.end_date,
    total_amount: parsed.money?.total_amount,
    payment_cycle: parsed.payment?.cycle,
    payment_day: parsed.payment?.day_of_cycle,
    auto_renewal: parsed.termination?.auto_renewal,
    notice_period_days: parsed.termination?.notice_period_days,
  };
  const r = validateEntity('Contract', contractData);
  errors.push(...r.errors);

  // 3. Confidence 경고
  if ((parsed.confidence?.overall || 0) < 0.6) {
    warnings.push(`신뢰도 ${((parsed.confidence?.overall||0)*100).toFixed(0)}% — 수동 검토 필수`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * 글로벌 검증 — 여러 엔티티를 교차 검증 (예: Payment 기간 내, KPI 카디널리티).
 */
function validateGlobal(context) {
  const errors = [], warnings = [];
  for (const g of Ontology.globalConstraints) {
    const r = g.check(context);
    if (!r.ok) errors.push(...r.errors.map(e => `[${g.id}] ${e}`));
  }
  return { ok: errors.length === 0, errors, warnings };
}

// ============================================================
// HELPERS
// ============================================================
function daysUntilDate(d, today) {
  if (!d) return null;
  const target = new Date(d); target.setHours(0,0,0,0);
  const t = today ? new Date(today) : new Date();
  t.setHours(0,0,0,0);
  return Math.round((target - t) / 86400000);
}

/**
 * 온톨로지 요약 통계 (UI 표시용)
 */
function getOntologyStats() {
  return {
    classes: Object.keys(Ontology.classes).length,
    relations: Ontology.relations.length,
    constraints: Object.values(Ontology.classes).reduce((s, c) => s + (c.constraints?.length || 0), 0)
                 + Ontology.globalConstraints.length,
    rules: Ontology.rules.length,
  };
}
