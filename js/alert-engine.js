/* ============================================================
   AX Revenue OS — Alert Engine
   지불 임박 / 계약 종료 임박 / 연체 알림 계산
   ============================================================ */

const ALERT_RULES = {
  PAYMENT_WARN_DAYS: 7,   // D-7 이내 지불
  PAYMENT_URGENT_DAYS: 3, // D-3 이내 지불
  CONTRACT_END_WARN_DAYS: 30,  // D-30 이내 종료
  CONTRACT_END_URGENT_DAYS: 7, // D-7 이내 종료
};

/**
 * 계약 리스트로부터 알림을 합성한다.
 * @param {Array} contracts
 * @param {Date} today
 * @returns {Array} alerts
 */
function computeAlerts(contracts, today = new Date()) {
  const alerts = [];
  today.setHours(0,0,0,0);

  for (const c of contracts) {
    if (c.status !== 'active') continue;

    // 1. 지불 임박
    if (c.next) {
      const d = daysUntil(c.next);
      if (d !== null) {
        if (d < 0) {
          alerts.push({
            id: `${c.id}-overdue`, type: 'payment_overdue', severity: 'urgent',
            contract_id: c.id, due_date: c.next, days: d,
            title: `결제 연체 (${Math.abs(d)}일 경과)`,
            body: `${customerOf(c).name} / ${solutionOf(c).name} — ${formatCurrencyShort(Math.round(c.amount / monthsOf(c)) * cycleMul(c.cycle))}`,
          });
        } else if (d <= ALERT_RULES.PAYMENT_URGENT_DAYS) {
          alerts.push({
            id: `${c.id}-pay-urg`, type: 'payment_due', severity: 'urgent',
            contract_id: c.id, due_date: c.next, days: d,
            title: `지불 임박 (D-${d})`,
            body: `${customerOf(c).name} / ${solutionOf(c).name} — ${formatCurrencyShort(Math.round(c.amount / monthsOf(c)) * cycleMul(c.cycle))}`,
          });
        } else if (d <= ALERT_RULES.PAYMENT_WARN_DAYS) {
          alerts.push({
            id: `${c.id}-pay-warn`, type: 'payment_due', severity: 'warning',
            contract_id: c.id, due_date: c.next, days: d,
            title: `지불 예정 (D-${d})`,
            body: `${customerOf(c).name} / ${solutionOf(c).name}`,
          });
        }
      }
    }

    // 2. 계약 종료 임박
    if (c.end) {
      const d = daysUntil(c.end);
      if (d !== null && d >= 0) {
        if (d <= ALERT_RULES.CONTRACT_END_URGENT_DAYS) {
          alerts.push({
            id: `${c.id}-end-urg`, type: 'contract_ending', severity: 'urgent',
            contract_id: c.id, due_date: c.end, days: d,
            title: `계약 종료 임박 (D-${d})`,
            body: `${customerOf(c).name} / ${solutionOf(c).name} — 갱신 협상 필요`,
          });
        } else if (d <= ALERT_RULES.CONTRACT_END_WARN_DAYS) {
          alerts.push({
            id: `${c.id}-end-warn`, type: 'contract_ending', severity: 'warning',
            contract_id: c.id, due_date: c.end, days: d,
            title: `계약 종료 예정 (D-${d})`,
            body: `${customerOf(c).name} / ${solutionOf(c).name}`,
          });
        }
      }
    }
  }

  // 정렬: urgent 먼저 → days 오름차순
  alerts.sort((a, b) => {
    const sev = { urgent: 0, warning: 1, info: 2 };
    if (sev[a.severity] !== sev[b.severity]) return sev[a.severity] - sev[b.severity];
    return (a.days ?? 0) - (b.days ?? 0);
  });
  return alerts;
}

function customerOf(c) {
  return getCustomer(c.customer_id) || { name: 'Unknown' };
}
function solutionOf(c) {
  return getSolution(c.solution_id) || { name: 'Unknown' };
}
function monthsOf(c) {
  return Math.max(1, Math.round((new Date(c.end) - new Date(c.start)) / (1000*60*60*24*30)));
}
function cycleMul(cycle) {
  return cycle === 'monthly' ? 1 : cycle === 'quarterly' ? 3 : cycle === 'annual' ? 12 : 1;
}

/**
 * 알림 요약 카운트
 */
function summarizeAlerts(alerts) {
  return {
    total: alerts.length,
    urgent: alerts.filter(a => a.severity === 'urgent').length,
    warning: alerts.filter(a => a.severity === 'warning').length,
    payment: alerts.filter(a => a.type.startsWith('payment')).length,
    ending: alerts.filter(a => a.type === 'contract_ending').length,
  };
}

/**
 * 알림 타입별 아이콘
 */
function alertIcon(type) {
  return {
    payment_due: '&#x1F4B0;',
    payment_overdue: '&#x26A0;',
    contract_ending: '&#x1F4C5;',
  }[type] || '&#x1F514;';
}

function alertSeverityClass(severity) {
  return {
    urgent: 'urgent',
    warning: 'warning',
    info: 'info',
  }[severity] || 'info';
}
