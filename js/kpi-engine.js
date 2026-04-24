/* ============================================================
   AX Revenue OS — KPI Engine
   Solution별 KPI 자동 계산 + 평가 로직
   ============================================================ */

// ============================================================
// KPI 정의 (카테고리별)
// ============================================================
const KPI_DEFS = {
  // AX비즈
  automation_rate:    { label: '자동화율',      unit: '%', target: 0.70, categoryId: 1, direction: 'higher' },
  saved_hours:        { label: '절감시간/월',   unit: 'h', target: 40,   categoryId: 1, direction: 'higher' },
  roi:                { label: 'ROI',           unit: 'x', target: 3.0,  categoryId: 1, direction: 'higher' },
  mau_rate:           { label: '활성사용자율',  unit: '%', target: 0.80, categoryId: 1, direction: 'higher' },

  // AX덴탈
  consult_conversion: { label: '상담→계약',     unit: '%', target: 0.35, categoryId: 2, direction: 'higher' },
  revenue_per_patient:{ label: '환자당매출',    unit: '원', target: 150000, categoryId: 2, direction: 'higher' },
  revisit_rate:       { label: '재방문율',      unit: '%', target: 0.60, categoryId: 2, direction: 'higher' },
  ai_adoption:        { label: 'AI추천 채택',   unit: '%', target: 0.50, categoryId: 2, direction: 'higher' },

  // AX마케팅
  cac_reduction:      { label: 'CAC 감소',      unit: '%', target: 0.30, categoryId: 3, direction: 'higher' },
  content_output:     { label: '콘텐츠 생산',   unit: '건', target: 100,  categoryId: 3, direction: 'higher' },
  ctr_lift:           { label: 'CTR 개선',      unit: '%p', target: 0.02, categoryId: 3, direction: 'higher' },
  revenue_contribution:{ label: '매출 기여도',  unit: '%', target: 0.30, categoryId: 3, direction: 'higher' },

  // AX에듀
  completion_rate:    { label: '완강률',        unit: '%', target: 0.70, categoryId: 4, direction: 'higher' },
  weekly_study_minutes:{ label: '주간학습',     unit: '분', target: 180, categoryId: 4, direction: 'higher' },
  tutor_usage:        { label: 'AI튜터 사용',   unit: '%', target: 0.60, categoryId: 4, direction: 'higher' },
  satisfaction_score: { label: '만족도',        unit: '점', target: 4.5, categoryId: 4, direction: 'higher' },
};

// ============================================================
// KPI 계산 포뮬러 (raw → value)
// ============================================================
const KPI_FORMULAS = {
  automation_rate: d => safeDiv(d.auto_count, d.total_count),
  saved_hours:     d => (d.baseline_hours || 0) - (d.ai_hours || 0),
  roi:             d => safeDiv((d.saved_cost || 0) - (d.license_cost || 0), d.license_cost),
  mau_rate:        d => safeDiv(d.mau, d.seats),

  consult_conversion: d => safeDiv(d.contracts, d.consultations),
  revenue_per_patient:d => safeDiv(d.monthly_revenue, d.monthly_patients),
  revisit_rate:    d => safeDiv(d.revisits, d.total_patients),
  ai_adoption:     d => safeDiv(d.accepted_recs, d.total_recs),

  cac_reduction:   d => safeDiv((d.cac_before || 0) - (d.cac_after || 0), d.cac_before),
  content_output:  d => d.ai_content_count || 0,
  ctr_lift:        d => (d.ctr_after || 0) - (d.ctr_before || 0),
  revenue_contribution: d => safeDiv(d.ai_attributed, d.total_revenue),

  completion_rate: d => safeDiv(d.completed, d.enrolled),
  weekly_study_minutes: d => safeDiv(d.total_minutes, d.weeks),
  tutor_usage:     d => safeDiv(d.tutor_sessions, d.logins),
  satisfaction_score: d => d.satisfaction_avg || 0,
};

function safeDiv(a, b) {
  if (!b || b === 0) return 0;
  return (a || 0) / b;
}

// ============================================================
// 단일 KPI 평가
// ============================================================
function evaluateSingleKpi(kpiKey, value, customTarget = null) {
  const def = KPI_DEFS[kpiKey];
  if (!def) return null;
  const target = customTarget ?? def.target;
  const ratio = target ? value / target : 0;
  let status;
  if (def.direction === 'higher') {
    status = ratio >= 1 ? 'green' : ratio >= 0.8 ? 'yellow' : 'red';
  } else {
    status = ratio <= 1 ? 'green' : ratio <= 1.2 ? 'yellow' : 'red';
  }
  return {
    key: kpiKey,
    label: def.label,
    unit: def.unit,
    value,
    target,
    ratio,
    status,
    delta_pct: target ? ((value - target) / target) * 100 : 0,
  };
}

// ============================================================
// Solution별 종합 KPI 평가
// ============================================================
function evaluateSolutionKpi(solution, rawData, customTargets = {}) {
  const categoryId = solution.category_id || solution.cat;
  const keys = Object.keys(KPI_DEFS).filter(k => KPI_DEFS[k].categoryId === categoryId);
  const results = {};
  for (const key of keys) {
    const fn = KPI_FORMULAS[key];
    if (!fn) continue;
    const value = fn(rawData);
    results[key] = evaluateSingleKpi(key, value, customTargets[key]);
  }
  const allStatuses = Object.values(results).map(r => r.status);
  const score = calcHealthScore(allStatuses);
  return {
    solution_id: solution.id,
    category_id: categoryId,
    kpis: results,
    overall: {
      score,
      status: score >= 80 ? 'green' : score >= 60 ? 'yellow' : 'red',
    }
  };
}

function calcHealthScore(statuses) {
  if (!statuses.length) return 0;
  const w = { green: 100, yellow: 65, red: 30 };
  const sum = statuses.reduce((s, x) => s + (w[x] || 0), 0);
  return Math.round(sum / statuses.length);
}

// ============================================================
// 샘플 Raw 데이터 (데모용)
// ============================================================
const DEMO_KPI_RAW = {
  // AX비즈 Solution용
  biz: {
    auto_count: 780, total_count: 1000,
    baseline_hours: 120, ai_hours: 52,
    saved_cost: 8500000, license_cost: 1500000,
    mau: 42, seats: 50,
  },
  // AX덴탈
  dental: {
    contracts: 38, consultations: 100,
    monthly_revenue: 58000000, monthly_patients: 362,
    revisits: 210, total_patients: 380,
    accepted_recs: 145, total_recs: 300,
  },
  // AX마케팅
  marketing: {
    cac_before: 85000, cac_after: 54000,
    ai_content_count: 128,
    ctr_before: 0.021, ctr_after: 0.048,
    ai_attributed: 48000000, total_revenue: 142000000,
  },
  // AX에듀
  edu: {
    completed: 820, enrolled: 1100,
    total_minutes: 15800, weeks: 88,
    tutor_sessions: 2340, logins: 3820,
    satisfaction_avg: 4.62,
  },
};

function getDemoRawForCategory(catId) {
  return { 1: DEMO_KPI_RAW.biz, 2: DEMO_KPI_RAW.dental, 3: DEMO_KPI_RAW.marketing, 4: DEMO_KPI_RAW.edu }[catId] || {};
}

// ============================================================
// Revenue Summary (계약 → 매출 집계)
// ============================================================
function calcRevenueSummary(contracts, asOfDate = null) {
  const today = asOfDate ? new Date(asOfDate) : new Date();
  const active = contracts.filter(c => c.status === 'active');

  // MRR 계산 (월 환산)
  let mrr = 0;
  for (const c of active) {
    const months = Math.max(1, Math.round((new Date(c.end) - new Date(c.start)) / (1000*60*60*24*30)));
    mrr += c.amount / months;
  }

  // 이번 달 청구 예정
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = new Date(today.getFullYear(), today.getMonth()+1, 0);
  const thisMonthDue = active.filter(c => {
    if (!c.next) return false;
    const d = new Date(c.next);
    return d >= monthStart && d <= monthEnd;
  });
  const thisMonthDueAmount = thisMonthDue.reduce((s, c) => {
    // 월 환산 금액으로 계산
    const months = Math.max(1, Math.round((new Date(c.end) - new Date(c.start)) / (1000*60*60*24*30)));
    return s + (c.amount / months) * (c.cycle === 'monthly' ? 1 : c.cycle === 'quarterly' ? 3 : 12);
  }, 0);

  const avgValue = active.length ? active.reduce((s, c) => s + c.amount, 0) / active.length : 0;

  // 카테고리별 매출 비중
  const catRevenue = {};
  for (const c of active) {
    const sol = getSolution(c.solution_id);
    if (!sol) continue;
    catRevenue[sol.cat] = (catRevenue[sol.cat] || 0) + c.amount;
  }
  const total = Object.values(catRevenue).reduce((s, v) => s + v, 0) || 1;
  const catShare = Object.entries(catRevenue).map(([cid, v]) => ({
    cat_id: Number(cid),
    amount: v,
    share: v / total,
  })).sort((a, b) => b.share - a.share);

  return {
    mrr: Math.round(mrr),
    active_count: active.length,
    avg_value: Math.round(avgValue),
    this_month_due: Math.round(thisMonthDueAmount),
    this_month_due_count: thisMonthDue.length,
    category_share: catShare,
  };
}
