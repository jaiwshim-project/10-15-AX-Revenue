/* ============================================================
   AX Revenue OS — Reasoner (Phase 2)
   온톨로지 규칙을 실행하여 Alert · UpsellCandidate · ChurnRisk 자동 생성
   ============================================================ */

/**
 * 단일 규칙 실행.
 * @returns {Array} 생성된 이벤트/엔티티 (Alert, UpsellCandidate, ChurnRisk 등)
 */
function fireRule(rule, ctx) {
  try {
    const matches = rule.when(ctx) || [];
    return matches.map(m => rule.emit(m, ctx)).filter(Boolean);
  } catch (err) {
    console.warn(`[reasoner] 규칙 ${rule.id} 실행 실패:`, err.message);
    return [];
  }
}

/**
 * 모든 규칙 실행 + 타입별 그룹핑.
 */
function runReasoner(contextOverride = {}) {
  const today = contextOverride.today || new Date();
  const ctx = {
    today,
    contracts: contextOverride.contracts || DemoData.contracts,
    solutions: contextOverride.solutions || DemoData.solutions,
    customers: contextOverride.customers || DemoData.customers,
    categories: contextOverride.categories || DemoData.categories,
    kpiSnapshots: contextOverride.kpiSnapshots || getDemoKpiSnapshots(),
  };

  const fired = {};
  for (const rule of Ontology.rules) {
    const results = fireRule(rule, ctx);
    if (!fired[rule.id]) fired[rule.id] = [];
    fired[rule.id].push(...results);
  }

  // 타입별 그룹핑
  const byType = { Alert: [], UpsellCandidate: [], ChurnRisk: [], Other: [] };
  for (const [ruleId, events] of Object.entries(fired)) {
    for (const ev of events) {
      const bucket = byType[ev.type] || byType.Other;
      bucket.push({ ...ev, rule_id: ruleId });
    }
  }

  return { fired, byType, context: ctx };
}

/**
 * DemoData 기반 KPI 스냅샷 합성 (실제로는 kpi_metrics 테이블 조회).
 */
function getDemoKpiSnapshots() {
  const snapshots = [];
  if (typeof DemoData === 'undefined') return snapshots;

  for (const contract of DemoData.contracts.filter(c => c.status === 'active')) {
    const sol = DemoData.solutions.find(s => s.id === contract.solution_id);
    if (!sol) continue;
    const catId = sol.cat;
    const raw = typeof getDemoRawForCategory === 'function' ? getDemoRawForCategory(catId) : {};

    // 간이 계산: 카테고리별 대표 KPI 하나씩
    let rep = 0.75;
    if (catId === 1) rep = raw.auto_count / Math.max(1, raw.total_count);
    else if (catId === 2) rep = raw.contracts / Math.max(1, raw.consultations);
    else if (catId === 3) rep = (raw.cac_before - raw.cac_after) / Math.max(1, raw.cac_before);
    else if (catId === 4) rep = raw.completed / Math.max(1, raw.enrolled);

    // Solution별 점수 (약간의 랜덤 변동)
    const variance = (contract.id.charCodeAt(contract.id.length-1) % 10) / 100;
    const overall_score = Math.round((rep * 100) - variance * 20);

    snapshots.push({
      contract_id: contract.id,
      solution_id: sol.id,
      customer_id: contract.customer_id,
      category_id: catId,
      overall_score,
      ai_adoption: catId === 2 ? raw.accepted_recs / Math.max(1, raw.total_recs) : 0,
      mau_rate: catId === 1 ? raw.mau / Math.max(1, raw.seats) : 0,
      raw,
    });
  }
  return snapshots;
}

/**
 * 규칙 실행 결과를 단일 Alert 배열로 병합 (기존 computeAlerts와 합쳐서 사용).
 */
function reasonerAlerts(contextOverride = {}) {
  const { byType } = runReasoner(contextOverride);
  const alerts = [];

  // Alert 타입 (R1 + R2)
  for (const a of byType.Alert) {
    alerts.push({
      id: `${a.source || 'R'}-${a.contract_id || a.category_id || Date.now()}`,
      type: a.alertType || a.type,
      severity: a.severity,
      contract_id: a.contract_id,
      category_id: a.category_id,
      due_date: a.due_date,
      days: a.due_date ? daysUntilDate(a.due_date, contextOverride.today || new Date()) : null,
      title: a.message || `${a.alertType || 'Alert'}`,
      body: a.message || '',
      source: a.source,
      from_rule: true,
    });
  }

  // ChurnRisk를 Alert로 변환
  for (const c of byType.ChurnRisk) {
    alerts.push({
      id: `R4-${c.contract_id}`,
      type: 'churn',
      severity: c.severity,
      contract_id: c.contract_id,
      days: c.days_to_end,
      title: `이탈 위험: ${c.contract_id}`,
      body: c.rationale,
      source: c.source,
      from_rule: true,
    });
  }

  return alerts;
}

/**
 * 업셀 후보 리스트 추출 (ai-advisor.html에서 사용).
 */
function reasonerUpsell(contextOverride = {}) {
  const { byType, context } = runReasoner(contextOverride);
  return byType.UpsellCandidate.map(u => {
    const cust = context.customers.find(x => x.id === u.customer_id);
    const from = context.solutions.find(s => s.id === u.from_solution_id);
    const to = context.solutions.find(s => s.id === u.to_solution_id);
    return {
      customer: cust?.name || '?',
      from: from?.name || '?',
      to: to?.name || '?',
      rationale: u.rationale,
      source: u.source,
    };
  });
}

/**
 * 전체 추론 요약 (대시보드 카운트용).
 */
function reasonerSummary(contextOverride = {}) {
  const { byType } = runReasoner(contextOverride);
  return {
    alerts: byType.Alert.length,
    upsells: byType.UpsellCandidate.length,
    churns: byType.ChurnRisk.length,
    total: byType.Alert.length + byType.UpsellCandidate.length + byType.ChurnRisk.length,
  };
}
